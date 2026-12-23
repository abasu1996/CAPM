const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const cds = require('@sap/cds');
const Flowmate = require('../srv/flowmate');
const reporting = require('../srv/lib/i2p-reporting');
const { SELECT, INSERT, UPDATE } = cds.ql;
const id = n => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const day = offset => new Date(Date.now() + offset * 86400000).toISOString();
let db, service, dates;
const request = (admin = true, userId = id(900)) => {
  const req = new cds.Request({ user: new cds.User({ id: userId, roles: admin ? ['Admin'] : [] }) });
  req.reject = (code, message) => { throw Object.assign(new Error(message), { code }); };
  return req;
};
const read = (reportKey, filter = {}, extra = {}, req = request()) => cds.tx(req, () => service._readI2pReport(req, { reportKey, filter: { ...dates, ...filter }, ...extra }));

before(async () => {
  const model = await cds.load(['db/schema.cds', 'db/reporting.cds']);
  // This isolated test database cannot resolve a HANA binding or deploy production seeds.
  db = await cds.deploy(model, { silent: true }, []).to('sqlite::memory:');
  service = {};
  for (const name of Object.getOwnPropertyNames(Flowmate.prototype)) if (name !== 'constructor') service[name] = Flowmate.prototype[name];
  service.entities = cds.entities('flowmate.db');
  service.masterEntities = { Users: {} };
  service._currentReservationUser = async req => ({ user: { ID: req.user.id } });
  service._activeDelegatorIds = async () => [];
  service._activeTeamIdsForUser = async () => [];
  dates = { fromDate: day(-180).slice(0, 10), toDate: day(1).slice(0, 10) };
  await db.run(INSERT.into('flowmate.db.ProcessTypes').entries({ code: 'PO', name: 'PO Main Flow' }));
  await db.run(INSERT.into('flowmate.db.ProcessSubTypes').entries({ code: 'PO_NON_ADV', name: 'PO Non Advance', processType_code: 'PO' }));
  await db.run(INSERT.into('flowmate.db.ProcessStepConfig').entries({ ID: id(1000), subProcessType_code: 'PO_NON_ADV', stepNo: 2, stepName: 'Payment Run', slaDays: 2 }));
  const common = { processType_code: 'PO', subProcessType_code: 'PO_NON_ADV', requesterUser_ID: id(900),
    requester: 'Alice', currentStep: 2, businessEntity_code: 'DIALOG', currency_code: 'LKR', vendorCode: 'V1', vendorName: 'Vendor One',
    status_code: 'IN_PROGRESS', createdAt: day(-40), amount: 500, slaStartedAt: day(-3), slaDueAt: day(-1), reservedBy: 'Alice', reservedByUser_ID: id(900) };
  await db.run(INSERT.into('flowmate.db.ProcessRequests').entries([
    { ...common, ID: id(1), referenceNumber: 'REQ-1', invoiceNumber: 'HEAD-1' },
    { ...common, ID: id(2), referenceNumber: 'REQ-2', currency_code: 'USD', completedAt: day(-20), status_code: 'COMPLETED' },
    { ...common, ID: id(3), referenceNumber: 'REQ-3', requesterUser_ID: id(901), reservedByUser_ID: id(901), requester: 'Bob' },
    { ...common, ID: id(4), referenceNumber: 'REQ-4', status_code: 'DRAFT', requesterUser_ID: id(901) }
  ]));
  await db.run(INSERT.into('flowmate.db.Invoices').entries([
    { ID: id(11), request_ID: id(1), invoiceNumber: 'INV-A', invoiceDate: day(-42).slice(0, 10), amount: 200, vatAmount: 20 },
    { ID: id(12), request_ID: id(1), invoiceNumber: 'INV-B', invoiceDate: day(-41).slice(0, 10), amount: 300, vatAmount: 30 }
  ]));
  const task = { request_ID: id(1), stepNo: 2, taskName: 'Payment Run', processor: 'Alice', processorUser_ID: id(900),
    processorTeamName: 'I2P Team', status_code: 'OPEN', createdAt: day(-3) };
  await db.run(INSERT.into('flowmate.db.ProcessTasks').entries([
    { ...task, ID: id(21), referenceNumber: 'TSK-1' },
    { ...task, ID: id(22), referenceNumber: 'TSK-2' },
    { ...task, ID: id(23), referenceNumber: 'TSK-FUTURE', stepNo: 3, taskName: 'Quality Check' },
    { ...task, ID: id(24), referenceNumber: 'TSK-TREASURY', taskName: 'Treasury Confirmation' },
    { ...task, ID: id(25), referenceNumber: 'TSK-WHT', taskName: 'WHT Clearance' },
    { ...task, ID: id(26), referenceNumber: 'TSK-CLOSED', taskName: 'IV Confirmation', status_code: 'APPROVED', completedAt: day(-2) },
    { ...task, ID: id(27), request_ID: id(3), processorUser_ID: id(901), processor: 'Bob' }
  ]));
  await db.run(INSERT.into('flowmate.db.TreasuryEntries').entries({ ID: id(31), task_ID: id(24), amount: 700,
    debitAccount: '1234', beneficiary: 'Beneficiary A', currency_code: 'LKR', userDivisionRepresentative: 'Rep A' }));
  await db.run(INSERT.into('flowmate.db.WhtEntries').entries({ ID: id(32), task_ID: id(25), amount: 80, vendor: 'WHT Vendor', currency_code: 'LKR' }));
});
after(async () => { await db?.disconnect(); });

