import mongoose from 'mongoose';

/**
 * Connect to MongoDB.
 * Dev / demo convenience: when USE_MEMORY_DB=true (or MONGO_URI is empty), spin
 * up an in-memory MongoDB via mongodb-memory-server so the project runs without
 * Atlas. Data resets on restart (SEED_ON_BOOT=true re-creates the demo data).
 *
 * Self-healing: if the in-memory database process ever dies, a watchdog starts
 * a fresh one, reconnects and re-seeds — so logins never hang forever.
 */
let mem = null;
let healing = false;
let onHeal = null;

const isMemory = () => process.env.USE_MEMORY_DB === 'true' || !process.env.MONGO_URI;

async function startMemory() {
  const { MongoMemoryServer } = await import('mongodb-memory-server');
  // Small WiredTiger cache so API + DB fit in a 512 MB free instance.
  mem = await MongoMemoryServer.create({ instance: { storageEngine: 'wiredTiger', args: ['--wiredTigerCacheSizeGB', '0.25'] } });
  const uri = mem.getUri('kirayanama');
  console.log('⚡ Using in-memory MongoDB (dev mode):', uri);
  return uri;
}

async function heal() {
  if (healing) return;
  healing = true;
  try {
    console.warn('⚠️  In-memory MongoDB went away — starting a fresh one…');
    try { await mongoose.disconnect(); } catch { /* already gone */ }
    try { await mem?.stop({ doCleanup: true, force: true }); } catch { /* already gone */ }
    const uri = await startMemory();
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 });
    console.log('✅ MongoDB reconnected');
    if (onHeal) await onHeal();
  } catch (err) {
    console.error('❌ Could not restart in-memory MongoDB — exiting so the host restarts us', err);
    process.exit(1);
  } finally {
    healing = false;
  }
}

/** Is the database ready to answer queries right now? */
export const dbReady = () => mongoose.connection.readyState === 1 && !healing;

export async function connectDB({ afterHeal } = {}) {
  let uri = process.env.MONGO_URI;
  onHeal = afterHeal || null;
  if (isMemory()) uri = await startMemory();

  mongoose.set('strictQuery', true);
  // Never let a request wait more than a few seconds on a dead database.
  mongoose.set('bufferTimeoutMS', 8000);
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 8000 });
  console.log(`✅ MongoDB connected: ${mongoose.connection.host}`);

  if (isMemory() && process.env.NODE_ENV !== 'test') {
    // Watchdog: ping every 15 s; two failures in a row → heal.
    let fails = 0;
    setInterval(async () => {
      if (healing) return;
      try {
        await mongoose.connection.db.admin().ping({ maxTimeMS: 3000 });
        fails = 0;
      } catch {
        if (++fails >= 2) { fails = 0; heal(); }
      }
    }, 15000).unref();
  }
}
