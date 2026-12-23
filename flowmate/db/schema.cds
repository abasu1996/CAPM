namespace flowmate.db;
using { User, managed, cuid, sap.common.CodeList } from '@sap/cds/common';
using { Attachments } from '@cap-js/attachments';

type RequestOrigin : String(20) enum {
    INTERNAL_USER = 'INTERNAL_USER';
    VENDOR        = 'VENDOR';
    EXTERNAL_API  = 'EXTERNAL_API';
}

entity Flows: cuid, managed {
    title       : String(100);
    description : String(500);
    projectCode : String(10);
    status      : String(20) default 'Created';
    attachments : Composition of many Attachments;
}

// annotate Flows.attachments with {
//     content @Validation.Maximum : '25MB'
//             @Core.AcceptableMediaTypes : [
//                 'application/pdf',
//                 'image/*',
//                 'text/plain',
//                 'application/msword',
//                 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
//                 'application/vnd.ms-excel',
//                 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
//             ];
// };

entity ProcessTypes : CodeList {
    key code : String(30);
    isActive : Boolean default true;
}

entity ProcessStatus : CodeList {
    key code : String(20);
    isActive : Boolean default true;
}

entity TaskStatus : CodeList {
    key code : String(20);
    isActive : Boolean default true;
}

entity ProcessSubTypes : CodeList {
    key code : String(50);
    isActive : Boolean default true;
    processType : Association to ProcessTypes;
    workingCalendar : Association to WorkingCalendars;
    loaApprovalApplicable : Boolean default false;
    processOwner : String(100);
    activityDescription : String(500);
    sapTCode : String(100);
}

entity PaymentCategories : CodeList {
    key code : String(20);
    isActive : Boolean default true;
}

entity FtkEntities : CodeList {
    key code : String(30);
    isActive : Boolean default true;
}

entity Currencies : CodeList {
    key code : String(10);
    isActive : Boolean default true;
}
entity Categories : CodeList {
    key code : String(20);
    isActive : Boolean default true;
}

entity PaymentSubCategories : CodeList {
    key code : String(20);
    isActive : Boolean default true;
}
entity PaymentMethod : CodeList {
    key code : String(20);
    isActive : Boolean default true;
}
entity TypeOfPayment : CodeList {
    key code : String(30);
    isActive : Boolean default true;
}

entity RequestDivision : CodeList {
    key code : String(30);
    isActive : Boolean default true;
}

entity Departments : CodeList {
    key code : String(100);
    isActive : Boolean default true;
}

entity GuaranteeTypes : CodeList {
    key code : String(40);
    isActive : Boolean default true;
}
entity Priorities : CodeList {
    key code : String(20);
    isActive : Boolean default true;
}

entity Operator : CodeList {
    key code : String(10);
    isActive : Boolean default true;
}
entity TelcoOperators : CodeList {
    key code : String(30);
    isActive : Boolean default true;
}
entity OtherPaymentTypes : CodeList {
    key code : String(40);
    isActive : Boolean default true;
}
entity UtilityPaymentTypes : CodeList {
    key code : String(40);
    isActive : Boolean default true;
}


@assert.unique.ccCustodianName: [custodianName]
entity CcCustodians : cuid, managed {
    custodianName : String(150) @mandatory;
    email         : String(150);
    isActive      : Boolean default true;
}

entity CostCentres : managed {
    key businessEntity : Association to FtkEntities @assert.target;
    key code           : String(30);
    name               : String(100);
    isActive           : Boolean default true;
}

@assert.unique.workingCalendarCode: [code]
entity WorkingCalendars : cuid, managed {
    code       : String(30) not null;
    name       : String(100) not null;
    timeZone   : String(100) default 'Asia/Colombo';
    isDefault  : Boolean default false;
    isActive   : Boolean default true;
    days       : Composition of many WorkingCalendarDays
                   on days.calendar = $self;
    holidays   : Composition of many WorkingCalendarHolidays
                   on holidays.calendar = $self;
}