test('all FDD reports execute with paging and declared columns', async () => {
  for (const key of Object.keys(reporting.definitions)) {
    const result = await read(key);
    assert.equal(result.title, reporting.definitions[key].title);
    assert.ok(result.columns.length > 0, key);
    assert.ok(result.rows.length <= result.pageSize, key);
  }
});
test('invoice grain does not multiply values by parallel tasks', async () => {
  const result = await read('invoice');
  assert.equal(result.total, 2);
  assert.equal(result.rows.reduce((total, row) => total + Number(row.invoiceGross), 0), 500);
  assert.equal(result.rows.reduce((total, row) => total + Number(row.vatAmount), 0), 50);
});
test('aging buckets use request submission age rather than invoice date', async () => {
  const result = await read('aging', { agingBucket: '31-60' });
  assert.equal(result.total, 2);
  assert.ok(result.rows.every(row => row.agingDays === 40));
});
test('breach report excludes future steps and closed tasks', async () => {
  const result = await read('breached');
  assert.ok(result.rows.length > 0);
  assert.ok(result.rows.every(row => row.stepNo === 2 && row.taskStatus === 'OPEN'));
  assert.ok(!result.rows.some(row => row.ID === id(23) || row.ID === id(26)));
});
test('user volume counts distinct requests, not history events or tasks', async () => {
  const result = await read('users', { taskFlow: 'Payment Run' });
  const alice = result.rows.find(row => row.processorName === 'Alice');
  assert.equal(Number(alice.volume), 1);
  assert.equal(Number(alice.taskVolume), 2);
});
test('treasury and WHT reports use their task-specific financial records', async () => {
  const treasury = await read('treasury');
  assert.equal(Number(treasury.rows[0].amount), 700);
  assert.equal(treasury.rows[0].debitAccountNumber, '1234');
  const wht = await read('wht');
  assert.equal(Number(wht.rows[0].amount), 80);
  assert.equal(wht.rows[0].vendorName, 'WHT Vendor');
});
test('category view counts a parallel stage once per request and excludes future tasks', async () => {
  const result = await read('category');
  assert.equal(result.rows.find(row => row.categoryCode === 'PR').volume, 2);
  assert.equal(result.rows.find(row => row.categoryCode === 'QC').volume, 0);
});
test('request and task filters apply without duplicating requests', async () => {
  const result = await read('transactions', { taskFlow: 'Payment Run', currencyCode: 'LKR', search: 'REQ-1' });
  assert.equal(result.total, 1);
  assert.equal(result.rows[0].requestReference, 'REQ-1');
});

test('category drilldowns have exactly the tile volume, even for closed and future tasks', async () => {
  for (const row of (await read('category')).rows) {
    const filter = row.categoryCode === 'YET_TO_SUBMIT' ? { statusCode: 'DRAFT' } : { categoryCode: row.categoryCode };
    assert.equal((await read('transactions', filter)).total, row.volume, row.categoryCode);
  }
  assert.deepEqual((await read('users', { userId: id(901) })).rows.map(r => r.processorName), ['Bob']);
});

