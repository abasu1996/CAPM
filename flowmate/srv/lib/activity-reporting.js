const cds = require('@sap/cds');
const { SELECT } = cds.ql;
const approvalActions = ['APPROVED', 'LOA_APPROVED', 'LOA_APPROVAL_PARTIALLY_APPROVED'];
const rejectionActions = ['REJECTED', 'LOA_REJECTED'];
const assignmentActions = ['ASSIGNED_BY_ADMIN', 'PROCESSOR_ASSIGNED', 'TEAM_ASSIGNED', 'TASK_PROCESSOR_ASSIGNED',
  'TASK_TEAM_ASSIGNED', 'TEAM_TASK_ASSIGNED', 'RESERVED'];
const uuid = value => /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(value);
const identities = user => [user.ID, user.email, user.userPrincipalName, user.azureObjectId].filter(Boolean).map(String);
const key = value => String(value || '').toLowerCase();
const utc = value => {
  if (!value) return null;
  if (value instanceof Date) return value.toISOString();
  let text = String(value).replace(' ', 'T');
  if (!/(Z|[+-]\d\d:\d\d)$/i.test(text)) text += 'Z';
  const date = new Date(text);
  return Number.isFinite(date.getTime()) ? date.toISOString() : null;
};
const sumActions = (actions, alias) => ({
  func: 'sum', args: [{ xpr: ['case', 'when', { ref: ['h', 'action'] }, 'in', { list: actions.map(val => ({ val })) },
    'then', { val: 1 }, 'else', { val: 0 }, 'end'] }], as: alias
});
module.exports = {
  async _activityUsers(actors) {
    if (!actors.length || !this.master) return [];
    const tokens = [...new Set(actors.filter(Boolean))];
    const conditions = ['email', 'userPrincipalName', 'azureObjectId'].map(field => ({
      xpr: [{ func: 'tolower', args: [{ ref: [field] }] }, 'in', { list: tokens.map(value => ({ val: key(value) })) }]
    }));
    const ids = tokens.filter(uuid);
    if (ids.length) conditions.push({ xpr: [{ ref: ['ID'] }, 'in', { list: ids.map(val => ({ val })) }] });
    return this.master.run(SELECT.from(this.masterEntities.Users)
      .columns('ID', 'displayName', 'email', 'userPrincipalName', 'azureObjectId')
      .where({ xpr: conditions.flatMap((c, i) => i ? ['or', c] : [c]) }));
  },

  async _readActivityReport(req, data, definition, columnsFor, exportLimit) {
    const filter = data.filter || {};
    const range = this._reportDateRange(req, filter.fromDate, filter.toDate);
    const { query: requests } = await this._i2pFilteredQuery(req, 'RequestFacts',
      { ...filter, search: null, userId: null, actor: null, action: null }, false);
    requests.columns('requestId');
    const q = SELECT.from(this.entities.ProcessHistory.name + ' as h')
      .join(cds.entities('flowmate.reporting').RequestFacts.name + ' as r').on('h.request_ID = r.ID')
      .where({ 'h.request_ID': { in: requests } })
      .where([{ ref: ['h', 'createdAt'] }, '>=', { val: range.fromDateTime }, 'and',
        { ref: ['h', 'createdAt'] }, '<=', { val: range.toDateTime }]);
    if (filter.actor) q.where({ 'h.actor': filter.actor });
    if (filter.missingActor) q.where({ 'h.actor': null });
    if (filter.actionGroup) {
      const groups = { APPROVAL: approvalActions, REJECTION: rejectionActions, SENT_BACK: ['SENT_BACK'], ASSIGNMENT: assignmentActions };
      if (!Object.hasOwn(groups, filter.actionGroup)) return req.reject(400, 'Choose a valid activity group');
      const actions = groups[filter.actionGroup];
      q.where({ 'h.action': { in: actions } });
    }
    if (filter.userId) {
      const users = await this._activityUsers([filter.userId]);
      const aliases = [...new Set([filter.userId, ...users.flatMap(identities)].map(key))];
      q.where({ xpr: [{ func: 'tolower', args: [{ ref: ['h', 'actor'] }] }, 'in',
        { list: aliases.map(val => ({ val })) }] });
    }
    if (filter.search?.trim()) {
      const search = filter.search.trim().toLowerCase();
      const fields = ['r.requestReference', 'r.requestTitle', 'h.actor', 'h.action', 'h.remarks'];
      q.where({ xpr: fields.flatMap((field, i) => [...(i ? ['or'] : []),
        { func: 'contains', args: [{ func: 'tolower', args: [{ ref: field.split('.') }] }, { val: search }] }]) });
    }
    q.columns('h.ID', 'h.request_ID', 'h.actor', 'h.action', 'h.createdAt');
    const clone = () => SELECT.from({ SELECT: cds.clone(q.SELECT), as: 'events' });
    // Options share visibility, user, request and period scope, but not the selected action.
    const optionQuery = clone().columns('action').groupBy('action').orderBy('action');
    if (filter.action) q.where({ 'h.action': filter.action });
    const summaryQuery = clone().columns('count(ID) as eventCount', 'count(distinct request_ID) as requestCount',
      'count(distinct actor) as userCount', 'max(createdAt) as lastAt');
    // Project history explicitly before deriving aggregate subqueries: joined columns are not ambiguous.
    const aggregate = data.reportKey !== 'activityevents';
    if (aggregate) {
      const group = data.reportKey === 'useractivity' ? 'h.actor' : 'h.action';
      q.SELECT.columns = [];
      q.columns(group, 'count(h.ID) as eventCount', 'count(distinct h.request_ID) as requestCount', 'max(h.createdAt) as lastAt');
      if (data.reportKey === 'useractivity') q.columns(sumActions(approvalActions, 'approvedCount'),
        sumActions(rejectionActions, 'rejectedCount'), sumActions(['SENT_BACK'], 'sentBackCount'),
        sumActions(assignmentActions, 'assignmentCount'));
      q.groupBy(group).orderBy({ ref: ['eventCount'], sort: 'desc' }, group);
    } else {
      q.SELECT.columns = [];
      q.columns('h.ID', 'h.request_ID as requestId', 'h.createdAt as requestedAt', 'h.stepNo', 'h.actor', 'h.action',
        'h.oldStatus', 'h.newStatus', 'h.remarks', 'r.requestReference', 'r.requestTitle', 'r.mainFlowName', 'r.subFlowName')
        .orderBy({ ref: ['h', 'createdAt'], sort: 'desc' }, { ref: ['h', 'ID'], sort: 'desc' });
    }
    const count = SELECT.one.from({ SELECT: cds.clone(q.SELECT), as: 'activityRows' }).columns('count(*) as total');
    delete count.SELECT.from.SELECT.orderBy;
    const page = Math.max(1, parseInt(data.page, 10) || 1);
    const pageSize = exportLimit || Math.min(200, Math.max(10, parseInt(data.pageSize, 10) || 25));
    const tx = cds.tx(req);
    const [total, rows, summaryRows, options] = await Promise.all([
      tx.run(count), tx.run(q.limit(pageSize, (page - 1) * pageSize)), tx.run(summaryQuery), tx.run(optionQuery)
    ]);
    const users = await this._activityUsers([...new Set(rows.map(r => r.actor).filter(Boolean))]);
    const byIdentity = new Map();
    users.forEach(user => identities(user).forEach(alias => {
      // Ambiguous historical identities remain unresolved instead of attributing to the wrong user.
      const token = key(alias);
      byIdentity.set(token, byIdentity.has(token) && byIdentity.get(token)?.ID !== user.ID ? null : user);
    }));
    rows.forEach(row => {
      const user = byIdentity.get(key(row.actor));
      row.actorName = user?.displayName || row.actor || 'Not recorded';
      row.actorEmail = user?.email || null;
      if (row.requestedAt) row.requestedAt = utc(row.requestedAt);
      if (row.lastAt) row.lastAt = utc(row.lastAt);
    });
    if (summaryRows[0]) summaryRows[0].lastAt = utc(summaryRows[0].lastAt);
    const columns = columnsFor(definition.columns);
    if (data.reportKey === 'activityevents') columns.find(c => c.key === 'requestedAt').label = 'Event time (UTC)';
    if (data.reportKey === 'auditactivity') columns.find(c => c.key === 'eventCount').label = 'Events';
    const applied = Object.entries({ 'Main flow': filter.processTypeCode, 'Sub flow': filter.subProcessTypeCode,
      User: filter.actor || filter.userId, Action: filter.action, 'Action group': filter.actionGroup, Search: filter.search })
      .filter(([, value]) => value).map(([label, value]) => label + ': ' + value).join('; ');
    return { title: definition.title, note: 'Period filters use event time (UTC), not request creation time. '
      + 'Counts are recorded actions, not completed tasks. Requests are distinct within each group; group totals can overlap. '
      + 'Historical actor identifiers are retained; names and emails come from matching current user records.'
      + (applied ? ' Applied filters: ' + applied + '.' : ''),
      total: Number(total.total), page, pageSize, rows, columns,
      summary: summaryRows[0], actionOptions: options.filter(o => o.action).map(o => ({ key: o.action, label: this._reportLabel(o.action) })) };
  }
};