@assert.unique.workingCalendarDay: [calendar, dayOfWeek]
entity WorkingCalendarDays : cuid, managed {
    calendar    : Association to WorkingCalendars not null;
    dayOfWeek   : Integer not null; // 1 = Monday, 7 = Sunday
    isWorkingDay: Boolean default false;
    startTime   : Time;
    endTime     : Time;
}

@assert.unique.workingCalendarHoliday: [calendar, holidayDate]
entity WorkingCalendarHolidays : cuid, managed {
    calendar     : Association to WorkingCalendars not null;
    holidayDate  : Date not null;
    name         : String(150) not null;
    isWorkingDay : Boolean default false;
    startTime    : Time;
    endTime      : Time;
    isActive     : Boolean default true;
    notes        : String(500);
}

entity LoaApproval : cuid, managed {
    ruleCode             : String(50);
    description          : String(255);
    // Optional scope. Empty means the rule is a global fallback for all sub process types.
    subProcessType       : Association to ProcessSubTypes;
    minimumAmount        : Decimal(15, 2);
    maximumAmount        : Decimal(15, 2);
    minimumInclusive     : Boolean default true;
    maximumInclusive     : Boolean default true;
    approvalMode         : String(10) default 'SINGLE'; // SINGLE or ANY
    approverRoleCodes    : String(500);
    // When true, every generated approval task must be approved. Otherwise the first decision wins.
    requireAllApprovers  : Boolean default false;
    // When true, approverUserIds is used instead of approverRoleCodes.
    directUserAssignment : Boolean default false;
    // Optional. When set, the rule applies only to requests with this requesting division.
    requestingDivision   : Association to RequestDivision;
    approverUserIds      : String(2000);
    conditionCode        : String(50);
    conditionDescription : String(1000);
    priority             : Integer default 0;
    isActive             : Boolean default true;
    remarks              : String(1000);

    // Kept for compatibility with existing deployments and API consumers.
    amount               : Decimal(15, 2);
    operator             : Association to Operator;
    roleCode             : String(40);
}

entity Users : cuid, managed {
    referenceNumber   : String(30);
    azureObjectId     : String(100);//Azure ID from microsoft graph API
    userPrincipalName : String(255);
    displayName       : String(150);
    email             : String(255);
    department        : String(100);
    @title: 'Manager'
    @Common.Text: (manager.displayName)
    @Common.TextArrangement: #TextOnly
    manager           : Association to one Users @assert.target;
    isActive          : Boolean default true;
}

entity Teams : cuid, managed {
    referenceNumber : String(30);
    teamCode        : String(30);
    name            : String(150);
    description     : String(500);
    isActive        : Boolean default true;
    members         : Composition of many TeamMembers
                      on members.team = $self;
}

@assert.unique.vendorCode: [vendorCode]
entity Vendors : cuid, managed {
    vendorCode  : String(30) not null;
    vendorName  : String(150) not null;
    vendorEmail : String(255);
}
@assert.unique.customerCode: [customerCode]
entity Customers : cuid, managed {
    customerCode  : String(30) not null;
    customerName  : String(150) not null;
    customerEmail : String(255);
}

entity TeamMembers : cuid, managed {
    referenceNumber : String(30);
    team            : Association to Teams;
    user            : Association to Users;
    displayName     : String(150);
    email           : String(255);
    isActive        : Boolean default true;
}

entity Delegations : cuid, managed {
    referenceNumber      : String(30);
    delegatorUser        : Association to Users;
    delegateUser         : Association to Users;
    delegator            : String(255);
    delegate             : String(255);
    startDate            : Date;
    endDate              : Date;
    forwardNotifications : Boolean default true;
    enabled              : Boolean default true;
    createdOnBehalf      : Boolean default false;
}