test('sent-back requests are not counted as pending; unmaintained escalation is not a report column', async () => {
  await db.run(UPDATE('flowmate.db.ProcessRequests', id(3)).set({ status_code: 'SENT_BACK' }));
  try {
    const result = await read('volume', { statusCode: 'SENT_BACK' });
    assert.equal(result.total, 1);
    assert.equal(Number(result.rows[0].pendingVolume), 0);
    assert.equal(Number(result.rows[0].sentBackVolume), 1);
    assert.ok(!result.columns.some(c => c.key === 'escalatedVolume'));
  } finally { await db.run(UPDATE('flowmate.db.ProcessRequests', id(3)).set({ status_code: 'IN_PROGRESS' })); }
});

test('WHT mentioned in a submission step does not make it a clearance task', async () => {
  await db.run(UPDATE('flowmate.db.ProcessTasks', id(23)).set({ taskName: 'User submits invoice with WHT clearance' }));
  try { assert.deepEqual((await read('wht')).rows.map(r => r.taskId), [id(25)]); }
  finally { await db.run(UPDATE('flowmate.db.ProcessTasks', id(23)).set({ taskName: 'Quality Check' })); }
});

test('rejected historical requests use the audited manual close timestamp without writing it back', async () => {
  const closed = day(-2);
  await db.run(UPDATE('flowmate.db.ProcessRequests', id(3)).set({ status_code: 'REJECTED' }));
  await db.run(INSERT.into('flowmate.db.ProcessHistory').entries({ ID: id(61), request_ID: id(3),
    createdAt: closed, action: 'STATUS_CHANGED', oldStatus: 'IN_PROGRESS', newStatus: 'REJECTED', actor: 'Bob' }));
  try {
    const result = await db.run(SELECT.one.from('flowmate.db.OverallSlaReport').where({ ID: id(3) }));
    assert.equal(result.slaResult, 'WITHIN_SLA');
    assert.equal(Date.parse(result.completedAt), Date.parse(closed));
    const req = request(); req.data = { requestId: id(3) };
    const audit = await cds.tx(req, () => service._i2pActivities(req));
    assert.equal(audit.total, 1); // no synthetic rows for tasks
    assert.equal(audit.rows[0].actor, 'Bob');
    assert.equal(audit.rows[0].newStatus, 'REJECTED');
    assert.equal(audit.rows[0].slaResult, 'WITHIN_SLA');
    assert.equal((await db.run(SELECT.one.from('flowmate.db.ProcessRequests').where({ ID: id(3) }))).completedAt, null);
  } finally {
    await db.run(cds.ql.DELETE.from('flowmate.db.ProcessHistory').where({ ID: id(61) }));
    await db.run(UPDATE('flowmate.db.ProcessRequests', id(3)).set({ status_code: 'IN_PROGRESS' }));
  }
});

test('dashboard PDF paginates beyond 16 subflows without spurious one-line pages', async () => {
  const rows = Array.from({ length: 80 }, (_, i) => ({ mainFlowName: 'PO', subFlowName: 'Subflow-' + (i + 1),
    completedVolume: 1, averageProcessingDays: 2 }));
  const pdf = await service._renderReportDashboardPdf('averageprocessing', { overallAverageProcessingDays: 2,
    completedProcessingVolume: 80, mainFlowProcessingMetrics: [], subFlowProcessingMetrics: rows },
  { fromDateTime: day(-30), toDateTime: day(0) });
  const pages = (pdf.content.toString('latin1').match(/\/Type \/Page\b/g) || []).length;
  assert.ok(pages >= 4 && pages <= 6, 'Unexpected page count: ' + pages);
  if (process.env.I2P_DASHBOARD_PDF_SAMPLE) require('node:fs').writeFileSync(process.env.I2P_DASHBOARD_PDF_SAMPLE, pdf.content);
});

