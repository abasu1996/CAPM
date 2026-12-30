using { flowmate.db as fldb } from '../db/schema';
using { CommonMasterDataService as common } from './external/common-master';
using { flowmate.reporting } from '../db/reporting';

@requires: 'authenticated-user'
//@odata.draft.enabled: true
service FlowmateService {
    type ReportFilter {
        fromDate        : Date;
        toDate          : Date;
        processTypeCode : String(30);
        subProcessTypeCode : String(50);
        statusCode      : String(20);
        taskFlow        : String(100);
        currencyCode    : String(10);
        entityCode      : String(30);
        agingBucket     : String(10);
        userId          : UUID;
        search          : String(255);
        categoryCode    : String(40);
        slaResult       : String(20);
        statusGroup     : String(30);
        taskStatus      : String(20);
        periodBasis     : String(20);
        actor           : String(100);
        action          : String(50);
        actionGroup     : String(20);
        missingActor    : Boolean;
    }
    type I2pReportColumn { ![key] : String(40); label : String(100); type : String(15); }
    type I2pReportRow {
        ID : UUID; requestId : UUID; taskId : UUID;
        requestReference : String(30); requestTitle : String(255);
        mainFlowCode : String(30); mainFlowName : String(100);
        subFlowCode : String(50); subFlowName : String(100); taskFlow : String(255);
        requestedAt : Timestamp; createdBy : String(255); requesterName : String(150);
        entityCode : String(30); entityName : String(100);
        costCentre : String(50); wbsElement : String(50);
        vendorCode : String(30); vendorName : String(150); poNumber : String(50); sesReference : String(50);
        invoiceNumber : String(50); invoiceDate : Date; invoiceGross : Decimal(18,2); vatAmount : Decimal(18,2);
        amount : Decimal(18,2); currencyCode : String(10);
        statusCode : String(20); statusGroup : String(30); currentStep : Integer;
        receivedByI2pAt : Timestamp; ivPostedAt : Timestamp; paymentRunAt : Timestamp; paymentAt : Timestamp;
        pendingTask : String(100); pendingWith : String(255); pendingSince : Timestamp;
        pendingDays : Integer; pendingTaskCount : Integer;
        slaDays : Integer; slaDueAt : Timestamp; slaResult : String(20); processingDays : Decimal(18,4);
        completedAt : Timestamp; dueDate : Date; agingDays : Integer; agingBucket : String(10);
        taskReference : String(30); stepNo : Integer; taskStatus : String(20);
        processorUserId : UUID; processorName : String(255); teamName : String(150);
        confirmationRequestedAt : Timestamp; clearanceRequestedAt : Timestamp;
        debitAccountName : String(150); debitAccountNumber : String(50); beneficiary : String(150); userDivisionRep : String(150);
        categoryCode : String(40); groupLabel : String(255); volume : Integer; taskVolume : Integer;
        receivedVolume : Integer; completedVolume : Integer; sentBackVolume : Integer;
        inProgressVolume : Integer; pendingVolume : Integer; rejectedVolume : Integer;
        actor : String(100); action : String(50); oldStatus : String(30); newStatus : String(30); remarks : LargeString;
        canNotifyProcessor : Boolean;
        actorName : String(160); actorEmail : String(255); lastAt : Timestamp;
        eventCount : Integer; requestCount : Integer; approvedCount : Integer;
        rejectedCount : Integer; sentBackCount : Integer; assignmentCount : Integer;
    }
    type I2pReportResult {
        title : String(150); note : String(2000); total : Integer; page : Integer; pageSize : Integer;
        columns : many I2pReportColumn; rows : many I2pReportRow;
        summary : { eventCount : Integer; requestCount : Integer; userCount : Integer; lastAt : Timestamp; };
        actionOptions : many { ![key] : String(50); label : String(100); };
    }
    type I2pReportFile { fileName : String(150); mimeType : String(100); content : LargeString; }
    action getI2pReport(reportKey: String(30), filter: ReportFilter, page: Integer, pageSize: Integer) returns I2pReportResult;
    action exportI2pReport(reportKey: String(30), filter: ReportFilter, format: String(10), columns: many String(40), charts: many ReportChartSnapshot) returns I2pReportFile;
    action getI2pReportActivities(requestId: UUID) returns I2pReportResult;
    action getI2pTaskFlows(filter: ReportFilter) returns many { ![key] : String(100); label : String(100); };
    action notifyI2pReportProcessor(taskId: UUID) returns { recipientCount : Integer; };
    type AribaBusinessPartnerPreview {
        BusinessPartner           : String(10);
        BusinessPartnerCategory   : String(2);
        BusinessPartnerGrouping   : String(4);
        OrganizationBPName1       : String(81);
    }
    type ReportChartSnapshot {
        chartKey : String(100);
        title    : String(150);
        svg      : LargeString;
    }
    type ReportBreakdown {
        code  : String(100);
        label : String(150);
        count : Integer;
    }
    type ReportTrendPoint {
        period : String(7);
        label  : String(20);
        count  : Integer;
    }
    type ReportOverdueTask {
        ID              : UUID;
        referenceNumber : String(30);
        taskName         : String(100);
        requestId        : UUID;
        requestNumber    : String(30);
        requestTitle     : String(255);
        teamName         : String(150);
        dueDate          : Date;
        overdueDays      : Integer;
        statusCode       : String(20);
    }
    type OverallSlaMetric {
        mainFlowCode       : String(30);
        mainFlowName       : String(100);
        subFlowCode        : String(30);
        subFlowName        : String(100);
        volume             : Integer;
        value              : Decimal(18, 2);
        withinSlaVolume    : Integer;
        withinSlaValue     : Decimal(18, 2);
        withinSlaPercent   : Decimal(5, 2);
        exceededSlaVolume  : Integer;
        exceededSlaValue   : Decimal(18, 2);
        exceededSlaPercent : Decimal(5, 2);
    }
    type AverageProcessingMetric {
        mainFlowCode         : String(30);
        mainFlowName         : String(100);
        subFlowCode          : String(30);
        subFlowName          : String(100);
        completedVolume      : Integer;
        averageProcessingDays: Decimal(12, 2);
    }
    type ReportDrilldownRow {
        ID             : UUID;
        requestReference : String(30);
        requestTitle   : String(255);
        mainFlowName   : String(100);
        subFlowName    : String(100);
        amount         : Decimal(18, 2);
        statusCode     : String(20);
        createdAt      : DateTime;
        completedAt    : DateTime;
        slaDueAt       : DateTime;
        slaResult      : String(20);
        processingDays : Decimal(12, 2);
    }
    type ReportDrilldownResult {
        total    : Integer;
        page     : Integer;
        pageSize : Integer;
        rows     : many ReportDrilldownRow;
    }
    type ReportDashboard {
        valueCurrencyNotice  : String(255);
        totalRequests        : Integer;
        openRequests         : Integer;
        completedRequests    : Integer;
        overdueRequests      : Integer;
        slaCompliancePercent : Decimal(5, 2);
        statusBreakdown      : many ReportBreakdown;
        processBreakdown     : many ReportBreakdown;
        monthlyTrend         : many ReportTrendPoint;
        teamWorkload         : many ReportBreakdown;
        userActivity         : many ReportBreakdown;
        auditActivity        : many ReportBreakdown;
        overdueTasks         : many ReportOverdueTask;
        overallSlaVolume     : Integer;
        overallSlaValue      : Decimal(18, 2);
        overallWithinVolume  : Integer;
        overallWithinValue   : Decimal(18, 2);
        overallWithinPercent : Decimal(5, 2);
        overallExceededVolume  : Integer;
        overallExceededValue   : Decimal(18, 2);
        overallExceededPercent : Decimal(5, 2);
        mainFlowSlaMetrics    : many OverallSlaMetric;
        subFlowSlaMetrics     : many OverallSlaMetric;
        completedProcessingVolume : Integer;
        overallAverageProcessingDays : Decimal(12, 2);
        mainFlowProcessingMetrics : many AverageProcessingMetric;
        subFlowProcessingMetrics  : many AverageProcessingMetric;
    }
    type GuidedProcessTask {
        ID          : UUID;
        stepNo      : Integer;
        status_code : String(30);
        isMandatory : Boolean;
        isLoaApproval : Boolean;
        decision    : String(100);
    }
    type LoaApproverPreviewItem {
        ID          : UUID;
        displayName : String(150);
        email       : String(255);
        department  : String(100);
        roleCode    : String(40);
    }
    type RequestCreationLoaContext {
        loaApprovalApplicable : Boolean;
        selectionRequired     : Boolean;
        requestOrigin         : String(30);
        workflowMode          : String(20);
        stepNo                : Integer;
        stepName              : String(100);
    }
    type GuidedLoaPreview {
        requiresConfirmation : Boolean;
        stepNo               : Integer;
        stepName             : String(100);
        amount               : Decimal(18, 2);
        currencyCode         : String(10);
        ruleCode             : String(40);
        ruleDescription      : String(255);
        approvalMode         : String(20);
        approverRoleCodes    : String(1000);
        directUserAssignment : Boolean;
        requireAllApprovers  : Boolean;
        approvers            : many LoaApproverPreviewItem;
    }

    entity ProcessTypes as projection on fldb.ProcessTypes;
    entity ProcessSubTypes as projection on fldb.ProcessSubTypes;
    entity PaymentCategories as projection on fldb.PaymentCategories;
    entity FtkEntities as projection on fldb.FtkEntities;
    entity Currencies as projection on fldb.Currencies;
    entity Categories as projection on fldb.Categories;
    entity PaymentSubCategories as projection on fldb.PaymentSubCategories;
    entity PaymentMethod as projection on fldb.PaymentMethod;
    entity TypeOfPayment as projection on fldb.TypeOfPayment;
    entity RequestDivision as projection on fldb.RequestDivision;
    entity Departments as projection on fldb.Departments;
    entity GuaranteeTypes as projection on fldb.GuaranteeTypes;
    entity Priorities as projection on fldb.Priorities;
    entity Operator as projection on fldb.Operator;
    entity Roles as projection on common.Roles;
    entity TelcoOperators as projection on fldb.TelcoOperators;
    entity OtherPaymentTypes as projection on fldb.OtherPaymentTypes;
    entity UtilityPaymentTypes as projection on fldb.UtilityPaymentTypes;
    entity CcCustodians as projection on fldb.CcCustodians;
    entity CostCentres as projection on fldb.CostCentres {
    *, businessEntity : redirected to FtkEntities
    };
    entity LoaApproval as projection on fldb.LoaApproval {
        *,
        requestingDivision : redirected to RequestDivision,
        role : Association to one Roles on role.code = roleCode
    };
    entity ProcessStatus as projection on fldb.ProcessStatus;
    entity TaskStatus as projection on fldb.TaskStatus;
    entity Users as projection on common.Users {
        *,
        role : redirected to Roles,
        manager : redirected to Users
    };
    entity Teams as projection on common.Teams {
        *,
        members : redirected to TeamMembers
    };
    entity Vendors as projection on common.Vendors;
    entity Customers as projection on common.Customers;
    entity TeamMembers as projection on common.TeamMembers {
        *,
        team : redirected to Teams,
        user : redirected to Users
    };
    entity Delegations as projection on common.Delegations {
        ID,
        delegator as delegatorUser,
        delegate as delegateUser,
        delegator.email as delegator,
        delegate.email as delegate,
        startDate,
        endDate,
        forwardNotifications,
        enabled,
        createdOnBehalf
    };
    entity Invoices as projection on fldb.Invoices {
        *,
        request : redirected to ProcessRequests,
        subProcessType : redirected to ProcessSubTypes
    };
    entity DirectForeignTravelEntries as projection on fldb.DirectForeignTravelEntries {
    *,
    request : redirected to ProcessRequests,
    currency : redirected to Currencies
};
    entity TravelExpenses as projection on fldb.TravelExpenses;
    entity GLBreakups as projection on fldb.GLBreakups;
    entity MerchantEntityValues as projection on fldb.MerchantEntityValues {
    *,
    request : redirected to ProcessRequests,
    businessEntity : redirected to FtkEntities
    };
    entity TreasuryEntries as projection on fldb.TreasuryEntries {
        *,task : redirected to ProcessTasks, entity : redirected to FtkEntities,
        currency : redirected to Currencies
    };
    entity WhtEntries as projection on fldb.WhtEntries {
        *,task : redirected to ProcessTasks, entity : redirected to FtkEntities,
        currency : redirected to Currencies
    };
    entity SettlementEntries as projection on fldb.SettlementEntries {
        *,
        request : redirected to ProcessRequests,
        paymentRequestRef : redirected to ProcessRequests,
        currency : redirected to Currencies
    };
    @cds.redirection.target
    entity ProcessRequests as projection on fldb.ProcessRequests {
        *,
        @Core.Computed: false
        virtual selectedLoaApproverIds : String(2000),
        paymentCategory : redirected to PaymentCategories,
        businessEntity  : redirected to FtkEntities,
        priorityConfig  : redirected to Priorities,
        currency        : redirected to Currencies,
        category        : redirected to Categories,
        paymentSubCategory : redirected to PaymentSubCategories,
        paymentMethod   : redirected to PaymentMethod,
        requestingDivision : redirected to RequestDivision,
        typeOfPayment   : redirected to TypeOfPayment,   
        guaranteeType : redirected to GuaranteeTypes,
        tasks       : redirected to ProcessTasks,
        invoices : redirected to Invoices,
        travelExpenses : redirected to TravelExpenses,
        directForeignTravelEntries : redirected to DirectForeignTravelEntries,
        glBreakups: redirected to GLBreakups,
        settlementEntries : redirected to SettlementEntries,
        merchantEntityValues : redirected to MerchantEntityValues,
        attachments : redirected to ProcessAttachments,
        emailMessages : redirected to ProcessEmailMessages,
        treasuryEntity : redirected to FtkEntities,
        treasuryCurrency : redirected to Currencies,
        whtEntity : redirected to FtkEntities,
        whtCurrency : redirected to Currencies,
        telcoOperator : redirected to TelcoOperators,
        ccCustodian : redirected to CcCustodians,
        otherPaymentType : redirected to OtherPaymentTypes,
        utilityPaymentType : redirected to UtilityPaymentTypes
    };
    @readonly
    entity MyReservedRequests as projection on ProcessRequests;
    // Queue-only projection. Unlike ProcessRequests, this endpoint never exposes
    // another team's unreserved work to an interactive user.
    @readonly
    entity TeamUnreservedRequests as projection on fldb.ProcessRequests {
        *,
        paymentCategory : redirected to PaymentCategories,
        businessEntity  : redirected to FtkEntities,
        priorityConfig  : redirected to Priorities,
        currency        : redirected to Currencies,
        category        : redirected to Categories,
        paymentSubCategory : redirected to PaymentSubCategories,
        paymentMethod   : redirected to PaymentMethod,
        requestingDivision : redirected to RequestDivision,
        typeOfPayment   : redirected to TypeOfPayment,
        guaranteeType   : redirected to GuaranteeTypes,
        tasks           : redirected to ProcessTasks,
        attachments     : redirected to ProcessAttachments,
        processType     : redirected to ProcessTypes,
        subProcessType  : redirected to ProcessSubTypes
    };
    @cds.redirection.target
    entity ProcessTasks as projection on fldb.ProcessTasks {
        *,
        request : redirected to ProcessRequests,
        teamMembers : redirected to ProcessTaskTeamMembers,
        treasuryEntries : redirected to TreasuryEntries,
        whtEntries : redirected to WhtEntries
    };
    // Queue projections are read-only. All writes use ProcessTasks/workflow
    // actions so ownership and LoA transition validations cannot be bypassed.
    @readonly
    entity MyAssignedTasks as projection on fldb.ProcessTasks {
        *,
        request : redirected to ProcessRequests,
        treasuryEntries : redirected to TreasuryEntries,
        whtEntries : redirected to WhtEntries
    };
    @readonly
    entity MyPendingApprovalTasks as projection on fldb.ProcessTasks {
        *,
        request : redirected to ProcessRequests,
        treasuryEntries : redirected to TreasuryEntries,
        whtEntries : redirected to WhtEntries
    };
    @readonly
    entity MyTeamTasks as projection on fldb.ProcessTasks {
        *,
        virtual canAssignToMe : Boolean,
        request : redirected to ProcessRequests,
        teamMembers : redirected to ProcessTaskTeamMembers,
        treasuryEntries : redirected to TreasuryEntries,
        whtEntries : redirected to WhtEntries
    };
    @readonly
    entity RequestDetailTasks as projection on fldb.ProcessTasks {
        *,
        virtual canAssignToMe : Boolean,
        request : redirected to ProcessRequests,
        teamMembers : redirected to ProcessTaskTeamMembers,
        treasuryEntries : redirected to TreasuryEntries,
        whtEntries : redirected to WhtEntries
    };
    entity ProcessTaskTeamMembers as projection on fldb.ProcessTaskTeamMembers {
        *,
        task : redirected to ProcessTasks
    };
    entity ProcessInvolvedParties as projection on fldb.ProcessInvolvedParties;
    entity ProcessComments as projection on fldb.ProcessComments;
    entity ProcessAttachments as projection on fldb.ProcessAttachments {
        *,
        request : redirected to ProcessRequests
    };
    entity ProcessEmailMessages as projection on fldb.ProcessEmailMessages {
        *,
        request     : redirected to ProcessRequests,
        attachments : redirected to ProcessEmailAttachments
    };
    entity ProcessEmailAttachments as projection on fldb.ProcessEmailAttachments {
        *,
        emailMessage : redirected to ProcessEmailMessages,
        attachment   : redirected to ProcessAttachments
    };
    entity ProcessHistory as projection on fldb.ProcessHistory;
    entity ProcessStepConfig as projection on fldb.ProcessStepConfig {
        *
    };
    entity WorkingCalendars as projection on fldb.WorkingCalendars {
        *,
        days : redirected to WorkingCalendarDays,
        holidays : redirected to WorkingCalendarHolidays
    };
    entity WorkingCalendarDays as projection on fldb.WorkingCalendarDays {
        *,
        calendar : redirected to WorkingCalendars
    };
    entity WorkingCalendarHolidays as projection on fldb.WorkingCalendarHolidays {
        *,
        calendar : redirected to WorkingCalendars
    };
    entity RequestFilterQueries as projection on fldb.RequestFilterQueries;

    action createUserWithTeams(
        userId: UUID,
        azureObjectId: String(100),
        userPrincipalName: String(255),
        displayName: String(150),
        email: String(255),
        department: String(100),
        roleCode: String(40),
        userType: String(20),
        managerId: UUID,
        teamIds: many UUID,
        isActive: Boolean
    ) returns Users;
    @requires: 'RequestProvisioning'
    action createRequestWithAttachments(
        input       : LargeString,
        attachments : LargeString
    ) returns ProcessRequests;
    action approveTask(taskId: UUID, remarks: String) returns Boolean;
    action analyzeGuidedTaskCompletion(taskId: UUID) returns {
        requiresDecision   : Boolean;
        nextStepNo         : Integer;
        nextStepName       : String(100);
        incompleteStepNo   : Integer;
        incompleteStepName : String(100);
    };
    action completeGuidedTask(taskId: UUID, remarks: String, progressionMode: String(30)) returns Boolean;
    action analyzeGuidedStepCompletion(requestId: UUID, stepNo: Integer) returns {
        requiresDecision   : Boolean;
        nextStepNo         : Integer;
        nextStepName       : String(100);
        incompleteStepNo   : Integer;
        incompleteStepName : String(100);
    };
    action getRequestCreationLoaContext(subProcessTypeCode: String(100)) returns RequestCreationLoaContext;
    action previewRequestCreationLoa(subProcessTypeCode: String(100), amount: Decimal(18, 2), requestingDivisionCode : String) returns GuidedLoaPreview;
    action previewGuidedLoa(requestId: UUID, stepNo: Integer, progressionMode: String(30)) returns GuidedLoaPreview;
    action completeGuidedStep(requestId: UUID, stepNo: Integer, remarks: String, progressionMode: String(30)) returns Boolean;
    action getGuidedProcessTasks(requestId: UUID) returns many GuidedProcessTask;
    action rejectTask(taskId: UUID, remarks: String) returns Boolean;
    action approveLoaRequest(taskId: UUID, remarks: String) returns Boolean;
    action rejectLoaRequest(taskId: UUID, remarks: String) returns Boolean;
    action sendBack(taskId: UUID, remarks: String, targetStepNo: Integer, processorUserId: UUID) returns Boolean;
    action sendRequestEmail(
        requestId: UUID,
        toRecipients: LargeString,
        ccRecipients: LargeString,
        subject: String(255),
        body: LargeString,
        attachmentIds: LargeString
    ) returns {
        emailId         : UUID;
        status          : String(30);
        attachmentCount : Integer;
    };
    @requires: 'SlaScheduler'
    action runSlaBreachScan() returns {
        overdueRequests : Integer;
        overdueTasks    : Integer;
        notificationsSent : Integer;
        notificationsFailed : Integer;
        notificationsSkipped : Integer;
    };
    @requires: 'Admin'
    action recalculateOpenSlaDeadlines(calendarId: UUID) returns Integer;
    @requires: 'Admin'
    function getFlowmateCAConnectionStatus() returns {
        reachable     : Boolean;
        application   : String(40);
        endpoint      : String(255);
        sampleRecords : Integer;
        checkedAt     : DateTime;
        message       : String(500);
    };
    @requires: 'RequestProvisioning'
    action getAribaBusinessPartners() returns many AribaBusinessPartnerPreview;
    action reserveRequest(requestId: UUID) returns Boolean;
    @requires: 'Admin'
    action assignRequestToUser(requestId: UUID, userId: UUID) returns Boolean;
    // Manual request Change Status disabled.
    // action updateRequestStatus(requestId: UUID, statusCode: String(20)) returns Boolean;
    action updateTaskStatus(taskId: UUID, statusCode: String(20)) returns Boolean;
    action assignRequestProcessor(requestId: UUID, processorUserId: UUID) returns Boolean;
    action assignRequestTeam(requestId: UUID, teamId: UUID) returns Boolean;
    action changeRequestTeamAndRelease(requestId: UUID, teamId: UUID) returns Boolean;
    action assignTaskProcessor(taskId: UUID, processorUserId: UUID) returns Boolean;
    action assignTaskTeam(taskId: UUID, teamId: UUID) returns Boolean;
    action assignTeamTaskToMe(taskId: UUID) returns Boolean;
    action notifyTaskProcessor(taskId: UUID) returns {
        recipientCount : Integer;
    };
    action notifyTaskTeam(taskId: UUID) returns {
        recipientCount : Integer;
    };
    action getCurrentUserDetails() returns {
        ID                : UUID;
        displayName       : String(150);
        email             : String(255);
        userPrincipalName : String(255);
        department        : String(100);
        userType          : String(20);
    };
    action resolveNotificationRecipient(userId: String(100)) returns {
        originalRecipient : String(100);
        recipient         : String(100);
        delegated         : Boolean;
        delegationId      : UUID;
    };
    action resolveTaskNotificationRecipient(taskId: UUID) returns {
        originalRecipient : String(255);
        recipient         : String(255);
        delegated         : Boolean;
        delegationId      : UUID;
    };
    action resolveTaskTeamNotificationRecipients(taskId: UUID) returns {
        recipients      : LargeString;
        recipientCount  : Integer;
        delegatedCount  : Integer;
    };
    action resolveInvolvedPartyNotificationRecipient(partyId: UUID) returns {
        originalRecipient : String(255);
        recipient         : String(255);
        delegated         : Boolean;
        delegationId      : UUID;
    };
    action resolveInvolvedPartyNotificationRecipients(partyId: UUID) returns {
        recipients : LargeString;
        recipientCount : Integer;
    };
    action getUserAdministrationCapabilities() returns {
        canMaintainUsers : Boolean;
    };
    function getRequestReservationCounts() returns {
        unreservedRequests : Integer;
        reservedRequests   : Integer;
    };
    function getPendingApprovalCount() returns Integer;
    function getMyTaskCount() returns Integer;
    function getMyTeamTaskCount() returns Integer;
    action getReportDashboard(filter: ReportFilter) returns ReportDashboard;
    action getReportDrilldown(filter: ReportFilter, dashboardKey: String(30), metricKey: String(30), page: Integer, pageSize: Integer) returns ReportDrilldownResult;
    action exportReportDashboardPdf(filter: ReportFilter, dashboardKey: String(30), charts: many ReportChartSnapshot) returns {
        fileName : String(150);
        mimeType : String(100);
        content  : LargeString;
    };
    function getApplicationCapabilities() returns {
        isAdmin             : Boolean;
        canMaintainUsers    : Boolean;
        canDelegateOnBehalf : Boolean;
    };

    entity Flows as projection on fldb.Flows;
    entity RequestType as projection on fldb.RequestType;
    entity projectCode as projection on fldb.projectCode;
    entity materialCode as projection on fldb.materialCode;
    entity serviceCode as projection on fldb.serviceCode;
    entity equipmentCode as projection on fldb.equipmentCode;
    entity serviceEntrySheet as projection on fldb.serviceEntrySheet;
    entity materialReservation as projection on fldb.materialReservation;
    entity civilRR as projection on fldb.civilRR;
    entity powerRR as projection on fldb.powerRR;
    entity outlineContract as projection on fldb.outlineContract;
    entity centralizedPO as projection on fldb.centralizedPO;
    entity inhousePOProcess as projection on fldb.inhousePOProcess;
    entity DNSProcess as projection on fldb.DNSProcess;
    entity RequestDropDown as projection on fldb.RequestDropDown;

}