entity ProcessRequests : cuid, managed {
    referenceNumber : String(30);
    @Core.Computed
    requestOrigin : RequestOrigin not null default #INTERNAL_USER;
    processType : Association to ProcessTypes;
    subProcessType : Association to ProcessSubTypes;
    paymentCategory : Association to PaymentCategories @assert.target;
    businessEntity : Association to FtkEntities @assert.target;
    priorityConfig : Association to Priorities @assert.target;
    currency : Association to Currencies @assert.target;
    category : Association to Categories @assert.target;
    invoiceDebitNoteDate : Date;
    invoiceDebitNoteNumber : String(50);
    totalDebitNoteValue : Decimal(15, 2);
    poNumber : String(50);
    highestInvoiceValue : Decimal(15, 2);
    userDivisionRepresentativeName : String(150);
    vatAmount : Decimal(15, 2);
    sesReference : String(50);
    paymentSubCategory : Association to PaymentSubCategories @assert.target;
    whtCertificateReference : String(50);
    remainingBalanceAfterAdvanceSettlement : Decimal(15, 2); 
    invoiceDate: Date;
    invoiceNumber: String(50);
    ivDocNumber : String(50);
    glAccount : String(50);
    costCentre : String(50);
    profitCentre : String(50);
    wbsElement : String(50);
    paymentMethod : Association to PaymentMethod @assert.target;
    totalRentValue : Decimal(15, 2);
    totalSupervisionValue : Decimal(15, 2);
    securityDepositValue : Decimal(15, 2);
    totalValue : Decimal(15, 2);
    ofnReference : String(50);
    siteId : String(50);
    siteName : String(150);
    fuelInclVat     : Decimal(15, 2);
    taxi            : Decimal(15, 2);
    highestValueInFile : Decimal(15, 2);
    brcHighestTransactionValue                : Decimal(15, 2);
    whtNicHighestTransactionValue             : Decimal(15, 2);
    lessThan100kNicBlankHighestTransactionValue : Decimal(15, 2);
    totalPaymentValueForMonth                 : Decimal(15, 2);
    retentionRepaymentValue                   : Decimal(15, 2);
    highestRefundValueOfFile : Decimal(15, 2);
    totalInvoiceValue : Decimal(15, 2);
    liabilityBookingDocumentNumber : String(50);
    invoiceDescription : String(500);
    highestMonthlyRentalValueInFile : Decimal(15, 2);
    totalFileValue                 : Decimal(15, 2);
    totalPayableValue : Decimal(15, 2);
    paymentDescription : LargeString;
    authorityVendorCode : String(30);
    authorityVendorName : String(150);
    employeeVendorCode : String(30);
    employeeVendorName : String(150);
    otherPaymentType : Association to OtherPaymentTypes @assert.target;
    utilityPaymentType : Association to UtilityPaymentTypes @assert.target;
    transactionDate : Date;
    totalAmountForeignCurrency : Decimal(15, 2);
    totalAmountLKR : Decimal(15, 2);
    balanceToBeReturned : Decimal(15, 2);
    nameEmpNo    : String(150);
    designation  : String(100);
    purposeOfTrip : String(255);
    month        : Date;
    country      : String(100);
    taxType : String(100);
    reference : String(100);
    totalTaxPayable : Decimal(15, 2);
    tin : String(50);
    din : String(50);
    requestingDivision : Association to RequestDivision @assert.target;
    taxDueDate : Date;
    customer                          : Association to Customers;
    customerCode                      : String(30);
    customerName                      : String(150);
    totalInvoiceValueRelevantCurrency : Decimal(15, 2);
    totalInvoiceValueLKR              : Decimal(15, 2);
    highestPayableValueInList : Decimal(15, 2);
    ivDocumentPostingDate     : Date;
    budgetCode                        : String(50);
    trcslProformaInvoiceDate          : Date;
    typeOfPayment                     : Association to TypeOfPayment;
    trcslProformaInvoiceTotalValue    : Decimal(15, 2);
    pivApplicationNumber : String(50);
    totalPivValue        : Decimal(15, 2);
    pivDate : Date;
    cusdecDate                      : Date;
    cusdecNumber                    : String(50);
    totalDeclarationValueInCusdec   : Decimal(15, 2);
    ccCustodianName               : String(150);
    ccCustodian : Association to CcCustodians @assert.target;
    whtEligibilityConfirmation    : Boolean default false;
    transactionAmountDocumentCurrency : Decimal(15, 2);
    transactionAmountLocalCurrency    : Decimal(15, 2);
    descriptionOfPayment          : LargeString;
    justificationForCreditCardUse : LargeString;
    bankName                        : String(150);
    ccPeriodFromDate                : Date;
    ccPeriodToDate                  : Date;
    annualFee                       : Decimal(15, 2);
    stampDuty                       : Decimal(15, 2);
    latePaymentFee                  : Decimal(15, 2);
    interestCharges                 : Decimal(15, 2);
    totalAmountPayableCcSettlement  : Decimal(15, 2);
    highestValueInExcel                : Decimal(15, 2);
    aggregateTotalValueAcrossAllFiles  : Decimal(15, 2);
    processingBankAccountDetails       : String(255);
    depositedAmount : Decimal(15, 2);
    debitGL         : String(50);
    zeroIvUserConfirmationAttached : Boolean default false;
    guaranteeType              : Association to GuaranteeTypes;
    beneficiaryName            : String(150);
    beneficiaryAddress         : String(500);
    commencingDate             : Date;
    expiryDate                 : Date;
    claimDate                  : Date;
    tenderDate                 : Date;
    expectedDate                : Date;
    purposeOfBankGuarantee     : LargeString;
    bidTenderReference          : String(100);
    collectorName               : String(150);
    collectorNic                 : String(30);
    collectorContactNumber       : String(30);
    specificBgFormatAvailable    : Boolean default false;
    amountPayable             : Decimal(15,2);
    vendor : Association to Vendors;
    requesterUser : Association to Users;
    processorUser : Association to Users;
    processorTeam : Association to Teams;
    reservedByUser : Association to Users;
    predecessor : Association to ProcessRequests;
    successors  : Association to many ProcessRequests
                    on successors.predecessor = $self;
    title       : String(255);
    description : LargeString;
    taskLevelFlow    : String(255);
    vendorCode       : String(30);
    vendorName       : String(150);
    remarks          : LargeString;
    documentArchiveUrl : String(2048);
    ivArchivalUrl : String(2048);
    requester   : String(100);
    @Core.Computed
    requesterEmail : String(255);
    processor   : String(255);
    processorEmail : String(255);
    processorTeamName : String(150);
    reservedBy  : String(255);
    @Core.Computed
    reservedByEmail : String(255);
    reservedAt  : DateTime;
    department  : String(100);
    amount      : Decimal(15, 2);
    role        : String(100);
    // Server-managed LoA position and state; null mode preserves legacy requests.
    loaWorkflowMode : String(10);
    loaStepNo : Integer;
    loaBeforeProcessing : Boolean;
    loaApprovalState : String(12);
    loaRequiresAll : Boolean default false;
    loaApproverSource : String(10);
    loaApproverUserIds : String(2000);
    loaApprovalRuleCode : String(50);
    status      : Association to ProcessStatus;
    priority    : String(20);
    currentStep : Integer;
    dueDate     : Date;
    revisedDueDate : Date;
    slaStartedAt : DateTime;
    slaDueAt    : DateTime;
    slaCalendarCode : String(30);
    completedAt : DateTime;
    telcoOperator : Association to TelcoOperators @assert.target;
    //treasury
    treasuryEntity     : Association to FtkEntities @assert.target;
    debitAccountName   : String(150);
    debitAccountNumber : String(50);
    beneficiary         : String(150);
    treasuryCurrency : Association to Currencies @assert.target;
    treasuryAmount   : Decimal(15,2);
    treasuryDueDate     : Date;
    treasuryUserDivisionRep : String(50);
    //wht
    whtEntity      : Association to FtkEntities @assert.target;
    whtCurrency    : Association to Currencies @assert.target;
    whtVendor      : String;
    whtDueDate     : Date;
    whtAmount      : Decimal(15,2);
    whtUserDivisionRep : String(50);
    //payorderTasklevel
    ivConfirmationValue : Decimal(15, 2);
    bankStatus : String(50);
    voucherNumber : String(50);

    invoices    : Composition of many Invoices
                    on invoices.request = $self;
    directForeignTravelEntries : Composition of many DirectForeignTravelEntries
                    on directForeignTravelEntries.request = $self;
    travelExpenses : Composition of many TravelExpenses
                    on travelExpenses.request = $self;
    glBreakups : Composition of many GLBreakups
                    on glBreakups.request = $self;
    settlementEntries : Composition of many SettlementEntries
                    on settlementEntries.request = $self;
    merchantEntityValues : Composition of many MerchantEntityValues
                    on merchantEntityValues.request = $self;
    tasks       : Composition of many ProcessTasks
                    on tasks.request = $self;
    involvedParties : Composition of many ProcessInvolvedParties
                    on involvedParties.request = $self;
    comments    : Composition of many ProcessComments
                    on comments.request = $self;
    attachments : Composition of many ProcessAttachments
                    on attachments.request = $self;
    emailMessages : Composition of many ProcessEmailMessages
                    on emailMessages.request = $self;
    history     : Composition of many ProcessHistory
                    on history.request = $self;
}
entity TreasuryEntries : cuid, managed {
    task : Association to ProcessTasks;
    paymentReceivedDate : Date;
    treasuryRequestDate : Date;
    entity : Association to FtkEntities @assert.target;
    bankName : String(150);
    debitAccount : String(50);
    beneficiary : String(150);
    currency : Association to Currencies @assert.target;
    amount : Decimal(15, 2);
    dueDate : Date;
    paymentMode : String(100);
    userDivisionRepresentative : String(100);
    i2pTeamMember : String(100);
}
entity WhtEntries : cuid, managed {
    task : Association to ProcessTasks;
    entity : Association to FtkEntities @assert.target;
    vendor : String(150);
    currency : Association to Currencies @assert.target;
    amount : Decimal(15, 2);
    dueDate : Date;
    userDivisionRepresentative : String(100);
}
entity Invoices : cuid, managed {
    request         : Association to ProcessRequests;
    subProcessType : Association to ProcessSubTypes;
    invoiceDate     : Date;
    invoiceNumber   : String(50);
    amount      : Decimal(15, 2);
    vatAmount       : Decimal(15, 2);
    sesReference    : String(50);
    remarks         : LargeString;
}
entity TravelExpenses : cuid {
    request       : Association to ProcessRequests;
    date          : Date;
    particulars   : String(255);
    transport     : Decimal(15, 2);
    hotel         : Decimal(15, 2);
    meals         : Decimal(15, 2);
    entertainment : Decimal(15, 2);
    laundry       : Decimal(15, 2);
    phone         : Decimal(15, 2);
    sundry        : Decimal(15, 2);
    miscellaneous : Decimal(15, 2);
    total         : Decimal(15, 2);
}
entity GLBreakups : cuid, managed {
    request : Association to ProcessRequests;
    glAccount : String(50);
    relevantDescription : String(255);
    relevantAmount : Decimal(15, 2);
    profitCentre : String(50);
    costCentre : String(50);
}
entity SettlementEntries : cuid, managed {
    request                : Association to ProcessRequests;
    paymentRequestRef      : Association to ProcessRequests; 
    paymentRequest         : String(50);
    poNumber                : String(50);
    sesReference            : String(50);
    invoiceNumber            : String(50);
    invoiceDate               : Date;
    description                : String(500);
    currency               : Association to Currencies;
    vendorCode             : String(30);
    vendorName             : String(150);
    transactionAmountDocumentCurrency : Decimal(15, 2);
    transactionAmountLocalCurrency    : Decimal(15, 2);
    availabilityOfInvoice     : Boolean default false;
}
entity MerchantEntityValues : cuid, managed {
    request            : Association to ProcessRequests;
    businessEntity     : Association to FtkEntities;
    totalPayableValue  : Decimal(15, 2);
}
entity DirectForeignTravelEntries : cuid, managed {
    request                    : Association to ProcessRequests;
    travelerName               : String(150);
    category                   : String(100);
    vendorCode                 : String(30);
    ctmProposalNo              : String(50);
    purposeOfTravel            : String(255);
    venue                      : String(150);
    departureDateTime          : DateTime;
    arrivalDateTime            : DateTime;
    budgetCode                 : String(50);
    currency                   : Association to Currencies;
    airfare                    : Decimal(15, 2);
    visaFee                    : Decimal(15, 2);
    perDayAllowanceUSD         : Decimal(15, 2);
    noOfDays                   : Integer;
    totalInUSD                 : Decimal(15, 2);
    exchangeRate               : Decimal(15, 2);
    totalInLKR                 : Decimal(15, 2);
    totalCostForeignCurrency   : Decimal(15, 2);
    totalCostLKR               : Decimal(15, 2);
    confirmedTravelItinerary   : LargeString;
    selectedScheme             : String(100);
    personalTravelInvolved     : Boolean default false;
    periodOfPersonalTravel     : String(150);
    specialRemarks             : LargeString;
}

