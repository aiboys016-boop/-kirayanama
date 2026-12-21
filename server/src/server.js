import 'dotenv/config';
import mongoose from 'mongoose';
import app from './app.js';
import { connectDB } from './config/db.js';
import { validateEnv } from './config/env.js';
import { initMonitoring, captureError } from './config/monitoring.js';
import { startupDataCheck, scheduleAutoBackup } from './lib/dataSafety.js';

const PORT = process.env.PORT || 5000;

(async () => {
  try {
    validateEnv();
    initMonitoring();
    await connectDB({
    // If the in-memory DB had to be restarted, re-seed when configured.
      afterHeal: async () => {
        if (process.env.USE_MEMORY_DB === 'true' || process.env.SEED_ON_BOOT === 'true') {
          const { runSeed } = await import('./seed/seed.js');
          await runSeed({ exitAfter: false });
        }
      },
    });

    // Optional: auto-seed when running the in-memory DB.
    if (process.env.USE_MEMORY_DB === 'true' || process.env.SEED_ON_BOOT === 'true') {
      const { runSeed } = await import('./seed/seed.js');
      await runSeed({ exitAfter: false });
    }

    // Safety system: check data state + schedule auto-backup
    await startupDataCheck();
    scheduleAutoBackup();

    const server = app.listen(PORT, () => {
      console.log(`🚀 Kirayanama running at http://localhost:${PORT}`);
      // Render free plan sleeps after 15 idle minutes — ping our own public
      // URL every 10 min so the demo is instant when an owner opens it.
      const selfUrl = process.env.RENDER_EXTERNAL_URL || process.env.PUBLIC_URL;
      if (process.env.KEEP_AWAKE === '1' && selfUrl) {
        setInterval(() => { fetch(`${selfUrl.replace(/\/$/, '')}/api/health`).catch(() => {}); }, 10 * 60 * 1000).unref();
      }
    });

    // ── Graceful shutdown ──────────────────────────────────────────────
    let shuttingDown = false;
    const shutdown = async (signal) => {
      if (shuttingDown) return;
      shuttingDown = true;
      console.log(`\n${signal} received — shutting down gracefully…`);
      server.close(async () => {
        try {
          await mongoose.connection.close();
        } catch { /* ignore */ }
        console.log('✅ Closed out connections. Bye.');
        process.exit(0);
      });
      // Force-exit if connections don't drain in time.
      setTimeout(() => {
        console.error('⏱️  Forced shutdown after timeout.');
        process.exit(1);
      }, 10000).unref();
    };

    ['SIGTERM', 'SIGINT'].forEach((sig) => process.on(sig, () => shutdown(sig)));
    process.on('unhandledRejection', (reason) => {
      console.error('Unhandled promise rejection:', reason);
      captureError(reason instanceof Error ? reason : new Error(String(reason)));
    });
    // A synchronous error that escapes all handlers leaves the process in an
    // undefined state — log it and shut down cleanly rather than limp on.
    process.on('uncaughtException', (err) => {
      console.error('Uncaught exception:', err);
      captureError(err);
      shutdown('uncaughtException');
    });
  } catch (err) {
    console.error('Failed to start server:', err);
    process.exit(1);
  }
})();
