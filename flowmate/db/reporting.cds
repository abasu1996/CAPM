namespace flowmate.reporting;

using { flowmate.db as db } from './schema';

// These are read-only views. No reporting seeds or copies of transactional data.
view StepSettings as select from db.ProcessStepConfig {
    key subProcessType.code  as subFlowCode,
    key stepNo,
        min(slaDays) as slaDays : Integer,
        min(reportingCategory) as reportingCategory : String(40),
        max(case when marksI2pReceipt = true then 1 else 0 end) as marksI2pReceipt : Integer
} group by subProcessType.code, stepNo;

view TaskSource as select from db.ProcessTasks as t
    inner join db.ProcessRequests as r on r.ID = t.request.ID
    left join StepSettings as s on s.subFlowCode = r.subProcessType.code and s.stepNo = t.stepNo
{
    key t.ID,
    r.ID as requestId,
    r.referenceNumber as requestReference,
    r.title as requestTitle,
    r.createdAt as requestedAt,
    r.completedAt as requestCompletedAt,
    r.status.code as requestStatus,
    r.processType.code as mainFlowCode,
    r.processType.name as mainFlowName,
    r.subProcessType.code as subFlowCode,
    r.subProcessType.name as subFlowName,
    r.businessEntity.code as entityCode,
    r.currency.code as currencyCode,
    r.amount as amount,
    r.vendorCode,
    r.vendorName,
    r.invoiceNumber,
    r.requesterUser.ID as requesterUserId,
    case when t.stepNo = r.currentStep then true else false end as isCurrentStep : Boolean,
    t.referenceNumber as taskReference,
    t.taskName as taskFlow,
    t.stepNo,
    t.status.code as taskStatus,
    coalesce(t.processorUser.ID, t.assignedUser.ID) as processorUserId : UUID,
    t.assignedUser.ID as assignedUserId,
    coalesce(t.processor, t.assignedTo, t.processorTeamName, 'Unassigned') as processorName : String(255),
    t.processorTeam.ID as processorTeamId,
    t.processorTeamName as teamName,
    t.processorEmail,
    case when t.processorUser.ID is not null then t.processorEmail
         else t.assignedUserEmail end as ownershipEmail : String(255),
    t.createdAt as taskCreatedAt,
    coalesce(t.assignedAt, t.createdAt) as pendingSince : Timestamp,
    t.completedAt,
    t.modifiedAt,
    t.isLoaApproval,
    t.remarks,
    s.marksI2pReceipt,
    coalesce(t.slaDaysSnapshot, s.slaDays) as slaDays : Integer,
    // The workflow stores an active-step deadline on the request. Never apply
    // that deadline to tasks from another step or to already closed tasks.
    coalesce(t.slaDueAt,
        case when t.stepNo = r.currentStep and t.status.code in ('OPEN', 'SENT_BACK')
        then r.slaDueAt else null end) as slaDueAt : Timestamp,
    case
        when t.isLoaApproval = true then 'LOA_APPROVAL'
        when lower(trim(t.taskName)) = 'wht clearance' then 'WHT_CLEARANCE'
        when lower(t.taskName) like '%treasury%' then 'TREASURY_CONFIRMATION'
        when lower(t.taskName) like '%budget%' then 'BUDGET_CLEARANCE'
        when lower(t.taskName) like '%provision%revers%' then 'PROVISION_REVERSAL'
        when lower(t.taskName) like '%gl%confirm%' then 'GL_CONFIRMATION'
        when lower(t.taskName) like '%vendor%acknow%' then 'VENDOR_ACKNOWLEDGMENT'
        when lower(t.taskName) like '%request%information%' or lower(t.taskName) like '%clarification%' then 'REQUEST_FOR_INFORMATION'
        when s.reportingCategory is not null then s.reportingCategory
        when lower(t.taskName) like '%payment%complet%' then 'PAYMENT_COMPLETION'
        when lower(t.taskName) like '%payment%run%' or upper(t.role) = 'PR' then 'PR'
        when lower(t.taskName) like '%quality%' or upper(t.role) = 'QC' then 'QC'
        when lower(t.taskName) like '%ud%valid%' or lower(t.taskName) like '%user%division%valid%' then 'UD_VALIDATION'
        when lower(t.taskName) like '%invoice%valid%' or lower(t.taskName) like '%iv%confirm%' or lower(t.taskName) like '%invoice%post%' or upper(t.role) = 'IV' then 'IV'
        when lower(t.taskName) like '%loa%' then 'LOA_APPROVAL'
        else 'OTHER'
    end as categoryCode : String(40)
};