entity ProcessTasks : cuid, managed {
    referenceNumber : String(30);
    request     : Association to ProcessRequests;
    assignedUser : Association to Users;
    processorUser : Association to Users;
    processorTeam : Association to Teams;
    stepNo      : Integer;
    taskName    : String(100);
    assignedTo  : String(100);
    @Core.Computed
    assignedUserEmail : String(255);
    processor   : String(255);
    processorEmail : String(255);
    processorTeamName : String(150);
    role        : String(100);
    isMandatory : Boolean default false;
    isTeamTask  : Boolean default false;
    isLoaApproval : Boolean default false;
    status      : Association to TaskStatus;
    decision    : String(30);
    // Captured when a demand task is created; approval remarks remain separate.
    purpose     : LargeString;
    remarks     : LargeString;
    completedAt : DateTime;
    // Reporting snapshots are additive; legacy rows remain nullable.
    @Core.Computed
    assignedAt : Timestamp;
    @Core.Computed
    slaStartedAt : Timestamp;
    @Core.Computed
    slaDueAt : Timestamp;
    @Core.Computed
    slaDaysSnapshot : Integer;
    teamMembers : Composition of many ProcessTaskTeamMembers
                    on teamMembers.task = $self;
    treasuryEntries : Composition of many TreasuryEntries
                    on treasuryEntries.task = $self;
    whtEntries : Composition of many WhtEntries
                    on whtEntries.task = $self;
}