test('wide user exports can render without sending any chart SVG or dropping rows', async () => {
  const columns = Array.from({ length: 16 }, (_, i) => ({ key: 'c' + i, label: 'Column ' + i }));
  const rows = Array.from({ length: 150 }, (_, i) => ({
    ...Object.fromEntries(columns.map(c => [c.key, c.key + '-row-' + i])),
    processorName: 'User ' + i, volume: 150 - i
  }));
  const pdf = await service._i2pReportPdf({ title: 'User-wise Volume and Status', note: '', total: rows.length, rows },
    columns, dates, [], 'users');
  const pages = (pdf.toString('latin1').match(/\/Type \/Page\b/g) || []).length;
  // Chart followed by paired table pages for each row range, without blank footer pages.
  assert.ok(pages > 10 && pages < 19 && pages % 2 === 1, 'Unexpected page count: ' + pages);
  if (process.env.I2P_WIDE_PDF_SAMPLE) require('node:fs').writeFileSync(process.env.I2P_WIDE_PDF_SAMPLE, pdf);
});
test('non-admin reports and activity details enforce request visibility and draft privacy', async () => {
  const req = request(false);
  const result = await read('master', {}, {}, req);
  assert.ok(result.rows.every(row => row.requestId !== id(3) && row.requestId !== id(4)));
  const denied = request(false);
  denied.data = { requestId: id(3) };
  await assert.rejects(() => cds.tx(denied, () => service._i2pActivities(denied)), { code: 404 });
});
test('selected-column CSV export contains all filtered rows and escapes formulas', async () => {
  const req = request();
  req.data = { reportKey: 'invoice', format: 'csv', filter: dates, columns: ['invoiceNumber', 'invoiceGross'] };
  const result = await cds.tx(req, () => service._exportI2pReport(req));
  const csv = Buffer.from(result.content, 'base64').toString('utf8');
  assert.equal(csv.split('\r\n').length, 3);
  assert.ok(csv.includes('INV-A') && csv.includes('INV-B'));
  assert.ok(!csv.includes('Vendor Name'));
  assert.equal(reporting.csvCell('=1+1'), '"\'=1+1"');
});
test('PDF export produces a paginated server-generated PDF', async () => {
  const req = request();
  req.data = { reportKey: 'master', format: 'pdf', filter: dates };
  const result = await cds.tx(req, () => service._exportI2pReport(req));
  const content = Buffer.from(result.content, 'base64');
  assert.equal(content.subarray(0, 4).toString(), '%PDF');
  if (process.env.I2P_REPORT_PDF_SAMPLE) require('node:fs').writeFileSync(process.env.I2P_REPORT_PDF_SAMPLE, content);
});
test('legacy dashboard dimensions and currency totals remain consistent', async () => {
  const range = service._reportDateRange(request(), dates.fromDate, dates.toDate);
  const req = request();
  const totals = await cds.tx(req, () => service._getOverallSlaMetrics(req, dates, range, null));
  assert.equal(totals.overallSlaValue, null);
  assert.match(totals.valueCurrencyNotice, /currency/);
  const lkrReq = request();
  const lkr = await cds.tx(lkrReq, () => service._getOverallSlaMetrics(lkrReq, { ...dates, currencyCode: 'LKR' }, range, null));
  assert.equal(lkr.overallSlaValue, 1500);
});

test('paging counts and filtered CSV/PDF datasets use the same scope', async () => {
  const first = await read('transactions', { currencyCode: 'USD' }, { page: 1, pageSize: 10 });
  const next = await read('transactions', { currencyCode: 'USD' }, { page: 2, pageSize: 10 });
  assert.equal(first.total, 1);
  assert.equal(next.total, 1);
  assert.equal(next.rows.length, 0);
});

test('all eight aging bucket boundaries are available without changing invoice data', async () => {
  const offsets = [30, 31, 60, 61, 90, 91, 120, 121, 150, 151, 180, 181, 365, 366];
  const expected = ['1-30', '31-60', '31-60', '61-90', '61-90', '91-120', '91-120', '121-150',
    '121-150', '151-180', '151-180', '181-365', '181-365', '>365'];
  for (let i = 0; i < offsets.length; i++) {
    await db.run(UPDATE('flowmate.db.ProcessRequests', id(1)).set({ createdAt: day(-offsets[i]) }));
    const row = await db.run(SELECT.one.from('flowmate.reporting.MasterReport').where({ ID: id(11) }));
    assert.equal(row.agingBucket, expected[i], String(offsets[i]));
  }
  await db.run(UPDATE('flowmate.db.ProcessRequests', id(1)).set({ createdAt: day(-40) }));
});