@readonly
view TaskFacts as select from TaskSource {
    *,
    case when taskStatus in ('OPEN', 'SENT_BACK')
         then floor(seconds_between(pendingSince, $now) / 86400) else 0 end as pendingDays : Integer,
    case when completedAt is not null then seconds_between(taskCreatedAt, completedAt) / 86400
         else null end as processingDays : Decimal(18,4),
    case when taskStatus in ('CANCELLED', 'SUSPENDED', 'SUPERSEDED') then 'NOT_APPLICABLE'
         when slaDueAt is null or (completedAt is null and taskStatus in ('APPROVED', 'REJECTED')) then 'NOT_AVAILABLE'
         when completedAt is not null and completedAt > slaDueAt then 'SLA_EXCEEDED'
         when completedAt is not null then 'WITHIN_SLA'
         when $now > slaDueAt then 'SLA_EXCEEDED' else 'WITHIN_SLA' end as slaResult : String(20)
};

view PendingTasks as select from TaskFacts {
    key requestId,
    count(ID) as pendingTaskCount : Integer,
    min(taskFlow) as pendingTask : String(100),
    min(processorName) as pendingWith : String(255),
    min(pendingSince) as pendingSince : Timestamp
} where taskStatus in ('OPEN', 'SENT_BACK') and isCurrentStep = true group by requestId;

view Milestones as select from TaskFacts {
    key requestId,
    // Team snapshots are recorded by the workflow, not manually entered report dates.
    min(case when marksI2pReceipt = 1 or upper(teamName) like '%I2P%' then taskCreatedAt else null end) as receivedByI2pAt : Timestamp,
    max(case when categoryCode = 'IV' and taskStatus = 'APPROVED' then completedAt else null end) as ivPostedAt : Timestamp,
    max(case when categoryCode = 'PR' and taskStatus = 'APPROVED' then completedAt else null end) as paymentRunAt : Timestamp,
    max(case when categoryCode = 'PAYMENT_COMPLETION' and taskStatus = 'APPROVED' then completedAt else null end) as paymentAt : Timestamp
} group by requestId;