/**
 * Reporting source for request-level SLA analytics. Keeping the normalization
 * in a CDS view lets HANA apply reporting-period filters and aggregations
 * without loading the transactional request table into the application tier.
 */
@readonly
view RequestInvoiceTotals as select from Invoices {
    key request.ID as requestId,
    sum(amount) as invoiceGross : Decimal(18,2),
    sum(vatAmount) as vatAmount : Decimal(18,2)
} group by request.ID;

// Recover a legacy manual close only from a recorded request status transition.
view ManualRequestClosures as select from ProcessHistory {
    key request.ID as requestId, key newStatus,
    max(createdAt) as closedAt : Timestamp
} where action = 'STATUS_CHANGED' and newStatus in ('COMPLETED', 'REJECTED')
  group by request.ID, newStatus;

view ReportRequestTiming as select from ProcessRequests as r
    left join ManualRequestClosures as h on h.requestId = r.ID and h.newStatus = r.status.code {
    key r.ID, coalesce(r.completedAt, h.closedAt) as closedAt : Timestamp
};

@readonly
view OverallSlaReport as select from ProcessRequests as request
    inner join ReportRequestTiming as timing on timing.ID = request.ID
    left join RequestInvoiceTotals as invoiceTotals on invoiceTotals.requestId = request.ID
{
    key request.ID                              as ID,
        request.createdAt                       as reportingDate,
        request.requesterUser.ID                as requesterUserId,
        request.processType.code                as mainFlowCode,
        request.processType.name                as mainFlowName,
        request.subProcessType.code             as subFlowCode,
        request.subProcessType.name             as subFlowName,
        request.referenceNumber                 as requestReference,
        request.title                           as requestTitle,
        coalesce(invoiceTotals.invoiceGross, request.totalInvoiceValue, request.totalValue, request.amount) as amount : Decimal(18,2),
        request.currency.code                   as currencyCode,
        request.status.code                     as statusCode,
        request.slaStartedAt                    as slaStartedAt,
        request.slaDueAt                        as slaDueAt,
        timing.closedAt                         as completedAt,
        case
            when request.status.code in ('DRAFT', 'CANCELLED', 'SUSPENDED') then 'NOT_APPLICABLE'
            when request.slaDueAt is null then 'NOT_AVAILABLE'
            when timing.closedAt is not null and timing.closedAt <= request.slaDueAt then 'WITHIN_SLA'
            when timing.closedAt is not null then 'SLA_EXCEEDED'
            when request.status.code in ('COMPLETED', 'REJECTED') then 'NOT_AVAILABLE'
            when $now <= request.slaDueAt then 'WITHIN_SLA'
            else 'SLA_EXCEEDED'
        end                                      as slaResult : String(20)
};

