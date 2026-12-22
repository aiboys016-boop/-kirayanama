/** Dry-run by default. Reviewed correction requires --apply --correct-unpaid-approved.
 * Run from server/: node scripts/correct-joining-bill.mjs --org ID --rent ID --name NAME
 * Does NOT delete or restore any data. Only a pending, unclaimed, unpaid bill
 * matching the reviewed ₹1,290 December state can be corrected.
 */
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import fs from 'node:fs';
import { transitionJoiningRent } from './lib/joining-transition.mjs';
dotenv.config({ quiet: true });
const args = process.argv.slice(2);
const arg = (key) => args.includes(key) ? args[args.indexOf(key) + 1] : '';
const apply = args.includes('--apply');
if (!mongoose.isValidObjectId(arg('--org')) || !mongoose.isValidObjectId(arg('--rent')) || !arg('--name') || (apply && !args.includes('--correct-unpaid-approved'))) throw new Error('Provide --org ID --rent ID --name NAME; apply also requires --correct-unpaid-approved');
try {
  await mongoose.connect(process.env.MONGO_URI, { autoCreate: false, autoIndex: false });
  const options = {
    client: mongoose.connection.getClient(), db: mongoose.connection.db,
    expectedExtras: { electricityCharge: Number(arg('--electricity') || 0), lateFee: Number(arg('--late-fee') || 0), discount: Number(arg('--discount') || 0) },
    orgId: new mongoose.Types.ObjectId(arg('--org')), rentId: new mongoose.Types.ObjectId(arg('--rent')), name: arg('--name'),
  };
  const plan = await transitionJoiningRent({ ...options, apply: false });
  if (apply) {
    fs.mkdirSync('qa-private', { recursive: true, mode: 0o700 });
    fs.writeFileSync(`qa-private/joining-correction-approved-${arg('--rent')}.json`, JSON.stringify(plan, null, 2), { mode: 0o600 });
  }
  console.log(JSON.stringify(apply ? await transitionJoiningRent({ ...options, apply: true }) : plan, null, 2));
} catch (err) {
  console.error(err.name === 'AssertionError' ? err.message.split('\n')[0] : `Correction stopped (${err.name}); inspect privately`);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
