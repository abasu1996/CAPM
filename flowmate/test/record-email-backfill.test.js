const { test } = require('node:test');
const assert = require('node:assert/strict');
const plan = require('../srv/lib/record-email-backfill');
const identity = require('../srv/lib/record-identity');
test('backfill recovers deleted-owner emails from persisted snapshots without rewriting IDs', () => {
  const result = plan({ tasks: [
    { ID: 'task', processorUser_ID: 'old', processorEmail: ' Person@Example.Test ', assignedUser_ID: 'old' }
  ], requests: [
    { ID: 'req', requesterUser_ID: 'old', reservedByUser_ID: 'old', processorUser_ID: 'old' }
  ] });
  assert.equal(result.operations.length, 2);
  assert.equal(result.unresolved.length, 0);
  assert.equal(result.operations[0].changes.requesterEmail, 'person@example.test');
  assert.ok(result.operations.every(op => Object.keys(op.changes).every(key => key.endsWith('Email'))));
});
test('ambiguous historical emails stop the entire plan', () => {
  const result = plan({ users: [{ ID: 'id', email: 'new@example.test' }], tasks: [
    { ID: 't', processorUser_ID: 'id', processorEmail: 'old@example.test' }
  ] });
  assert.equal(result.conflicts.length, 1);
  assert.equal(result.operations.length, 0);
});
test('names and createdBy never guess historical requester ownership', () => {
  const input = { requests: [{ ID: 'req', requesterUser_ID: 'missing', requester: 'Alex', createdBy: 'actor@example.test' }] };
  assert.equal(plan(input).unresolved.length, 1);
  const result = plan({ ...input, identityMap: { missing: 'verified@example.test' } });
  assert.equal(result.operations[0].changes.requesterEmail, 'verified@example.test');
});
test('capture uses validated users and ignores a supplied assignee email', async () => {
  const service = { ...identity, masterEntities: { Users: {} },
    _getUser: async (_, id) => id === 'assignee' ? { ID: id, email: ' Trusted@Example.Test ' } : null };
  const snapshots = await service._captureTaskRecordEmails({}, {
    assignedUser_ID: 'assignee', assignedUserEmail: 'forged@example.test', processorUser_ID: 'requester'
  }, { requesterUser_ID: 'requester', requesterEmail: 'requester@example.test' });
  assert.equal(snapshots.assignedUserEmail, 'trusted@example.test');
  assert.equal(snapshots.processorEmail, 'requester@example.test');
});