/** Completed-request source for average calendar-day processing analytics. */
@readonly
view AverageProcessingDaysReport as select from ProcessRequests as request
    inner join ReportRequestTiming as timing on timing.ID = request.ID {
    key request.ID                              as ID,
        timing.closedAt                         as reportingDate,
        request.requesterUser.ID                as requesterUserId,
        request.processType.code                as mainFlowCode,
        request.processType.name                as mainFlowName,
        request.subProcessType.code             as subFlowCode,
        request.subProcessType.name             as subFlowName,
        request.referenceNumber                 as requestReference,
        request.title                           as requestTitle,
        request.currency.code                   as currencyCode,
        request.createdAt                       as createdAt,
        request.status.code                     as statusCode,
        timing.closedAt                         as completedAt,
        cast(seconds_between(request.createdAt, timing.closedAt) as Decimal(18, 4)) / 86400
                                                   as processingDays : Decimal(18, 4)
}
where timing.closedAt is not null
  and request.status.code = 'COMPLETED';

entity ProcessTaskTeamMembers : cuid, managed {
    referenceNumber : String(30);
    task            : Association to ProcessTasks;
    user            : Association to Users;
    displayName     : String(150);
    email           : String(255);
    notifiedAt      : DateTime;
}

entity ProcessInvolvedParties : cuid, managed {
    referenceNumber : String(30);
    request          : Association to ProcessRequests;
    user             : Association to Users;
    team             : Association to Teams;
    displayName      : String(150);
    teamName         : String(150);
    email            : String(255);
    department       : String(100);
    purpose          : String(255);
}

