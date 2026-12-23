#!/usr/bin/env node
// Default: read-only plan. Never changes IDs, memberships, roles or workflow state.
const fs = require('node:fs');
const cds = require('@sap/cds');
const plan = require('../srv/lib/record-email-backfill');
const { SELECT, UPDATE } = cds.ql;
const args = process.argv.slice(2);
const value = name => {
  const i = args.indexOf(name);
  if (i < 0) return undefined;
  if (!args[i + 1] || args[i + 1].startsWith('--')) throw new Error('Missing value for ' + name);
  return args[i + 1];
};
async function main() {
  const apply = args.includes('--apply');
  const report = value('--report'), mapping = value('--identity-map');
  const allowed = new Set(['--apply', '--allow-unresolved', '--report', '--identity-map']);
  for (let i = 0; i < args.length; i++) {
    if (!allowed.has(args[i])) throw new Error('Unknown option: ' + args[i]);
    if (['--report', '--identity-map'].includes(args[i])) i++;
  }
  if (apply && !report) throw new Error('--apply requires a NEW --report file to retain the before-values');
  cds.model = await cds.load(['db', 'srv']);
  const db = await cds.connect.to('db');
  const master = await cds.connect.to('CommonMasterDataService');
  try {
    const users = [];
    // Remote service page limits must not silently truncate a migration.
    for (let offset = 0; ; offset += 200) {
      const page = await master.run(SELECT.from(master.entities.Users).columns('ID', 'email').orderBy('ID').limit(200, offset));
      users.push(...page);
      if (page.length < 200) break;
    }
    const requests = await db.run(SELECT.from('flowmate.db.ProcessRequests').columns(
      'ID', 'requesterUser_ID', 'requesterEmail', 'reservedByUser_ID', 'reservedByEmail', 'processorUser_ID', 'processorEmail'));
    const tasks = await db.run(SELECT.from('flowmate.db.ProcessTasks').columns(
      'ID', 'assignedUser_ID', 'assignedUserEmail', 'assignedTo', 'processorUser_ID', 'processorEmail'));
    const identityMap = mapping ? JSON.parse(fs.readFileSync(mapping, 'utf8')) : {};
    if (!identityMap || Array.isArray(identityMap) || typeof identityMap !== 'object') throw new Error('Identity map must be an object: old UUID to verified email');
    const result = plan({ users, requests, tasks, identityMap });
    if (report) fs.writeFileSync(report, JSON.stringify({ createdAt: new Date().toISOString(), mode: apply ? 'APPLY_REQUESTED' : 'DRY_RUN', ...result }, null, 2), { flag: 'wx', mode: 0o600 });
    console.log(JSON.stringify({ mode: apply ? 'APPLY_REQUESTED' : 'DRY_RUN', updates: result.operations.length,
      conflicts: result.conflicts.length, unresolved: result.unresolved.length, report: report || null }));
    if (result.conflicts.length) throw new Error('Conflicting identity evidence. No writes performed; review the report.');
    if (!apply) return;
    if (result.unresolved.length && !args.includes('--allow-unresolved')) throw new Error('Unresolved historical owners. No writes performed; supply a verified map or explicitly allow unresolved rows.');
    await db.tx(async tx => {
      for (const op of result.operations) {
        const current = await tx.run(SELECT.one.from(op.entity).where({ ID: op.ID }).forUpdate());
        if (!current || !Object.entries(op.expected).every(([field, before]) => (current[field] ?? null) === (before ?? null))) {
          throw new Error('Concurrent record change: ' + op.ID + '. Entire backfill rolled back; generate a new report.');
        }
        await tx.run(UPDATE(op.entity, op.ID).set(op.changes));
      }
    });
    console.log('Applied snapshot updates only: ' + result.operations.length);
  } finally { await db.disconnect(); }
}
main().catch(error => { console.error(error.message); process.exitCode = 1; });
