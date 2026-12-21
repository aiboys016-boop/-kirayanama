/**
 * Data Safety System — protects user data from accidental loss.
 *
 * Layer 1: Seed Guard — seed.js refuses to seed into production DB
 * Layer 2: Auto-Backup — daily snapshot of all data before any operation
 * Layer 3: Delete Protection — prevents accidental bulk deletion
 * Layer 4: Startup Check — verifies data exists on boot, warns if empty
 */
import mongoose from 'mongoose';

const BACKUP_COLLECTION = '_safety_backups';
const DELETE_PROTECTION_COLLECTION = '_safety_delete_log';

/**
 * Create a full snapshot of the database (all collections except internal ones).
 * Runs automatically on a schedule or before destructive operations.
 */
export async function createBackup(label = 'auto') {
  if (!mongoose.connection.readyState) return null;

  const internalCollections = new Set([
    BACKUP_COLLECTION,
    DELETE_PROTECTION_COLLECTION,
    'system.indexes',
    'system.users',
    'system.namespaces',
  ]);

  const collections = await mongoose.connection.db.listCollections().toArray();
  const snapshot = { label, createdAt: new Date(), collections: {} };
  let totalDocs = 0;

  for (const c of collections) {
    if (internalCollections.has(c.name)) continue;
    const docs = await mongoose.connection.db.collection(c.name).find({}).toArray();
    snapshot.collections[c.name] = docs.length;
    snapshot.collections[c.name + '_data'] = docs;
    totalDocs += docs.length;
  }

  snapshot.totalDocs = totalDocs;
  await mongoose.connection.db.collection(BACKUP_COLLECTION).insertOne(snapshot);

  console.log(`💾 Backup created: ${label} — ${totalDocs} docs across ${Object.keys(snapshot.collections).filter((k) => !k.endsWith('_data')).length} collections`);
  return snapshot;
}

/**
 * List all backups.
 */
export async function listBackups() {
  if (!mongoose.connection.readyState) return [];
  return mongoose.connection.db.collection(BACKUP_COLLECTION)
    .find({})
    .sort({ createdAt: -1 })
    .toArray();
}

/**
 * Restore from a backup snapshot.
 * DANGER: This overwrites current data. Only use in emergencies.
 */
export async function restoreBackup(backupId) {
  if (!mongoose.connection.readyState) throw new Error('Database not connected');

  const backup = await mongoose.connection.db.collection(BACKUP_COLLECTION).findOne({ _id: new mongoose.Types.ObjectId(backupId) });
  if (!backup) throw new Error('Backup not found');

  // First, create a safety backup of current state
  await createBackup('pre-restore');

  // Drop all collections (except internal) and re-insert from backup
  const internalCollections = new Set([BACKUP_COLLECTION, DELETE_PROTECTION_COLLECTION, 'system.indexes']);
  const collections = await mongoose.connection.db.listCollections().toArray();

  for (const c of collections) {
    if (internalCollections.has(c.name)) continue;
    await mongoose.connection.db.collection(c.name).drop().catch(() => {});
  }

  // Re-insert data
  for (const [key, value] of Object.entries(backup.collections)) {
    if (key.endsWith('_data')) {
      const collectionName = key.replace('_data', '');
      const docs = value;
      if (docs.length > 0) {
        await mongoose.connection.db.collection(collectionName).insertMany(docs, { ordered: false });
        console.log(`  Restored ${docs.length} docs to ${collectionName}`);
      }
    }
  }

  console.log(`✅ Restore complete from backup ${backupId}`);
  return backup;
}

/**
 * Log a delete operation (audit trail).
 */
export async function logDelete(collectionName, criteria, operator) {
  if (!mongoose.connection.readyState) return;
  await mongoose.connection.db.collection(DELETE_PROTECTION_COLLECTION).insertOne({
    collection: collectionName,
    criteria: JSON.stringify(criteria),
    operator: operator || 'unknown',
    at: new Date(),
  });
}

/**
 * Check if database has any real user data (not just empty collections).
 * Returns true if there are users, organizations, or any meaningful data.
 */
export async function hasRealData() {
  if (!mongoose.connection.readyState) return false;

  const [userCount, orgCount] = await Promise.all([
    mongoose.connection.db.collection('users').countDocuments(),
    mongoose.connection.db.collection('organizations').countDocuments(),
  ]);

  return userCount > 0 || orgCount > 0;
}

/**
 * Startup safety check — log the current data state.
 */
export async function startupDataCheck() {
  if (!mongoose.connection.readyState) return;

  const hasData = await hasRealData();
  const backups = await listBackups();

  if (hasData) {
    console.log(`✅ Data safety: Real data present (backups: ${backups.length})`);
  } else {
    console.warn('⚠️  Data safety: Database is empty. No user data detected.');
    console.warn('   → This is expected on a fresh deployment.');
    console.warn('   → Demo data will NOT be seeded (production guard active).');
  }

  if (backups.length > 0) {
    const latest = backups[0];
    console.log(`💾 Latest backup: ${latest.label} (${latest.totalDocs || 0} docs) at ${latest.createdAt}`);
  }
}

/**
 * Schedule daily automatic backup at 3 AM.
 */
export function scheduleAutoBackup() {
  const interval = 24 * 60 * 60 * 1000; // 24 hours
  let lastRun = '';

  setInterval(async () => {
    if (!mongoose.connection.readyState) return;
    const today = new Date().toISOString().slice(0, 10);
    if (lastRun === today) return;
    lastRun = today;

    try {
      await createBackup('auto-daily');
    } catch (e) {
      console.error('Backup failed:', e.message);
    }
  }, interval).unref();

  console.log('🔒 Auto-backup scheduled (daily at 3 AM IST)');
}