entity ProcessComments : cuid, managed {
    referenceNumber : String(30);
    request : Association to ProcessRequests;
    comment : LargeString;
    userId  : String(100);
}

entity ProcessAttachments : Attachments {
    referenceNumber : String(30);
    request : Association to ProcessRequests;
}

entity ProcessEmailMessages : cuid, managed {
    referenceNumber : String(30);
    request         : Association to ProcessRequests;
    toRecipients    : LargeString;
    ccRecipients    : LargeString;
    subject         : String(255);
    body            : LargeString;
    status          : String(30) default 'QUEUED';
    interfaceSystem : String(100) default 'EMAIL';
    queuedAt        : DateTime;
    sentAt          : DateTime;
    errorMessage    : LargeString;
    attachments     : Composition of many ProcessEmailAttachments
                      on attachments.emailMessage = $self;
}

entity ProcessEmailAttachments : cuid, managed {
    referenceNumber : String(30);
    emailMessage    : Association to ProcessEmailMessages;
    attachment      : Association to ProcessAttachments;
    filename        : String(255);
    mimeType        : String(255);
}

@assert.unique.slaNotification: [notificationKey]
entity SlaNotificationStates : managed {
    key notificationKey : String(512);
    request             : Association to ProcessRequests;
    task                : Association to ProcessTasks;
    targetType          : String(20);
    recipient           : String(255);
    dueDate             : Date;
    status              : String(30) default 'PROCESSING';
    attempts            : Integer default 0;
    lastAttemptAt       : DateTime;
    notifiedAt          : DateTime;
    lastError           : LargeString;
}

