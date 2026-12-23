const cds = require('@sap/cds');
const PDFDocument = require('pdfkit');
const SVGtoPDF = require('svg-to-pdfkit');
const { SELECT } = cds.ql;

const CATEGORIES = {
  YET_TO_SUBMIT: 'Yet to Submit', UD_VALIDATION: 'UD Validation', LOA_APPROVAL: 'LoA Approval',
  IV: 'IV', PR: 'PR', QC: 'QC', PAYMENT_COMPLETION: 'Payment Completion',
  VENDOR_ACKNOWLEDGMENT: 'Vendor Acknowledgment', REQUEST_FOR_INFORMATION: 'Request for Information',
  BUDGET_CLEARANCE: 'Budget Clearance', WHT_CLEARANCE: 'WHT Clearance',
  TREASURY_CONFIRMATION: 'Treasury Confirmation', PROVISION_REVERSAL: 'Provision Reversal',
  GL_CONFIRMATION: 'GL Confirmation', OTHER: 'Other / unmapped activity'
};
function currentCategoryTasks() {
  return { taskStatus: { in: ['OPEN', 'SENT_BACK'] }, isCurrentStep: true,
    requestStatus: { not: { in: ['COMPLETED', 'REJECTED', 'CANCELLED', 'SUSPENDED', 'DRAFT'] } } };
}
const LABELS = {
  requestReference: 'BTP Reference', requestTitle: 'Request Title', mainFlowName: 'Main Flow', subFlowName: 'Sub Flow',
  taskFlow: 'Task Level Flow', requestedAt: 'Requested Date', createdBy: 'Created By', requesterName: 'Requester',
  entityCode: 'Entity', costCentre: 'Cost Center', wbsElement: 'WBS Element', vendorCode: 'Vendor Code', vendorName: 'Vendor Name',
  poNumber: 'PO Number', sesReference: 'GRN / SES Number', invoiceNumber: 'Invoice Number', invoiceDate: 'Invoice Date',
  invoiceGross: 'Invoice Amount Gross', vatAmount: 'VAT Amount', currencyCode: 'Currency', amount: 'Value',
  statusCode: 'Workflow Status', currentStep: 'Current Step', receivedByI2pAt: 'Received Date to I2P Team',
  ivPostedAt: 'IV Posting Date', paymentRunAt: 'Payment Run Date', paymentAt: 'Payment Date',
  pendingTask: 'Pending Task', pendingWith: 'Task Pending With', pendingSince: 'Pending Since', pendingDays: 'Pending Days',
  pendingTaskCount: 'Pending Tasks', slaDays: 'SLA Days', slaDueAt: 'SLA Due', slaResult: 'On-time / Delayed',
  processingDays: 'Processing Days', completedAt: 'Completed Date', dueDate: 'Due Date', agingDays: 'Aging Days', agingBucket: 'Aging Bucket',
  taskReference: 'Task Reference', stepNo: 'Step', taskStatus: 'Sub Status', processorName: 'User', teamName: 'Team',
  confirmationRequestedAt: 'Treasury Confirmation Requested Date', clearanceRequestedAt: 'WHT Clearance Requested Date',
  debitAccountName: 'Debit Account Name', debitAccountNumber: 'Debit Account Number', beneficiary: 'Beneficiary', userDivisionRep: 'User Division Rep',
  groupLabel: 'Category', volume: 'Request Volume', taskVolume: 'Task Volume', receivedVolume: 'Received', completedVolume: 'Completed',
  sentBackVolume: 'Sent Back', inProgressVolume: 'In Progress', pendingVolume: 'Pending', rejectedVolume: 'Rejected',
  actor: 'Changed By', action: 'Action', oldStatus: 'Previous Status', newStatus: 'New Status', remarks: 'Remarks',
  actorName: 'User', actorEmail: 'Email', lastAt: 'Last activity (UTC)', eventCount: 'Activities',
  requestCount: 'Requests worked on', approvedCount: 'Approval actions', rejectedCount: 'Rejection actions',
  sentBackCount: 'Send-back actions', assignmentCount: 'Assignments performed'
};
const NUMBER_FIELDS = new Set(['invoiceGross', 'vatAmount', 'amount', 'pendingDays', 'pendingTaskCount', 'slaDays', 'processingDays',
  'agingDays', 'currentStep', 'stepNo', 'volume', 'taskVolume', 'receivedVolume', 'completedVolume', 'sentBackVolume',
  'inProgressVolume', 'pendingVolume', 'rejectedVolume', 'eventCount', 'requestCount', 'approvedCount',
  'rejectedCount', 'sentBackCount', 'assignmentCount']);