test('assignment dates and historical task SLA snapshots are used when captured', async () => {
  await db.run(UPDATE('flowmate.db.ProcessTasks', id(26)).set({ assignedAt: day(-5), slaDueAt: day(-4), slaDaysSnapshot: 1 }));
  const report = await read('workflow');
  const row = report.rows.find(r => r.ID === id(26));
  assert.equal(row.slaResult, 'SLA_EXCEEDED');
  assert.equal(row.slaDays, 1);
  assert.equal(row.pendingSince, day(-5).slice(0, 10) + row.pendingSince.slice(10));
  assert.equal(row.pendingDays, 0);
});

test('Admin category mapping handles custom activity names without losing demand tasks', async () => {
  await db.run(UPDATE('flowmate.db.ProcessStepConfig', id(1000)).set({ reportingCategory: 'GL_CONFIRMATION', marksI2pReceipt: true }));
  const result = await read('category');
  assert.equal(result.rows.find(r => r.categoryCode === 'GL_CONFIRMATION').volume, 2);
  assert.equal(result.rows.find(r => r.categoryCode === 'TREASURY_CONFIRMATION').volume, 1);
  await db.run(UPDATE('flowmate.db.ProcessStepConfig', id(1000)).set({ reportingCategory: null, marksI2pReceipt: false }));
});

test('task timing preserves the active working-calendar deadline and snapshots configured SLA days', async () => {
  const started = day(-3), due = day(2);
  const timing = await service._i2pTaskTiming(request(), { currentStep: 2, slaStartedAt: started, slaDueAt: due }, { stepNo: 2, slaDays: 4 });
  assert.equal(timing.slaDueAt, due);
  assert.equal(timing.slaStartedAt, started);
  assert.equal(timing.slaDaysSnapshot, 4);
  assert.ok(timing.assignedAt);
});

test('invalid report keys, export formats and excessive export sizes are rejected', async () => {
  await assert.rejects(() => read('constructor'), { code: 400 });
  const invalid = request(); invalid.data = { reportKey: 'master', format: 'exe' };
  await assert.rejects(() => service._exportI2pReport(invalid), { code: 400 });
  const tooLarge = { ...service, _readI2pReport: async () => ({ total: 50001 }) };
  const req = request(); req.data = { reportKey: 'master', format: 'csv' };
  await assert.rejects(() => tooLarge._exportI2pReport(req), { code: 400 });
});

test('processor reminders require a visible, active breached task', async () => {
  const handlers = {};
  const reminderService = { ...service, on: (event, handler) => { handlers[event] = handler; },
    _notifyTaskAssignment: async (req, data) => { assert.equal(data.recipientScope, 'PROCESSOR'); return 1; } };
  reminderService._registerI2pReporting();
  const req = request(); req.data = { taskId: id(21) };
  assert.equal((await cds.tx(req, () => handlers.notifyI2pReportProcessor(req))).recipientCount, 1);
  const denied = request(false); denied.data = { taskId: id(27) };
  await assert.rejects(() => cds.tx(denied, () => handlers.notifyI2pReportProcessor(denied)), { code: 404 });
});

test('aggregate dashboard PDF includes the submitted SVG chart and filtered report table', async () => {
  const req = request();
  req.data = { reportKey: 'category', format: 'pdf', filter: dates, charts: [{ chartKey: 'i2pReportChart', title: 'Categories',
    svg: '<svg xmlns="http://www.w3.org/2000/svg" width="600" height="300"><rect x="20" y="20" width="100" height="200" fill="#0070b1" /></svg>' }] };
  const result = await cds.tx(req, () => service._exportI2pReport(req));
  const content = Buffer.from(result.content, 'base64');
  assert.equal(content.subarray(0, 4).toString(), '%PDF');
  const invalid = request();
  invalid.data = { ...req.data, charts: [{ chartKey: 'external', svg: req.data.charts[0].svg }] };
  await assert.rejects(() => cds.tx(invalid, () => service._exportI2pReport(invalid)), { code: 400 });
});