annotate ProcessAttachments with {
    content @Validation.Maximum : '50MB'
            @Core.AcceptableMediaTypes : [
                'application/pdf',
                'image/*',
                'text/plain',
                'application/msword',
                'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
                'application/vnd.ms-excel',
                'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
            ];
};

entity ProcessHistory : cuid, managed {
    referenceNumber : String(30);
    request   : Association to ProcessRequests;
    stepNo    : Integer;
    action    : String(50);
    actor     : String(100);
    oldStatus : String(30);
    newStatus : String(30);
    remarks   : LargeString;
}

entity ProcessStepConfig : cuid, managed {
    referenceNumber : String(30);
    subProcessType : Association to ProcessSubTypes;
    // Retained for deployed data compatibility. New configuration uses subProcessType.
    processType   : Association to ProcessTypes;
    processorTeam : Association to Teams;
    processorTeamName : String(150);
    processorUser     : Association to Users;
    processorUserName : String(150);
    stepNo        : Integer;
    stepName      : String(100);
    stepType      : String(20) enum { PROCESSING; LOA; } default 'PROCESSING';
    activityDescription : String(500);
    role          : String(100);
    requestOrigin : RequestOrigin default #INTERNAL_USER;
    slaDays       : Integer;
    // Optional reporting classification. Existing steps can use name-based fallback.
    @assert.range
    reportingCategory : String(40) enum {
        UD_VALIDATION; LOA_APPROVAL; IV; PR; QC; PAYMENT_COMPLETION;
        VENDOR_ACKNOWLEDGMENT; REQUEST_FOR_INFORMATION; BUDGET_CLEARANCE;
        WHT_CLEARANCE; TREASURY_CONFIRMATION; PROVISION_REVERSAL; GL_CONFIRMATION; OTHER;
    };
    marksI2pReceipt : Boolean default false;
    isActiveDemandTask : Boolean default false;
    isVendorNotification : Boolean default false;
}

entity RequestFilterQueries : cuid, managed {
    referenceNumber     : String(30);
    owner               : String(255);
    name                : String(100);
    processType_code    : String(30);
    subProcessType_code : String(30);
    search              : String(255);
}

entity RequestType: cuid, managed{
    requestType: Association to RequestDropDown;

}

entity projectCode: cuid, managed{
    projectCode: String(10);

}

entity materialCode: cuid, managed{
    materialCode: String(10);
}

entity serviceCode: cuid, managed{
    serviceCode: String(10);
}

entity equipmentCode : cuid, managed {
    equipmentCode: String(10);
}

entity serviceEntrySheet: cuid, managed {
        serviceEntrySheet: String(10);      
}

entity materialReservation: cuid, managed {
    materialReservation: String(10);
}

entity civilRR: cuid, managed {
        civilRR: String(10);
}

entity powerRR: cuid, managed {
        powerRR: String(10);    
}

entity outlineContract: cuid, managed {
    outlineContract: String(10);
}

entity centralizedPO: cuid, managed {
    centralizedPO: String(10);
}

entity inhousePOProcess: cuid, managed {
    inhousePOProcess: String(10);
}

entity DNSProcess: cuid, managed {
    DNSProcess: String(10);
}
entity RequestDropDown: CodeList {
    key code: String(10);
    description: String(255);
    isActive : Boolean default true;
}