const FLOW = ['mainFlowName', 'subFlowName', 'taskFlow'];
const PARTY = ['entityCode', 'vendorCode', 'vendorName'];
const PENDING = ['pendingTask', 'pendingWith', 'pendingTaskCount', 'pendingSince', 'pendingDays'];
const DEFINITIONS = {
  useractivity: { title: 'User Activity', activity: true, columns: ['actorName', 'actorEmail', 'requestCount', 'eventCount',
    'approvedCount', 'rejectedCount', 'sentBackCount', 'assignmentCount', 'lastAt'] },
  auditactivity: { title: 'Audit Activity', activity: true, columns: ['action', 'eventCount', 'requestCount', 'lastAt'] },
  activityevents: { title: 'Activity Event Explorer', activity: true, columns: ['requestedAt', 'requestReference', 'requestTitle',
    'mainFlowName', 'subFlowName', 'stepNo', 'action', 'actorName', 'actorEmail', 'oldStatus', 'newStatus', 'remarks'] },
  master: { title: 'I2P Master Report', entity: 'MasterReport', columns: ['requestReference', 'invoiceNumber', ...FLOW, 'invoiceDate',
    'requestedAt', 'receivedByI2pAt', 'ivPostedAt', 'paymentRunAt', 'entityCode', 'costCentre', 'wbsElement', 'vendorCode', 'vendorName',
    'poNumber', 'sesReference', 'invoiceGross', 'currencyCode', 'vatAmount', 'statusCode', ...PENDING, 'slaDays', 'slaDueAt', 'slaResult',
    'processingDays', 'paymentAt', 'agingDays', 'agingBucket'] },
  invoice: { title: 'Invoice Status Report', entity: 'MasterReport', invoicesOnly: true, columns: ['requestReference', 'invoiceNumber', ...FLOW,
    'invoiceDate', 'requestedAt', 'receivedByI2pAt', ...PARTY, 'poNumber', 'invoiceGross', 'currencyCode', 'vatAmount', 'statusCode', ...PENDING] },
  aging: { title: 'AP Aging Report', entity: 'MasterReport', invoicesOnly: true, columns: ['requestReference', 'invoiceNumber', ...PARTY,
    'invoiceDate', ...FLOW, 'requestedAt', 'receivedByI2pAt', 'dueDate', 'statusCode', 'invoiceGross', 'currencyCode', 'vatAmount', 'agingDays', 'agingBucket', ...PENDING] },
  workflow: { title: 'Workflow and SLA Report', entity: 'WorkflowReport', columns: ['requestReference', 'invoiceNumber', ...FLOW, ...PARTY,
    'requestedAt', 'receivedByI2pAt', 'ivPostedAt', 'taskReference', 'stepNo', 'statusCode', 'taskStatus', 'processorName', 'teamName',
    'pendingSince', 'pendingDays', 'slaDays', 'slaDueAt', 'slaResult', 'processingDays', 'completedAt'] },
  users: { title: 'User-wise Volume and Status', entity: 'TaskFacts', aggregate: true, columns: ['processorName', 'teamName', 'entityCode',
    'statusCode', 'taskStatus', ...FLOW, 'volume', 'taskVolume'] },
  treasury: { title: 'Treasury Confirmation Report', entity: 'TreasuryReport', columns: ['requestReference', 'receivedByI2pAt',
    'confirmationRequestedAt', 'entityCode', 'debitAccountName', 'debitAccountNumber', 'beneficiary', 'currencyCode', 'amount', 'dueDate',
    'userDivisionRep', 'taskStatus', 'processorName', 'teamName'] },
  wht: { title: 'WHT Clearance Status Report', entity: 'WhtReport', columns: ['requestReference', 'receivedByI2pAt', 'clearanceRequestedAt',
    'entityCode', 'vendorCode', 'vendorName', 'currencyCode', 'amount', 'dueDate', 'userDivisionRep', 'taskStatus', 'processorName', 'teamName'] },
  transactions: { title: 'Transaction List', entity: 'RequestFacts', columns: ['requestReference', 'requestTitle', ...FLOW, 'createdBy',
    'requesterName', 'requestedAt', 'statusCode', 'currentStep', ...PENDING] },
  category: { title: 'Category-wise View', entity: 'TaskFacts', aggregate: true, columns: ['groupLabel', 'volume'] },
  volume: { title: 'Volume and Status Dashboard', entity: 'RequestFacts', aggregate: true, columns: [...FLOW, 'currencyCode', 'receivedVolume',
    'completedVolume', 'sentBackVolume', 'inProgressVolume', 'pendingVolume', 'rejectedVolume'] },
  breached: { title: 'SLA Breached Tasks', entity: 'WorkflowReport', columns: ['requestReference', 'taskReference', ...FLOW, 'processorName',
    'teamName', 'slaDays', 'slaDueAt', 'pendingSince', 'pendingDays', 'taskStatus'] }
};
const BASE_NOTE = 'Dates and workflow milestones come from captured request/task data. Blank means not captured. '
  + 'Pending Since uses the assignment timestamp (task creation for legacy rows). '
  + 'SLA uses captured working-calendar task deadlines, with the active-step deadline as a legacy fallback. '
  + 'Activity Details shows recorded audit events. Main/sub-flow period selection uses request creation date.';