test('User Activity and Audit Activity use tables in the UI and paginate all rows in PDF', async () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const view = fs.readFileSync(path.join(__dirname, '../app/flowmate/webapp/view/Reports.view.xml'), 'utf8');
  const controller = fs.readFileSync(path.join(__dirname, '../app/flowmate/webapp/controller/Reports.controller.js'), 'utf8');
  const rows = Array.from({ length: 60 }, (_, i) => ({ code: 'EVENT_' + i, label: 'Activity row ' + i, count: i + 1 }));
  for (const [key, tableId, property, heading] of [
    ['users', 'userActivityTable', 'userActivity', 'User'],
    ['audit', 'auditActivityTable', 'auditActivity', 'Action']
  ]) {
    assert.match(view, new RegExp('<Table id="' + tableId + '"'));
    assert.doesNotMatch(view + controller, new RegExp(property + 'Chart'));
    const tables = [];
    const renderer = { ...service,
      _drawPdfBars() { assert.fail('Activity exports must not fall back to bar charts'); },
      _drawPdfSvgChart() { assert.fail('Activity exports must not render chart snapshots'); },
      _drawPdfTable(doc, title, data, columns) {
        tables.push({ data, columns });
        return service._drawPdfTable(doc, title, data, columns);
      } };
    const result = await renderer._renderReportDashboardPdf(key, { [property]: rows },
      { fromDateTime: day(-30), toDateTime: day(0) });
    assert.equal(tables.length, 1);
    assert.equal(tables[0].data.length, 60);
    assert.equal(tables[0].columns[0][0], heading);
    assert.deepEqual(tables[0].columns.map(c => c[1]), ['label', 'count']);
    const pages = (result.content.toString('latin1').match(/\/Type \/Page\b/g) || []).length;
    assert.ok(pages >= 3 && pages <= 5, key + ': ' + pages);
    if (process.env.I2P_ACTIVITY_PDF_DIR) fs.writeFileSync(path.join(process.env.I2P_ACTIVITY_PDF_DIR, key + '.pdf'), result.content);
    const empty = await renderer._renderReportDashboardPdf(key, { [property]: [] },
      { fromDateTime: day(-30), toDateTime: day(0) });
    assert.equal((empty.content.toString('latin1').match(/\/Type \/Page\b/g) || []).length, 1);
  }
});

test('invoice eligibility renders valid HANA SQL without parameterized IS comparisons', async () => {
  let captured;
  const instrumented = { ...service, async _i2pFilteredQuery(...args) {
    const result = await service._i2pFilteredQuery(...args);
    captured = result.query;
    return result;
  } };
  const req = request();
  await cds.tx(req, () => instrumented._readI2pReport(req, { reportKey: 'invoice', filter: dates }));
  const HANAService = require('@cap-js/hana/lib/HANAService');
  const cqn4sql = require('@cap-js/db-service/lib/cqn4sql');
  const renderer = new HANAService.CQN2SQL({ model: db.model });
  const { sql } = renderer.render(cqn4sql(cds.clone(captured), db.model));
  assert.match(sql, /invoiceNumber/i);
  assert.match(sql, /invoiceDate/i);
  assert.doesNotMatch(sql, /\bis(?: not)? \?/i);
});

