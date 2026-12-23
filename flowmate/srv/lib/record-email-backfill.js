// Pure planning only. No database or service access in this module.
const email = value => {
  const text = String(value || '').trim().toLowerCase();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text) ? text : '';
};
module.exports = function plan({ users = [], requests = [], tasks = [], identityMap = {} }) {
  const candidates = new Map(), conflicts = [], unresolved = [], operations = [];
  const remember = (id, address) => {
    const normalized = email(address);
    if (!id || !normalized) return;
    if (!candidates.has(id)) candidates.set(id, new Set());
    candidates.get(id).add(normalized);
  };
  users.forEach(user => remember(user.ID, user.email));
  for (const [id, address] of Object.entries(identityMap)) {
    if (!email(address)) throw new Error('Invalid email in the administrator identity map for ' + id);
    remember(id, address);
  }
  requests.forEach(r => {
    remember(r.requesterUser_ID, r.requesterEmail);
    remember(r.reservedByUser_ID, r.reservedByEmail);
    remember(r.processorUser_ID, r.processorEmail);
  });
  tasks.forEach(t => {
    remember(t.processorUser_ID, t.processorEmail);
    remember(t.assignedUser_ID, t.assignedUserEmail);
    // assignedTo historically stored the selected assignee's address. Names
    // and arbitrary createdBy values are deliberately not treated as evidence.
    remember(t.assignedUser_ID, t.assignedTo);
  });
  for (const [id, addresses] of candidates) if (addresses.size > 1) conflicts.push({ userId: id, emails: [...addresses] });
  if (conflicts.length) return { conflicts, unresolved, operations };
  const update = (entity, row, pairs) => {
    const changes = {};
    for (const [idField, emailField] of pairs) {
      const id = row[idField], current = email(row[emailField]);
      const address = current || (id && candidates.has(id) ? [...candidates.get(id)][0] : '');
      if (address && address !== row[emailField]) changes[emailField] = address;
      if (id && !address) unresolved.push({ entity, ID: row.ID, userId: id, field: emailField });
    }
    if (Object.keys(changes).length) operations.push({ entity, ID: row.ID, changes, expected: { ...row } });
  };
  requests.forEach(r => update('flowmate.db.ProcessRequests', r, [
    ['requesterUser_ID', 'requesterEmail'], ['reservedByUser_ID', 'reservedByEmail'], ['processorUser_ID', 'processorEmail']
  ]));
  tasks.forEach(t => update('flowmate.db.ProcessTasks', t, [
    ['assignedUser_ID', 'assignedUserEmail'], ['processorUser_ID', 'processorEmail']
  ]));
  return { conflicts, unresolved, operations };
};