@readonly
view RequestFacts as select from db.ProcessRequests as r
    inner join db.OverallSlaReport as timing on timing.ID = r.ID
    left join PendingTasks as p on p.requestId = r.ID
    left join Milestones as m on m.requestId = r.ID
    left join StepSettings as s on s.subFlowCode = r.subProcessType.code and s.stepNo = r.currentStep
    left join db.RequestInvoiceTotals as invoiceTotals on invoiceTotals.requestId = r.ID
{
    key r.ID,
    r.ID as requestId,
    r.referenceNumber as requestReference,
    r.title as requestTitle,
    r.processType.code as mainFlowCode,
    r.processType.name as mainFlowName,
    r.subProcessType.code as subFlowCode,
    r.subProcessType.name as subFlowName,
    coalesce(p.pendingTask, r.taskLevelFlow) as taskFlow : String(255),
    r.createdAt as requestedAt,
    r.createdBy,
    r.requester as requesterName,
    r.requesterUser.ID as requesterUserId,
    r.status.code as statusCode,
    r.currentStep,
    r.businessEntity.code as entityCode,
    r.businessEntity.name as entityName,
    r.costCentre,
    r.wbsElement,
    r.vendorCode,
    r.vendorName,
    r.poNumber,
    r.sesReference,
    coalesce(r.invoiceNumber, r.invoiceDebitNoteNumber) as invoiceNumber : String(50),
    coalesce(r.invoiceDate, r.invoiceDebitNoteDate) as invoiceDate : Date,
    coalesce(invoiceTotals.invoiceGross, r.totalInvoiceValue, r.totalValue, r.amount) as invoiceGross : Decimal(18,2),
    coalesce(invoiceTotals.invoiceGross, r.totalInvoiceValue, r.totalValue, r.amount) as amount : Decimal(18,2),
    coalesce(invoiceTotals.vatAmount, r.vatAmount) as vatAmount : Decimal(18,2),
    r.currency.code as currencyCode,
    coalesce(r.taxDueDate, r.revisedDueDate, r.dueDate) as dueDate : Date,
    timing.completedAt,
    r.slaStartedAt,
    r.slaDueAt,
    s.slaDays,
    m.receivedByI2pAt,
    m.ivPostedAt,
    m.paymentRunAt,
    m.paymentAt,
    coalesce(p.pendingTaskCount, 0) as pendingTaskCount : Integer,
    p.pendingTask,
    p.pendingWith,
    p.pendingSince,
    case when p.pendingSince is not null then floor(seconds_between(p.pendingSince, $now) / 86400) else null end as pendingDays : Integer,
    floor(seconds_between(r.createdAt, $now) / 86400) as agingDays : Integer,
    case when timing.completedAt is not null then seconds_between(r.createdAt, timing.completedAt) / 86400 else null end as processingDays : Decimal(18,4),
    timing.slaResult,
    case when r.status.code = 'DRAFT' then 'Yet to Submit'
         when r.status.code = 'COMPLETED' then 'Completed'
         when r.status.code in ('REJECTED', 'CANCELLED') then 'Rejected'
         when r.status.code = 'SENT_BACK' then 'Sent Back'
         when r.status.code in ('PENDING_APPROVAL', 'SUSPENDED') then 'Pending'
         else 'In Progress' end as statusGroup : String(30),
    r.debitAccountName,
    r.debitAccountNumber,
    r.beneficiary,
    r.treasuryEntity.code as treasuryEntityCode,
    r.treasuryCurrency.code as treasuryCurrencyCode,
    r.treasuryAmount,
    r.treasuryDueDate,
    r.treasuryUserDivisionRep,
    r.whtEntity.code as whtEntityCode,
    r.whtVendor,
    r.whtCurrency.code as whtCurrencyCode,
    r.whtAmount,
    r.whtDueDate,
    r.whtUserDivisionRep,
    r.userDivisionRepresentativeName as userDivisionRep
};

@readonly
view MasterReport as select from RequestFacts as r
    left join db.Invoices as i on i.request.ID = r.ID
{
    key coalesce(i.ID, r.ID) as ID : UUID,
    r.requestId, r.requestReference, r.requestTitle,
    r.mainFlowCode, r.mainFlowName, r.subFlowCode, r.subFlowName, r.taskFlow,
    r.requestedAt, r.createdBy, r.requesterName, r.requesterUserId,
    r.entityCode, r.entityName, r.costCentre, r.wbsElement, r.vendorCode, r.vendorName,
    r.poNumber,
    coalesce(i.sesReference, r.sesReference) as sesReference : String(50),
    coalesce(i.invoiceNumber, r.invoiceNumber) as invoiceNumber : String(50),
    coalesce(i.invoiceDate, r.invoiceDate) as invoiceDate : Date,
    case when i.ID is not null then i.amount else r.invoiceGross end as invoiceGross : Decimal(18,2),
    case when i.ID is not null then i.vatAmount else r.vatAmount end as vatAmount : Decimal(18,2),
    r.currencyCode, r.amount, r.statusCode, r.statusGroup, r.currentStep,
    r.receivedByI2pAt, r.ivPostedAt, r.paymentRunAt, r.paymentAt,
    r.pendingTask, r.pendingWith, r.pendingSince, r.pendingDays, r.pendingTaskCount,
    r.slaDays, r.slaDueAt, r.slaResult, r.processingDays, r.completedAt,
    r.dueDate, r.agingDays,
    case when r.agingDays <= 30 then '1-30'
         when r.agingDays <= 60 then '31-60'
         when r.agingDays <= 90 then '61-90'
         when r.agingDays <= 120 then '91-120'
         when r.agingDays <= 150 then '121-150'
         when r.agingDays <= 180 then '151-180'
         when r.agingDays <= 365 then '181-365' else '>365' end as agingBucket : String(10)
};