test('interactive activity reports share event-date scope, exact action counts and private request access', async () => {
  const entries = [
    { ID: id(801), request_ID: id(1), actor: 'alice@example.test', action: 'APPROVED', oldStatus: 'OPEN', newStatus: 'APPROVED' },
    { ID: id(802), request_ID: id(1), actor: 'alice@example.test', action: 'SENT_BACK', oldStatus: 'OPEN', newStatus: 'SENT_BACK', remarks: 'Please clarify invoice' },
    { ID: id(803), request_ID: id(1), actor: 'alice@example.test', action: 'TASK_PROCESSOR_ASSIGNED' },
    { ID: id(804), request_ID: id(3), actor: 'bob@example.test', action: 'REJECTED' },
    { ID: id(805), request_ID: id(4), actor: 'bob@example.test', action: 'DRAFT_SAVED' }
  ].map(row => ({ ...row, createdAt: day(-1), stepNo: 2 }));
  const previousMaster = service.master;
  const previousUsers = service.masterEntities.Users;
  service.masterEntities.Users = 'flowmate.db.Users';
  service.master = { run: async () => [{ ID: id(900), email: 'alice@example.test', displayName: 'Alice Example', userPrincipalName: 'alice@example.test' }] };
  await db.run(INSERT.into('flowmate.db.ProcessHistory').entries(entries));
  try {
    const period = { fromDate: day(-2).slice(0, 10), toDate: day(0).slice(0, 10) };
    const users = await read('useractivity', period);
    assert.equal(users.total, 2);
    assert.equal(users.summary.eventCount, 5);
    assert.equal(users.summary.requestCount, 3);
    const alice = users.rows.find(r => r.actor === 'alice@example.test');
    assert.equal(alice.actorName, 'Alice Example');
    assert.equal(alice.actorEmail, 'alice@example.test');
    assert.equal(alice.eventCount, 3);
    assert.equal(alice.requestCount, 1);
    assert.equal(alice.approvedCount, 1);
    assert.equal(alice.sentBackCount, 1);
    assert.equal(alice.assignmentCount, 1);
    const drill = await read('activityevents', { ...period, actor: alice.actor });
    assert.equal(drill.total, alice.eventCount);
    assert.ok(drill.rows.every(r => r.requestReference === 'REQ-1'));
    assert.equal((await read('activityevents', { ...period, userId: id(900) })).total, 3);
    const approval = await read('activityevents', { ...period, actor: alice.actor, actionGroup: 'APPROVAL' });
    assert.equal(approval.total, alice.approvedCount);
    const restricted = await read('activityevents', period, {}, request(false));
    assert.equal(restricted.total, 3);
    assert.ok(restricted.rows.every(r => r.requestId === id(1)));
    assert.equal((await read('activityevents', { ...period, actor: 'bob@example.test' }, {}, request(false))).total, 0);
    assert.equal((await read('activityevents', { ...period, action: 'SENT_BACK', search: 'clarify' })).total, 1);
    const next = await read('activityevents', period, { page: 2, pageSize: 10 });
    assert.equal(next.total, 5);
    assert.equal(next.rows.length, 0);
    const audit = await read('auditactivity', period);
    assert.equal(audit.rows.reduce((sum, row) => sum + row.eventCount, 0), users.summary.eventCount);
    const req = request();
    req.data = { reportKey: 'activityevents', format: 'csv', filter: { ...period, actor: alice.actor }, columns: ['action', 'actorName'] };
    const csv = Buffer.from((await cds.tx(req, () => service._exportI2pReport(req))).content, 'base64').toString();
    assert.equal(csv.split('\r\n').length, 4);
    assert.ok(csv.includes('Alice Example') && !csv.includes('REJECTED'));
  } finally {
    service.master = previousMaster;
    service.masterEntities.Users = previousUsers;
    await db.run(cds.ql.DELETE.from('flowmate.db.ProcessHistory').where({ ID: { in: entries.map(e => e.ID) } }));
  }
});

test('activity drilldown links preserve filters, distinguish users and select exact action groups', () => {
  const fs = require('node:fs'), vm = require('node:vm');
  let controller;
  vm.runInNewContext(fs.readFileSync(require('node:path').join(__dirname, '../app/flowmate/webapp/controller/FddReports.controller.js'), 'utf8'), {
    sap: { ui: { define(deps, factory) {
      controller = factory(...deps.map(dep => dep.endsWith('/BaseController') ? { extend: (_, methods) => methods }
        : dep.endsWith('/reportPresentation') ? { utcTimestamp: () => '' } : {}));
    } } }
  });
  let navigation;
  const ctx = { _filter: () => ({ fromDate: '2026-12-01', toDate: '2026-12-10', processTypeCode: 'PO', action: 'APPROVED' }),
    getView: () => ({ getModel: () => ({ getProperty: () => 'useractivity' }) }),
    navTo: (route, args) => { navigation = { route, ...args }; } };
  controller._openActivityEvents.call(ctx, { actor: 'alice@example.test' }, 'SENT_BACK');
  let filter = JSON.parse(navigation['?query'].filter);
  assert.equal(navigation.reportKey, 'activityevents');
  assert.equal(filter.actor, 'alice@example.test');
  assert.equal(filter.processTypeCode, 'PO');
  assert.equal(filter.actionGroup, 'SENT_BACK');
  assert.equal(filter.action, null);
  controller._openActivityEvents.call(ctx, { actor: null });
  filter = JSON.parse(navigation['?query'].filter);
  assert.equal(filter.missingActor, true);
  assert.equal(controller._activityAction('LOA_APPROVED').state, 'Success');
  assert.equal(controller._activityAction('SENT_BACK').state, 'Warning');
});