function columnsFor(keys) {
  return keys.map(key => ({ key, label: LABELS[key] || key, type: NUMBER_FIELDS.has(key) ? 'number'
    : /At$|Since$/.test(key) ? 'datetime' : /Date$/.test(key) ? 'date' : 'text' }));
}
function csvCell(value) {
  let text = value == null ? '' : String(value);
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}

module.exports = {
  async _i2pTaskTiming(req, request, step) {
    const now = this._now();
    const deadline = Number(request?.currentStep) === Number(step?.stepNo) && request?.slaDueAt
      ? { slaStartedAt: request.slaStartedAt || now, slaDueAt: request.slaDueAt }
      : request?.subProcessType_code && step?.slaDays != null
        ? await this._calculateSlaDeadline(req, request.subProcessType_code, step.slaDays, new Date(now)) : {};
    return { assignedAt: now, slaStartedAt: deadline.slaStartedAt || null, slaDueAt: deadline.slaDueAt || null,
      slaDaysSnapshot: step?.slaDays ?? null };
  },

  _registerI2pReporting() {
    this.on('getI2pReport', req => this._readI2pReport(req, req.data));
    this.on('exportI2pReport', req => this._exportI2pReport(req));
    this.on('getI2pReportActivities', req => this._i2pActivities(req));
    this.on('getI2pTaskFlows', async req => {
      const { query: q } = await this._i2pFilteredQuery(req, 'TaskFacts', { ...req.data.filter, taskFlow: null });
      q.columns('taskFlow').groupBy('taskFlow').orderBy('taskFlow');
      return (await cds.tx(req).run(q)).filter(row => row.taskFlow).map(row => ({ key: row.taskFlow, label: row.taskFlow }));
    });
    this.on('notifyI2pReportProcessor', async req => {
      const { query: q } = await this._i2pFilteredQuery(req, 'TaskFacts', {}, false);
      q.where({ ID: req.data.taskId, slaResult: 'SLA_EXCEEDED', isCurrentStep: true, taskStatus: { in: ['OPEN', 'SENT_BACK'] } });
      if (!(await cds.tx(req).run(q.limit(1))).length) return req.reject(404, 'This breached task is not available in your reporting scope');
      const task = await cds.tx(req).run(SELECT.one.from(this.entities.ProcessTasks).where({ ID: req.data.taskId }));
      return { recipientCount: await this._notifyTaskAssignment(req, { task, failWhenUnassigned: true,
        recipientScope: 'PROCESSOR', notificationType: 'REMINDER' }) };
    });
  },

  async _i2pVisibleRequestIds(req) {
    if (req._i2pScope) return req._i2pScope;
    const q = SELECT.from(this.entities.ProcessRequests).columns('ID');
    if (!this._isAdministrator(req)) {
      if (this._canProvisionRequests(req)) q.where({ createdBy: req.user.id });
      else {
        const user = await this._currentReservationUser(req, this.masterEntities.Users);
        const delegates = await this._activeDelegatorIds(req, user.user.ID);
        const teams = await this._activeTeamIdsForUser(user.user.ID);
        this._applyVisibleRequestsWhere(q, user, delegates, teams);
        // Drafts never gain team visibility through the reporting endpoints.
        q.where({ xpr: [{ ref: ['status_code'] }, '!=', { val: 'DRAFT' }, 'or',
          this._recordOwnerPredicate(user, 'requesterUser_ID', 'requesterEmail')] });
      }
    }
    req._i2pScope = { SELECT: q.SELECT };
    return req._i2pScope;
  },

  async _i2pFilteredQuery(req, entity, filter = {}, withPeriod = true) {
    const target = cds.entities('flowmate.reporting')[entity];
    const q = SELECT.from(target).where({ requestId: { in: await this._i2pVisibleRequestIds(req) } });
    if (withPeriod) {
      const range = this._reportDateRange(req, filter.fromDate, filter.toDate);
      const dateField = filter.periodBasis === 'COMPLETED' && target.elements.requestCompletedAt ? 'requestCompletedAt' : 'requestedAt';
      q.where([{ ref: [dateField] }, '>=', { val: range.fromDateTime }, 'and',
        { ref: [dateField] }, '<=', { val: range.toDateTime }]);
    }
    const has = field => Boolean(target.elements[field]);
    for (const [input, field] of Object.entries({ processTypeCode: 'mainFlowCode', subProcessTypeCode: 'subFlowCode',
      currencyCode: 'currencyCode', entityCode: 'entityCode', slaResult: 'slaResult', statusGroup: 'statusGroup', taskStatus: 'taskStatus' })) {
      if (filter[input] && has(field)) q.where({ [field]: filter[input] });
    }
    if (filter.statusCode) q.where({ [has('statusCode') ? 'statusCode' : 'requestStatus']: filter.statusCode });
    const taskFilters = {};
    if (filter.taskFlow) taskFilters.taskFlow = filter.taskFlow;
    if (filter.categoryCode) Object.assign(taskFilters, currentCategoryTasks(), { categoryCode: filter.categoryCode });
    if (filter.taskStatus && (!has('taskStatus') || filter.categoryCode)) {
      taskFilters.taskStatus = filter.categoryCode && !['OPEN', 'SENT_BACK'].includes(filter.taskStatus) ? '__NO_MATCH__' : filter.taskStatus;
    }
    if (filter.userId) {
      const user = this.master ? await this._getUser(req, filter.userId, this.masterEntities.Users) : null;
      taskFilters.xpr = [this._recordOwnerPredicate({ user: { ID: filter.userId, email: user?.email } },
        'processorUserId', 'ownershipEmail')];
    }
    if (Object.keys(taskFilters).length) {
      if (has('categoryCode')) q.where(taskFilters);
      else q.where({ requestId: { in: SELECT.from(cds.entities('flowmate.reporting').TaskFacts).columns('requestId').where(taskFilters) } });
    }
    if (filter.agingBucket) {
      if (has('agingBucket')) q.where({ agingBucket: filter.agingBucket });
      else q.where({ requestId: { in: SELECT.from(cds.entities('flowmate.reporting').MasterReport).columns('requestId').where({ agingBucket: filter.agingBucket }) } });
    }
    if (filter.search?.trim()) {
      const predicates = [];
      for (const field of ['requestReference', 'requestTitle', 'vendorName', 'invoiceNumber']) {
        if (!has(field)) continue;
        if (predicates.length) predicates.push('or');
        predicates.push({ func: 'contains', args: [{ func: 'tolower', args: [{ ref: [field] }] }, { val: filter.search.trim().toLowerCase() }] });
      }
      if (predicates.length) q.where({ xpr: predicates });
    }
    // CQN builders are thenables: returning one directly from async would execute it.
    return { query: q };
  },

  _i2pDefinition(req, key) {
    const definition = Object.hasOwn(DEFINITIONS, key) && DEFINITIONS[key];
    if (!definition) return req.reject(400, 'Select a valid I2P report');
    return definition;
  },

  async _readI2pReport(req, data, exportLimit = 0) {
    const definition = this._i2pDefinition(req, data.reportKey);
    if (definition.activity) return this._readActivityReport(req, data, definition, columnsFor, exportLimit);
    const filter = data.filter || {};
    const page = Math.max(1, Number.parseInt(data.page, 10) || 1);
    const pageSize = exportLimit || Math.min(200, Math.max(10, Number.parseInt(data.pageSize, 10) || 25));
    const { query: q } = await this._i2pFilteredQuery(req, definition.entity, filter);
    // Use CQN's comparison operator so the HANA renderer inlines SQL NULL;
    // a raw `is not` with { val: null } would incorrectly produce `IS NOT ?`.
    if (definition.invoicesOnly) q.where({ xpr: [{ ref: ['invoiceNumber'] }, '!=', { val: null }, 'or', { ref: ['invoiceDate'] }, '!=', { val: null }] });
    if (data.reportKey === 'breached') q.where({ slaResult: 'SLA_EXCEEDED', isCurrentStep: true,
      taskStatus: { in: ['OPEN', 'SENT_BACK'] }, requestStatus: { not: { in: ['COMPLETED', 'REJECTED', 'CANCELLED', 'SUSPENDED'] } } });
    if (data.reportKey === 'category') return this._i2pCategories(req, filter, q, page, pageSize);
    if (data.reportKey === 'users') {
      const group = ['processorUserId', 'processorName', 'teamName', 'entityCode', 'requestStatus', 'taskStatus', 'mainFlowName', 'subFlowName', 'taskFlow'];
      q.columns(...group, 'count(distinct requestId) as volume', 'count(ID) as taskVolume').groupBy(...group);
      q.orderBy('processorName', 'taskFlow', 'processorUserId', 'entityCode', 'requestStatus', 'taskStatus', 'mainFlowName', 'subFlowName', 'teamName');
    } else if (data.reportKey === 'volume') {
      const group = ['mainFlowCode', 'mainFlowName', 'subFlowCode', 'subFlowName', 'pendingTask', 'currencyCode'];
      q.columns(...group, 'count(ID) as receivedVolume',
        "sum(case when statusGroup = 'Completed' then 1 else 0 end) as completedVolume",
        "sum(case when statusGroup = 'Sent Back' then 1 else 0 end) as sentBackVolume",
        "sum(case when statusGroup = 'In Progress' then 1 else 0 end) as inProgressVolume",
        "sum(case when statusGroup = 'Pending' then 1 else 0 end) as pendingVolume",
        "sum(case when statusGroup = 'Rejected' then 1 else 0 end) as rejectedVolume").groupBy(...group);
      q.orderBy(...group);
    } else q.orderBy({ ref: ['requestedAt'], sort: 'desc' }, 'ID');

    const countQuery = SELECT.one.from({ SELECT: cds.clone(q.SELECT), as: 'reportRows' }).columns('count(*) as total');
    delete countQuery.SELECT.from.SELECT.orderBy;
    const count = await cds.tx(req).run(countQuery);
    const total = Number(count.total || 0);
    const rows = await cds.tx(req).run(q.limit(pageSize, (page - 1) * pageSize));
    for (const row of rows) {
      if (row.requestStatus) { row.statusCode = row.requestStatus; delete row.requestStatus; }
      if (row.taskReference) row.taskId = row.ID;
      row.canNotifyProcessor = Boolean(row.processorUserId || row.assignedUserId || row.processorEmail);
      if (data.reportKey === 'volume') {
        row.taskFlow = row.pendingTask || 'No active task';
        row.groupLabel = [row.mainFlowName, row.subFlowName, row.taskFlow].filter(Boolean).join(' / ');
      }
      if (row.pendingTaskCount > 1) {
        row.pendingTask = `${row.pendingTask} (+${row.pendingTaskCount - 1} more)`;
        row.pendingWith = `${row.pendingWith} (+ other pending tasks)`;
      }
    }
    let note = BASE_NOTE;
    if (['master', 'invoice', 'aging'].includes(data.reportKey)) note += ' One row per invoice; requests without invoice rows use header values. Do not sum repeated request-level values.';
    if (data.reportKey === 'users') note += ' Volume counts distinct requests per user/status/flow group; Task Volume counts tasks. Group totals can overlap.';
    if (data.reportKey === 'volume') note += ' Received counts requests created in the period; statuses reflect current state. Sent Back is counted separately from Pending.';
    return { title: definition.title, note, total, page, pageSize, columns: columnsFor(definition.columns), rows };
  },

  _applyI2pDashboardDimensions(query, filter, idField = 'ID') {
    if (filter.currencyCode) query.where({ currencyCode: filter.currencyCode });
    if (filter.taskFlow) query.where({ [idField]: { in: SELECT.from(cds.entities('flowmate.reporting').TaskFacts)
      .columns('requestId').where({ taskFlow: filter.taskFlow }) } });
    return query;
  },

  async _i2pCategories(req, filter, q, page, pageSize) {
    q.where(currentCategoryTasks())
      .columns('categoryCode', 'count(distinct requestId) as volume').groupBy('categoryCode');
    const counts = new Map((await cds.tx(req).run(q)).map(row => [row.categoryCode, Number(row.volume)]));
    const { query: drafts } = await this._i2pFilteredQuery(req, 'RequestFacts', filter);
    const draftCount = await cds.tx(req).run(drafts.where({ statusCode: 'DRAFT' }).columns('count(ID) as volume'));
    counts.set('YET_TO_SUBMIT', Number(draftCount[0]?.volume || 0));
    const rows = Object.entries(CATEGORIES).filter(([key]) => !filter.categoryCode || key === filter.categoryCode)
      .map(([categoryCode, groupLabel]) => ({ categoryCode, groupLabel, volume: counts.get(categoryCode) || 0 }));
    return { title: DEFINITIONS.category.title, note: 'Distinct requests with open tasks in the active step. A request with parallel activities may appear in multiple categories. '
      + 'Category mapping uses Admin step reporting categories, falling back to task names and LoA indicators. Unrecognised names appear under Other. Yet to Submit shows visible draft requests.',
      total: rows.length, page, pageSize, columns: columnsFor(DEFINITIONS.category.columns), rows: rows.slice((page - 1) * pageSize, page * pageSize) };
  },

  async _i2pActivities(req) {
    const { query: q } = await this._i2pFilteredQuery(req, 'RequestFacts', {}, false);
    const request = (await cds.tx(req).run(q.where({ requestId: req.data.requestId }).limit(1)))[0];
    if (!request) return req.reject(404, 'Request not found in your reporting scope');
    const tasks = await cds.tx(req).run(SELECT.from(cds.entities('flowmate.reporting').TaskFacts)
      .where({ requestId: request.ID }).orderBy('stepNo', 'taskCreatedAt', 'ID'));
    const history = await cds.tx(req).run(SELECT.from(this.entities.ProcessHistory)
      .where({ request_ID: request.ID }).orderBy('createdAt', 'ID'));
    const rows = history.map(h => {
      const candidates = tasks.filter(t => t.stepNo === h.stepNo);
      const named = candidates.filter(t => t.taskReference && (h.remarks || '').split(/[^\w-]+/).includes(t.taskReference));
      const byName = candidates.filter(t => t.taskFlow && h.remarks?.endsWith(': ' + t.taskFlow));
      const match = named.length ? named : byName;
      const task = match.length === 1 ? match[0] : null;
      return { requestId: request.ID, stepNo: h.stepNo, action: h.action, actor: h.actor || h.createdBy,
        oldStatus: h.oldStatus, newStatus: h.newStatus, requestedAt: h.createdAt, remarks: h.remarks,
        slaDueAt: task ? task.slaDueAt : request.slaDueAt, slaResult: task ? task.slaResult : request.slaResult,
        taskReference: task?.taskReference, groupLabel: task ? 'Task' : 'Request' };
    });
    const columns = columnsFor(['requestedAt', 'stepNo', 'action', 'actor', 'oldStatus', 'newStatus', 'remarks', 'taskReference', 'groupLabel', 'slaDueAt', 'slaResult']);
    columns.find(c => c.key === 'requestedAt').label = 'Event time (UTC)';
    columns.find(c => c.key === 'groupLabel').label = 'SLA scope';
    columns.find(c => c.key === 'slaResult').label = 'Current SLA result';
    return { title: request.requestReference + ' - Audit Trail', note: 'One row per recorded event. SLA is the current result for the identified task, otherwise the request.',
      total: rows.length, page: 1, pageSize: rows.length, columns, rows };
  },

  async _exportI2pReport(req) {
    const format = String(req.data.format || 'csv').toLowerCase();
    if (!['csv', 'pdf'].includes(format)) return req.reject(400, 'Choose CSV or PDF');
    const limit = format === 'pdf' ? 5000 : 50000;
    const result = await this._readI2pReport(req, { ...req.data, page: 1 }, limit);
    if (result.total > limit) return req.reject(400, `This export contains ${result.total} rows. Narrow the filters to ${limit} rows or fewer`);
    const selected = req.data.columns || [];
    const columns = selected.length ? result.columns.filter(c => selected.includes(c.key)) : result.columns;
    if (!columns.length) return req.reject(400, 'Select at least one valid report column');
    if (req.data.charts?.length && !['category', 'volume', 'users'].includes(req.data.reportKey)) return req.reject(400, 'This report has no dashboard chart');
    const charts = this._validatedReportChartSnapshots(req, 'i2p', req.data.charts);
    const fileName = `flowmate-${req.data.reportKey}-${new Date().toISOString().slice(0, 10)}.${format}`;
    const content = format === 'csv'
      ? Buffer.from('\uFEFF' + [columns.map(c => csvCell(c.label)).join(','), ...result.rows.map(row => columns.map(c => csvCell(row[c.key])).join(','))].join('\r\n'))
      : await this._i2pReportPdf(result, columns, req.data.filter || {}, charts, req.data.reportKey);
    return { fileName, mimeType: format === 'csv' ? 'text/csv;charset=utf-8' : 'application/pdf', content: content.toString('base64') };
  },

  _i2pReportPdf(result, columns, filter, charts = [], reportKey) {
    return new Promise((resolve, reject) => {
      const doc = new PDFDocument({ size: 'A3', layout: 'landscape', margin: 32, bufferPages: true });
      const chunks = [];
      doc.on('data', c => chunks.push(c));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);
      // Horizontal column bands keep every selected field legible, with BTP reference repeated.
      const anchor = columns.find(c => c.key === 'requestReference');
      const remaining = columns.filter(c => c !== anchor);
      const bands = [];
      const bandSize = anchor ? 9 : 10;
      for (let i = 0; i < remaining.length || !bands.length; i += bandSize) bands.push([...(anchor ? [anchor] : []), ...remaining.slice(i, i + bandSize)]);
      const width = doc.page.width - 64;
      let y;
      const header = (band, index) => {
        doc.font('Helvetica-Bold').fontSize(16).text(result.title, 32, 28);
        doc.font('Helvetica').fontSize(9).text(`Period: ${filter.fromDate || 'MTD'} to ${filter.toDate || 'today'} | ${result.total} rows | Column group ${index + 1}/${bands.length}`, 32, 51);
        doc.fontSize(8).text(result.note, 32, 69, { width, height: 46 });
        const cellWidth = width / band.length;
        doc.rect(32, 123, width, 32).fill('#e7eef5');
        band.forEach((c, i) => doc.fillColor('#17324d').font('Helvetica-Bold').fontSize(8).text(c.label, 36 + i * cellWidth, 129, { width: cellWidth - 8, height: 24 }));
        y = 160;
      };
      charts.forEach((chart, index) => {
        if (index) doc.addPage();
        doc.font('Helvetica-Bold').fontSize(16).text(result.title, 32, 28);
        doc.font('Helvetica').fontSize(9).text(`Period: ${filter.fromDate || 'MTD'} to ${filter.toDate || 'today'} | Chart as displayed (current page)`, 32, 53);
        SVGtoPDF(doc, chart.svg, 32, 95, { width, height: doc.page.height - 160, preserveAspectRatio: 'xMidYMid meet' });
      });
      // Render directly from the scoped query: a large user chart need not pass through the HTTP body parser.
      const userChart = reportKey === 'users' && !charts.length && result.rows.length > 0;
      if (userChart) {
        const groups = [...result.rows].sort((a, b) => Number(b.volume) - Number(a.volume)).slice(0, 15);
        doc.font('Helvetica-Bold').fontSize(16).text(result.title, 32, 28);
        doc.font('Helvetica').fontSize(10).text('Top ' + groups.length + ' groups by distinct request volume. All matching groups follow in the table.', 32, 57);
        const max = Math.max(1, ...groups.map(row => Number(row.volume)));
        groups.forEach((row, i) => {
          const y = 97 + i * 40;
          const label = [row.processorName, row.teamName, row.entityCode, row.subFlowName, row.taskFlow, row.statusCode, row.taskStatus].filter(Boolean).join(' / ');
          doc.fillColor('#263747').fontSize(9).text(label, 32, y, { width: width * 0.55, height: 33 });
          doc.rect(32 + width * 0.56, y, width * 0.35 * Number(row.volume) / max, 12).fill('#2c4fa3');
          doc.fillColor('#263747').text(String(row.volume), 32 + width * 0.93, y);
        });
      }
      let start = 0;
      do {
        // Use the tallest cell across every column band so each page set covers the same records.
        const heights = [];
        let used = 160;
        doc.font('Helvetica').fontSize(8);
        for (let i = start; i < result.rows.length; i++) {
          const row = result.rows[i];
          const height = Math.min(110, Math.max(26, ...bands.flatMap(band => band.map(c =>
            doc.heightOfString(String(row[c.key] ?? '-'), { width: width / band.length - 8 }) + 10))));
          if (used + height > doc.page.height - 52) break;
          heights.push(height); used += height;
        }
        bands.forEach((band, index) => {
          if (start || index || charts.length || userChart) doc.addPage();
          header(band, index);
          const cellWidth = width / band.length;
          heights.forEach((height, offset) => {
            const row = result.rows[start + offset];
            band.forEach((c, i) => doc.fillColor('#263747').font('Helvetica').fontSize(8)
              .text(String(row[c.key] ?? '-'), 36 + i * cellWidth, y + 3, { width: cellWidth - 8, height: height - 6, ellipsis: true }));
            doc.moveTo(32, y + height).lineTo(32 + width, y + height).strokeColor('#dce3e8').stroke();
            y += height;
          });
        });
        start += heights.length;
      } while (start < result.rows.length);
      const pages = doc.bufferedPageRange();
      for (let i = 0; i < pages.count; i++) {
        doc.switchToPage(i);
        doc.fontSize(8).fillColor('#516273').text(`Flowmate I2P | Page ${i + 1} of ${pages.count}`, 32, doc.page.height - 45, { lineBreak: false });
      }
      doc.end();
    });
  }
};

Object.defineProperty(module.exports, 'definitions', { value: DEFINITIONS });
Object.defineProperty(module.exports, 'csvCell', { value: csvCell });