@readonly
view WorkflowReport as select from TaskFacts as t
    inner join RequestFacts as r on r.ID = t.requestId
{
    t.*,
    r.statusCode, r.receivedByI2pAt, r.ivPostedAt
};

@readonly
view TreasuryReport as select from TaskFacts as t
    inner join RequestFacts as r on r.ID = t.requestId
    left join db.TreasuryEntries as e on e.task.ID = t.ID
{
    key coalesce(e.ID, t.ID) as ID : UUID,
    t.ID as taskId, t.requestId, t.requestReference, t.requestTitle,
    t.mainFlowCode, t.mainFlowName, t.subFlowCode, t.subFlowName, t.taskFlow,
    t.taskStatus, r.statusCode, r.requestedAt, r.receivedByI2pAt,
    coalesce(e.treasuryRequestDate, t.taskCreatedAt) as confirmationRequestedAt : Timestamp,
    coalesce(e.entity.code, r.treasuryEntityCode, r.entityCode) as entityCode : String(30),
    r.debitAccountName,
    coalesce(e.debitAccount, r.debitAccountNumber) as debitAccountNumber : String(50),
    coalesce(e.beneficiary, r.beneficiary) as beneficiary : String(150),
    coalesce(e.currency.code, r.treasuryCurrencyCode, r.currencyCode) as currencyCode : String(10),
    coalesce(e.amount, r.treasuryAmount) as amount : Decimal(18,2),
    coalesce(e.dueDate, r.treasuryDueDate) as dueDate : Date,
    coalesce(e.userDivisionRepresentative, r.treasuryUserDivisionRep, r.userDivisionRep) as userDivisionRep : String(150),
    t.processorName, t.teamName, t.pendingSince, t.pendingDays
} where t.categoryCode = 'TREASURY_CONFIRMATION';

@readonly
view WhtReport as select from TaskFacts as t
    inner join RequestFacts as r on r.ID = t.requestId
    left join db.WhtEntries as e on e.task.ID = t.ID
{
    key coalesce(e.ID, t.ID) as ID : UUID,
    t.ID as taskId, t.requestId, t.requestReference, t.requestTitle,
    t.mainFlowCode, t.mainFlowName, t.subFlowCode, t.subFlowName, t.taskFlow,
    t.taskStatus, r.statusCode, r.requestedAt, r.receivedByI2pAt,
    t.taskCreatedAt as clearanceRequestedAt,
    coalesce(e.entity.code, r.whtEntityCode, r.entityCode) as entityCode : String(30),
    coalesce(e.vendor, r.whtVendor, r.vendorName) as vendorName : String(150),
    r.vendorCode,
    coalesce(e.currency.code, r.whtCurrencyCode, r.currencyCode) as currencyCode : String(10),
    coalesce(e.amount, r.whtAmount) as amount : Decimal(18,2),
    coalesce(e.dueDate, r.whtDueDate) as dueDate : Date,
    coalesce(e.userDivisionRepresentative, r.whtUserDivisionRep, r.userDivisionRep) as userDivisionRep : String(150),
    t.processorName, t.teamName, t.pendingSince, t.pendingDays
} where e.ID is not null or lower(trim(t.taskFlow)) = 'wht clearance';