test('email-aware visibility survives user recreation without transferring UUID action permissions', async () => {
  const owner = { user: { ID: id(920), email: ' returning@example.test ' } };
  const oldId = id(919);
  const oldResolver = service._currentReservationUser;
  service._currentReservationUser = async () => owner;
  const requests = [
    { ID: id(81), referenceNumber: 'REQ-EMAIL', requesterUser_ID: oldId, requesterEmail: ' Returning@Example.Test ',
      reservedBy: 'Returning User', reservedByUser_ID: oldId, reservedByEmail: 'returning@example.test',
      processorUser_ID: oldId, processorEmail: 'returning@example.test' },
    { ID: id(82), referenceNumber: 'REQ-OTHER', requesterUser_ID: owner.user.ID, requesterEmail: 'someoneelse@example.test' }
  ].map(row => ({ ...row, status_code: 'IN_PROGRESS', createdAt: day(-1), currentStep: 2 }));
  const tasks = [
    { ID: id(83), request_ID: id(81), processorUser_ID: oldId, processorEmail: ' RETURNING@example.test ' },
    { ID: id(84), request_ID: id(81), processorUser_ID: owner.user.ID, processorEmail: 'someoneelse@example.test' },
    { ID: id(85), request_ID: id(81), assignedUser_ID: oldId, assignedUserEmail: 'returning@example.test' }
  ].map(row => ({ ...row, taskName: 'Payment Run', status_code: 'OPEN', stepNo: 2, createdAt: day(-1) }));
  await db.run(INSERT.into('flowmate.db.ProcessRequests').entries(requests));
  await db.run(INSERT.into('flowmate.db.ProcessTasks').entries(tasks));
  try {
    const visible = await read('transactions', {}, {}, request(false, owner.user.ID));
    assert.ok(visible.rows.some(r => r.requestId === id(81)));
    assert.ok(!visible.rows.some(r => r.requestId === id(82)));
    const q = SELECT.from('flowmate.db.ProcessTasks').where({ xpr: service._taskAssignmentPredicates(owner) });
    const assigned = await db.run(q);
    assert.deepEqual(assigned.map(t => t.ID).sort(), [id(83), id(85)]);
    assert.equal(service._taskRecordVisible(tasks[0], owner), true);
    assert.equal(service._taskRecordVisible(tasks[1], owner), false);
    assert.equal(service._isTaskAssignedToCurrentUser(tasks[0], owner), false);
    const reserved = await db.run(SELECT.from('flowmate.db.ProcessRequests').where(service._reservedRecordPredicate(owner)));
    assert.deepEqual(reserved.map(r => r.ID), [id(81)]);
    const count = await db.run(SELECT.one.from('flowmate.db.ProcessRequests')
      .columns('count(ID) as total').where(service._reservedRecordPredicate(owner)));
    assert.equal(Number(count.total), reserved.length);
    const legacy = { user: { ID: id(900), email: 'alice@example.test' } };
    assert.ok((await db.run(SELECT.from('flowmate.db.ProcessTasks').where({ xpr: service._taskAssignmentPredicates(legacy) }))).length);
    const HANAService = require('@cap-js/hana/lib/HANAService');
    const renderer = new HANAService.CQN2SQL({ model: db.model });
    const normalized = require('@cap-js/db-service/lib/cqn4sql')(cds.clone(q), db.model);
    const { sql } = renderer.render(normalized);
    assert.doesNotMatch(sql, /\bis(?: not)? \?/i);
  } finally {
    service._currentReservationUser = oldResolver;
    await db.run(cds.ql.DELETE.from('flowmate.db.ProcessTasks').where({ ID: { in: tasks.map(r => r.ID) } }));
    await db.run(cds.ql.DELETE.from('flowmate.db.ProcessRequests').where({ ID: { in: requests.map(r => r.ID) } }));
  }
});
