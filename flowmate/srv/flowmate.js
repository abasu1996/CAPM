const cds = require("@sap/cds");
const { executeHttpRequest } = require("@sap-cloud-sdk/http-client");
const PDFDocument = require("pdfkit");
const SVGtoPDF = require("svg-to-pdfkit");


const PROCESS_STATUS = {
  DRAFT: "DRAFT",
  PENDING_APPROVAL: "PENDING_APPROVAL",
  IN_PROGRESS: "IN_PROGRESS",
  SENT_BACK: "SENT_BACK",
  REJECTED: "REJECTED",
  COMPLETED: "COMPLETED"
};
const IV_ARCHIVAL_EDITOR_TEAM_CODES = ["I2P", "PR"];
const REVISED_DUE_DATE_EDITOR_TEAM_CODE = "I2P";

const REQUEST_ORIGIN = Object.freeze({
  INTERNAL_USER: "INTERNAL_USER",
  VENDOR: "VENDOR",
  EXTERNAL_API: "EXTERNAL_API"
});

const LOCKED_REQUEST_STATUSES = new Set([
  PROCESS_STATUS.COMPLETED,
  PROCESS_STATUS.REJECTED
]);

const TASK_STATUS = {
  OPEN: "OPEN",
  APPROVED: "APPROVED",
  REJECTED: "REJECTED",
  SENT_BACK: "SENT_BACK",
  CANCELLED: "CANCELLED"
};
const ADV_SETTLEMENT_SUBTYPES = new Set([
  "PO_BEFORE_INVOICE_ADV_STLMT",
  "PO_BEFORE_INVOICE_ADV_STLMT_100%",
  "PO_AFTER_INVOICE_ADV_STLMT",
  "PO_AFTER_INVOICE_ADV_STLMT_100%"
]);
const ADVANCE_PAYMENT_SUBTYPES = new Set([
  "PO_BEFORE_INVOICE_ADVANCE",
  "PO_AFTER_INVOICE_ADVANCE"
]);
// const FTK_FACTORING_SUBTYPES = new Set([
//   "FTK_FACTORING_PO_VALIDATION",
//   "FTK_FACTORING_BASED_ON_UAC",
//   "FTK_FACTORING_PENDING_UAC"
// ]);
//for each sub-process type, define the required and optional fields that must be present in the request payload. This will be used to validate the form before submission.

 const FTK_FACTORING_PO_VALIDATION = {
        required: ["paymentCategory_code", "businessEntity_code", "vendor_ID", "vendorCode", "vendorName"],
        optional: ["remarks"]
    };
const PO_NON_ADV_FIELDS = {
  required: [
    "paymentCategory_code",
    "businessEntity_code",
    "currency_code",
    "vendor_ID",
    "vendorCode",
    "vendorName",
    "paymentSubCategory_code",
    "userDivisionRepresentativeName",
    "poNumber",
    "invoices"
  ],
  optional: ["remarks", "whtCertificateReference"]
};
const PO_ADVANCE_FIELDS = {
  required: [
    "paymentCategory_code",
    "businessEntity_code",
    "currency_code",
    "vendor_ID",
    "vendorCode",
    "vendorName",
    "paymentSubCategory_code",
    "userDivisionRepresentativeName",
    "poNumber",
    "invoices"
  ],
  optional: ["remarks"]
};
const PO_ADV_SETTLEMENT_FIELDS = {
  required: [
    "paymentCategory_code",
    "businessEntity_code",
    "currency_code",
    "vendor_ID",
    "vendorCode",
    "vendorName",
    "paymentSubCategory_code",
    "userDivisionRepresentativeName",
    "poNumber",
    "remainingBalanceAfterAdvanceSettlement",
    "invoices"
  ],
  optional: ["remarks"]
};
const PO_ADV_SETTLEMENT_100_FIELDS = {
  required: PO_ADV_SETTLEMENT_FIELDS.required
    .filter((sField) => sField !== "remainingBalanceAfterAdvanceSettlement"),
  optional: ["remarks"]
};
const NON_PO_OFN_FIELDS = {
required: [
    "paymentCategory_code",
    "businessEntity_code",
    "currency_code",
    "vendor_ID",
    "vendorCode",
    "vendorName",
    "invoiceDate",
    "invoiceNumber",
    "costCentre",
    "profitCentre",
    "paymentMethod_code",
    "totalValue",
    "ofnReference",
    "wbsElement"
],
optional: [
    "siteName",
    "siteId",
    "totalRentValue",
    "totalSupervisionValue",
    "securityDepositValue",
    "remarks"
]
};
const NON_PO_IDEAMART_APPMAKER_FIELDS = {
  required: [
    "paymentCategory_code",
    "businessEntity_code",
    "currency_code",
    "customer_ID",
    "customerCode",
    "customerName",
    "totalPaymentValueForMonth",
    "userDivisionRepresentativeName",
    "whtNicHighestTransactionValue",
    "lessThan100kNicBlankHighestTransactionValue",
    "retentionRepaymentValue"
  ],
  optional: [
    "invoiceDebitNoteDate",
    "invoiceDebitNoteNumber",
    "brcHighestTransactionValue",
    "remarks"
  ]
};
const NON_PO_SITE_SHARING_FIELDS = {
  required: [
    "paymentCategory_code",
    "businessEntity_code",
    "currency_code",
    "vendorCode",
    "vendorName"
  ],
  optional: [
    "telcoOperator_code",
    "remarks"
  ]
};
const DIRECT_NON_PO_REIMBURSEMENT_FIELDS = {
    required: [
        "paymentCategory_code",
        "businessEntity_code",
        "currency_code",
        "employeeVendorCode",
        "employeeVendorName",
        "invoiceDate",
        "invoiceNumber",
        "totalValue"
    ],
    optional: [
        "authorityVendorCode",
        "authorityVendorName",
        "wbsElement",
        "ofnReference",
        "siteId",
        "siteName",
        "costCentre",
        "remarks"
    ]
};
const DIRECT_NON_PO_REIMB_LIAB_FIELDS = {
    required: DIRECT_NON_PO_REIMBURSEMENT_FIELDS.required
        .filter((sField) => sField !== "costCentre"),
    optional: DIRECT_NON_PO_REIMBURSEMENT_FIELDS.optional
};
  const DIRECT_OTHER_PAYMENTS_REIMB_FIELDS = {
    required: DIRECT_NON_PO_REIMBURSEMENT_FIELDS.required
      .filter((sField) => !["employeeVendorCode", "employeeVendorName", "costCentre"].includes(sField))
      .concat("otherPaymentType_code"),
    optional: [
      ...DIRECT_NON_PO_REIMBURSEMENT_FIELDS.optional,
      "employeeVendorCode",
      "employeeVendorName"
    ]
  };
  const DIRECT_WATER_TOUCH_FUEL_OTHER_FIELDS = {
    required: DIRECT_NON_PO_REIMBURSEMENT_FIELDS.required
      .filter((sField) => !["employeeVendorCode", "employeeVendorName", "costCentre"].includes(sField))
      .concat("utilityPaymentType_code"),
    optional: [
      ...DIRECT_NON_PO_REIMBURSEMENT_FIELDS.optional,
      "employeeVendorCode",
      "employeeVendorName"
    ]
  };
const NON_PO_TAX_LIABILITY_FIELDS = {
  required: [
    "paymentCategory_code",
    "businessEntity_code",
    "currency_code",
    "requestingDivision_code",
    "vendor_ID",
    "vendorCode",
    "vendorName",
    "taxType",
    "reference",
    "totalTaxPayable",
    "tin",
    "taxDueDate",
    "glBreakups"
  ],
  optional: ["remarks", "din"]
};
const NON_PO_INTERCONNECT_ROAM_PAY_FIELDS = {
required: [
    "paymentCategory_code",
    "businessEntity_code",
    "currency_code",
    "customer_ID",
    "customerCode",
    "customerName",
    "ivDocNumber"
],
optional: ["remarks", "whtCertificateReference"]
};
const NON_PO_IMPORT_DGC_FIELDS = {
  required: [
    "paymentCategory_code",
    "businessEntity_code",
    "currency_code",
    "vendor_ID",
    "vendorCode",
    "vendorName",
    "cusdecDate",
    "cusdecNumber",
    "poNumber",
    "totalDeclarationValueInCusdec"
  ],
  optional: ["remarks"]
};
const PO_IMPORT_DGC_FIELDS = {
  required: [
    "paymentCategory_code",
    "businessEntity_code",
    "currency_code",
    "vendor_ID",
    "vendorCode",
    "vendorName",
    "cusdecDate",
    "cusdecNumber",
    "poNumber",
    "totalDeclarationValueInCusdec"
  ],
  optional: ["remarks"]
};
const PO_IMPORT_DGC_DIRECT_FIELDS = {
  required: PO_IMPORT_DGC_FIELDS.required
    .filter((sField) => sField !== "poNumber")
    .concat("costCentre"),
  optional: ["remarks"]
};
const DIN_MANDATORY_ENTITIES = ["DAP", "DBN", "DTV", "H_ONE"];
const SUBTYPE_FIELDS = {
  FTK_FACTORING_PO_VALIDATION_HW : FTK_FACTORING_PO_VALIDATION,
  FTK_FACTORING_PO_VALID_HW_SW : FTK_FACTORING_PO_VALIDATION,
  FTK_FACTORING_BASED_ON_UAC: {
    required: ["paymentCategory_code", "businessEntity_code", "vendor_ID", "currency_code", "category_code", "vendorCode",
      "vendorName"],
    optional: ["remarks"]
  },
  // FTK_FACTORING_PENDING_UAC: {
  //   required: [],
  //   optional: ["paymentCategory_code", "businessEntity_code", "vendor_ID", "remarks"]
  // },
  FTK_NON_FACTORING_BASED_UAC: {
    required: ["paymentCategory_code", "businessEntity_code", "currency_code", "category_code", "vendor_ID", "vendorCode",
      "vendorName"],
    optional: ["remarks"]
  },
  FTK_SERVICE_PAYMENT: {
    required: ["paymentCategory_code", "businessEntity_code", "currency_code", "vendor_ID", "vendorCode",
      "vendorName"],
    optional: ["remarks"]
  },
  FTK_DUTY_REIMBURSEMENT: {
    required: [
      "paymentCategory_code", "businessEntity_code", "currency_code", "amountPayable", "vendor_ID", "vendorCode",
      "vendorName", "invoiceDebitNoteDate", "invoiceDebitNoteNumber", "totalDebitNoteValue", "userDivisionRepresentativeName", "poNumber"
    ],
    optional: ["remarks"]
  },
  PO_BEFORE_INVOICE_NON_ADV: PO_NON_ADV_FIELDS,
  PO_BEFORE_INVOICE_NON_ADV_LIAB: PO_NON_ADV_FIELDS,
  PO_AFTER_INVOICE_NON_ADV: PO_NON_ADV_FIELDS,
  PO_AFTER_INVOICE_NON_ADV_LIAB: PO_NON_ADV_FIELDS,
  PO_BEFORE_INVOICE_ADVANCE: PO_ADVANCE_FIELDS,
  PO_AFTER_INVOICE_ADVANCE: PO_ADVANCE_FIELDS,
  PO_BEFORE_INVOICE_ADV_STLMT: PO_ADV_SETTLEMENT_FIELDS,
  "PO_BEFORE_INVOICE_ADV_STLMT_100%": PO_ADV_SETTLEMENT_100_FIELDS,
  PO_AFTER_INVOICE_ADV_STLMT: PO_ADV_SETTLEMENT_FIELDS,
  "PO_AFTER_INVOICE_ADV_STLMT_100%": PO_ADV_SETTLEMENT_100_FIELDS,
  NON_PO_DIRECT_OFN_AUTHORITY: NON_PO_OFN_FIELDS,
  NON_PO_ADV_SETTLE_OFN_OTHER: NON_PO_OFN_FIELDS,
  NON_PO_DIRECT_FOREIGN_TRAVEL: {
    required: [
      "paymentCategory_code",
      "businessEntity_code",
      "directForeignTravelEntries"
    ],
    optional: ["remarks"]
  },
  NON_PO_FUEL_STAFF: {
    required: ["paymentCategory_code", "businessEntity_code", "currency_code", "fuelInclVat", "highestValueInFile"],
    optional: ["taxi", "remarks"]
  },
  NON_PO_FUEL_GENERATOR: {
    required: ["paymentCategory_code", "businessEntity_code", "currency_code", "fuelInclVat", "highestValueInFile"],
    optional: ["remarks"]
  },
  NON_PO_IDEAMART: NON_PO_IDEAMART_APPMAKER_FIELDS,
  NON_PO_APPMAKER: NON_PO_IDEAMART_APPMAKER_FIELDS,
  NON_PO_CUSTOMER_REFUNDS: {
    required: ["paymentCategory_code", "businessEntity_code", "currency_code", "highestRefundValueOfFile"],
    optional: ["remarks"]
  },
  NON_PO_STELACOM_CONSIGNMENT: {
    required: [
      "paymentCategory_code", "businessEntity_code", "currency_code", "vendor_ID", "vendorCode", "vendorName", "totalInvoiceValue", "invoiceNumber",
      "invoiceDate", "liabilityBookingDocumentNumber"
    ],
    optional: ["remarks"]
  },
  NON_PO_SITE_SHARE_LIABILITY: {
    required: [
      "paymentCategory_code", "businessEntity_code", "category_code", "currency_code", "vendor_ID", "vendorCode",
      "vendorName", "invoiceDate", "invoiceNumber", "totalInvoiceValue", "invoiceDescription"
    ],
    optional: ["telcoOperator_code","remarks"]
  },
  NON_PO_SITE_SHARING_SETOFF: NON_PO_SITE_SHARING_FIELDS,
  "NON_PO_SITE_SHARING_SETOFF&PAY": NON_PO_SITE_SHARING_FIELDS,
  NON_PO_SITE_RENT_TAX_INVOICE: {
    required: [
      "paymentCategory_code", "businessEntity_code", "currency_code",
      "vendor_ID", "vendorCode", "vendorName",
      "totalInvoiceValue", "invoiceNumber", "invoiceDate"
    ],
    optional: ["remarks"]
  },
  NON_PO_SITE_RENT_MONTHLY_FILE: {
    required: [
      "paymentCategory_code", "businessEntity_code", "currency_code", "highestMonthlyRentalValueInFile",
      "totalFileValue", "invoiceDescription"
    ],
    optional: ["remarks"]
  },
  NON_PO_SITE_RENT_STAMP_ADHOC: {
    required: [
      "paymentCategory_code", "businessEntity_code",
      "vendor_ID", "vendorCode", "vendorName",
      "currency_code", "totalPayableValue", "paymentDescription","costCentre"
    ],
    optional: [
      "glAccount","profitCentre","invoiceDate", "invoiceNumber", "siteId", "siteName", "remarks"
    ]
  },
  DIRECT_NON_PO_REIMB_LIAB: DIRECT_NON_PO_REIMB_LIAB_FIELDS,
  DIRECT_NON_PO_REIMB_PAYMENT: DIRECT_NON_PO_REIMBURSEMENT_FIELDS,
  DIRECT_OTHER_PAYMENTS_REIMB: DIRECT_OTHER_PAYMENTS_REIMB_FIELDS,
  DIRECT_WATER_TOUCH_FUEL_OTHER: DIRECT_WATER_TOUCH_FUEL_OTHER_FIELDS,
  DIRECT_FOREIGN_TRAVEL_REIMB: {
    required: [
      "paymentCategory_code", "businessEntity_code", "currency_code",
      "employeeVendorCode", "employeeVendorName",
      "balanceToBeReturned", "totalAmountLKR",
       "nameEmpNo",
        "designation",
        "purposeOfTrip",
        "country",
        "budgetCode",
      "travelExpenses"
    ],
    optional: [
      "transactionDate", "totalAmountForeignCurrency", "remarks"
    ]
  },
  NON_PO_TAX_LIAB_PAY_OTTP: NON_PO_TAX_LIABILITY_FIELDS,
  NON_PO_TAX_LIAB_PAY_PAYORDER: NON_PO_TAX_LIABILITY_FIELDS,
  NON_PO_INTERCONNECT_LIAB: {
    required: [
      "paymentCategory_code",
      "businessEntity_code",
      "currency_code",
      "customer_ID",
      "customerCode",
      "customerName",
      "totalInvoiceValueRelevantCurrency",
      "totalInvoiceValueLKR"
    ],
    optional: ["vatAmount", "glAccount", "costCentre", "invoiceDebitNoteDate", "invoiceDebitNoteNumber", "remarks"]
  },
  NON_PO_INTERCONNECTION_PAY: NON_PO_INTERCONNECT_ROAM_PAY_FIELDS,
  NON_PO_ROAMING_PAY: NON_PO_INTERCONNECT_ROAM_PAY_FIELDS,
  NON_PO_ROAMING_LIABILITY: {
    required: [
      "paymentCategory_code",
      "businessEntity_code",
      "currency_code",
      "customer_ID",
      "customerCode",
      "customerName",
      "totalInvoiceValueRelevantCurrency",
      "totalInvoiceValueLKR"
    ],
    optional: ["glAccount", "costCentre", "remarks"]
  },
  NON_PO_STAR_POINT_PAYMENTS: {
    required: [
      "paymentCategory_code",
      "businessEntity_code",
      "currency_code",
      "highestPayableValueInList",
      "ivDocumentPostingDate"
    ],
    optional: ["remarks"]
  },
  NON_PO_IMPORT_TRC: {
    required: [
      "paymentCategory_code",
      "businessEntity_code",
      "currency_code",
      "vendor_ID",
      "vendorCode",
      "vendorName",
      "trcslProformaInvoiceDate",
      "typeOfPayment_code",
      "trcslProformaInvoiceTotalValue"
    ],
    optional: ["poNumber", "budgetCode", "remarks"]
  },
  NON_PO_IMPORT_ICL: {
    required: [
      "paymentCategory_code",
      "businessEntity_code",
      "currency_code",
      "vendor_ID",
      "vendorCode",
      "vendorName",
      "pivDate",
      "pivApplicationNumber",
      "totalPivValue"
    ],
    optional: ["remarks"]
  },
  NON_PO_IMPORT_DGC_ADV: NON_PO_IMPORT_DGC_FIELDS,
  NON_PO_IMPORT_DGC_DIRECT: NON_PO_IMPORT_DGC_FIELDS,
  PO_IMPORT_TRC: {
    required: [
      "paymentCategory_code", "businessEntity_code", "currency_code", "vendor_ID", "vendorCode", "vendorName",
      "trcslProformaInvoiceDate", "typeOfPayment_code", "trcslProformaInvoiceTotalValue"
    ],
    optional: ["poNumber", "budgetCode", "costCentre", "remarks"]
  },
  PO_IMPORT_ICL: {
    required: [
      "paymentCategory_code", "businessEntity_code", "currency_code", "vendor_ID", "vendorCode", "vendorName",
      "pivDate", "pivApplicationNumber", "totalPivValue"
    ],
    optional: ["poNumber", "costCentre", "remarks"]
  },
  PO_IMPORT_DGC_ADV: PO_IMPORT_DGC_FIELDS,
  PO_IMPORT_DGC_DIRECT: PO_IMPORT_DGC_DIRECT_FIELDS,
  NON_PO_CC_PAYMENT: {
    required: [
      "paymentCategory_code",
      "businessEntity_code",
      "currency_code",
      // "ccCustodianName",
      "ccCustodian_ID",
      "vendor_ID",
      "vendorCode",
      "vendorName",
      "sesReference",
      "transactionAmountDocumentCurrency",
      "transactionAmountLocalCurrency",
      "descriptionOfPayment",
      "justificationForCreditCardUse"
    ],
    optional: ["invoiceDate", "invoiceNumber", "budgetCode", "poNumber", "whtEligibilityConfirmation", "remarks"]
  },
  NON_PO_CC_SETTLEMENT: {
      required: [
          "paymentCategory_code", "businessEntity_code", "currency_code",
          "bankName", "ccCustodian_ID", "ccPeriodFromDate", "ccPeriodToDate",
          "settlementEntries", "totalAmountPayableCcSettlement"
      ],
      optional: ["annualFee", "stampDuty", "latePaymentFee", "interestCharges", "remarks"]
  },
  NON_PO_MERCHANT_SETTLEMENTS: {
    required: [
      "paymentCategory_code",
      "businessEntity_code",
      "currency_code",
      "merchantEntityValues",
      "highestValueInExcel",
      "aggregateTotalValueAcrossAllFiles"

    ],
    optional: ["processingBankAccountDetails"]
  },
  NON_PO_MISC_RECEIPTS: {
    required: [
      "paymentCategory_code",
      "businessEntity_code",
      "currency_code",
      "depositedAmount",
      // "debitGL"
    ],
    optional: ["vendor_ID", "vendorCode", "vendorName", "costCentre", "remarks"]
  },
  PO_ZERO_IV: {
    required: [
      "paymentCategory_code",
      "businessEntity_code",
      "currency_code",
      "zeroIvUserConfirmationAttached"
    ],
    optional: ["remarks"]
  },
  BANK_GUARANTEE: {
    required: [
      "paymentCategory_code", "businessEntity_code", "currency_code",
      "amountPayable", "guaranteeType_code", "beneficiaryName", "beneficiaryAddress",
      "commencingDate", "expiryDate", "claimDate", "expectedDate",
      "purposeOfBankGuarantee", "collectorName", "collectorNic", "collectorContactNumber"
  ],
  optional: ["tenderDate", "bidTenderReference", "specificBgFormatAvailable", "remarks"]
  }
};
const LOA_AMOUNT_SOURCE_FIELD = {
  PO_BEFORE_INVOICE_ADVANCE: "highestInvoiceValue",
  PO_AFTER_INVOICE_ADVANCE: "highestInvoiceValue",
  PO_BEFORE_INVOICE_ADV_STLMT: "highestInvoiceValue",
  "PO_BEFORE_INVOICE_ADV_STLMT_100%": "highestInvoiceValue",
  PO_AFTER_INVOICE_ADV_STLMT: "highestInvoiceValue",
  "PO_AFTER_INVOICE_ADV_STLMT_100%": "highestInvoiceValue",
  NON_PO_DIRECT_OFN_AUTHORITY: "totalValue",
  NON_PO_ADV_SETTLE_OFN_OTHER: "totalValue",
  NON_PO_FUEL_STAFF: "highestValueInFile",
  NON_PO_FUEL_GENERATOR: "highestValueInFile",
  NON_PO_CUSTOMER_REFUNDS: "highestRefundValueOfFile",
  NON_PO_STELACOM_CONSIGNMENT: "totalInvoiceValue",
  NON_PO_SITE_SHARE_LIABILITY: "totalInvoiceValue",
  NON_PO_SITE_RENT_MONTHLY_FILE: "highestMonthlyRentalValueInFile",
  NON_PO_SITE_RENT_STAMP_ADHOC: "totalPayableValue",
  DIRECT_NON_PO_REIMB_LIAB: "totalValue",
  DIRECT_NON_PO_REIMB_PAYMENT: "totalValue",
  DIRECT_OTHER_PAYMENTS_REIMB: "totalValue",
  DIRECT_WATER_TOUCH_FUEL_OTHER: "totalValue",
  DIRECT_FOREIGN_TRAVEL_REIMB: "totalAmountLKR",
  NON_PO_TAX_LIAB_PAY_OTTP: "totalTaxPayable",
  NON_PO_TAX_LIAB_PAY_PAYORDER: "totalTaxPayable",
  NON_PO_INTERCONNECT_LIAB: "totalInvoiceValueLKR",
  NON_PO_ROAMING_LIABILITY: "totalInvoiceValueLKR",
  NON_PO_STAR_POINT_PAYMENTS: "highestPayableValueInList",
  NON_PO_CC_PAYMENT: "transactionAmountLocalCurrency",
  NON_PO_MERCHANT_SETTLEMENTS: "highestValueInExcel",
  BANK_GUARANTEE: "amountPayable",
  NON_PO_IDEAMART: [
      "brcHighestTransactionValue",
      "whtNicHighestTransactionValue",
      "lessThan100kNicBlankHighestTransactionValue",
      "retentionRepaymentValue"
  ],

  NON_PO_APPMAKER: [
      "brcHighestTransactionValue",
      "whtNicHighestTransactionValue",
      "lessThan100kNicBlankHighestTransactionValue",
      "retentionRepaymentValue"
  ],

  NON_PO_IMPORT_TRC: "trcslProformaInvoiceTotalValue",
  NON_PO_IMPORT_ICL: "totalPivValue",
  NON_PO_IMPORT_DGC_ADV: "totalDeclarationValueInCusdec",
  NON_PO_IMPORT_DGC_DIRECT: "totalDeclarationValueInCusdec",
  PO_IMPORT_TRC: "trcslProformaInvoiceTotalValue",
  PO_IMPORT_ICL: "totalPivValue",
  PO_IMPORT_DGC_ADV: "totalDeclarationValueInCusdec",
  PO_IMPORT_DGC_DIRECT: "totalDeclarationValueInCusdec"
};
const DEFAULT_CONFIG_CACHE_TTL_MS = 60 * 1000;
const BPA_USER_DESTINATION = "bpa_workflow";
const BPA_TECHNICAL_DESTINATION = "bpa_workflow_technical";
const BPA_WORKFLOW_PATH = "/workflow/rest/v1/workflow-instances";
const BPA_EMAIL_DEFINITION_ID = "ap11.arize-qas-9339ozek.emailprocess.emailProcess";
const BPA_TASK_ASSIGNMENT_DEFINITION_ID = "ap11.arize-qas-9339ozek.taskassignmentnotificationprocess.taskAssignmentNotificationProcess";
const BPA_REQUEST_STATUS_DEFINITION_ID = "ap11.arize-qas-9339ozek.requeststatusnotificationprocessi2p.requestStatusNotificationProcess";
const BPA_SLA_BREACH_DEFINITION_ID = "ap11.arize-qas-9339ozek.slabreachnotificationprocess.sLABreachNotificationProcess";
const BPA_APPROVAL_DEFINITION_ID = "ap11.arize-qas-9339ozek.approvalnotificationprocess.approvalNotificationProcess";
const REQUEST_FINAL_STATUS_LABELS = {
  [PROCESS_STATUS.COMPLETED]: "Completed",
  [PROCESS_STATUS.REJECTED]: "Rejected"
};

const TASK_NOTIFICATION_TYPE = Object.freeze({
  ASSIGNED: "ASSIGNED",
  REMINDER: "REMINDER",
  SENT_BACK: "SENT_BACK"
});
const TASK_NOTIFICATION_SUBJECT_PREFIX = {
  ASSIGNED: "Task Assigned: ",
  REMINDER: "Reminder - Task Pending: ",
  SENT_BACK: "Task Sent Back: "
};
module.exports = class FlowmateService extends cds.ApplicationService {
  async init() {
    this._registerAdminFeatureAuthorization();
    this._registerI2pReporting();
    this._configCache = new Map();
    this._configCacheTtlMs = this._getConfigCacheTtlMs();
    this.master = await cds.connect.to("CommonMasterDataService");
    this.masterEntities = this.master.entities;
    this.flowmateCA = await cds.connect.to("FlowmateCAService");

    const {
      ProcessRequests,
      TeamUnreservedRequests,
      ProcessTasks,
      MyAssignedTasks,
      MyPendingApprovalTasks,
      MyTeamTasks,
      RequestDetailTasks,
      ProcessTaskTeamMembers,
      ProcessInvolvedParties,
      ProcessComments,
      ProcessAttachments,
      ProcessEmailMessages,
      ProcessEmailAttachments,
      ProcessHistory,
      ProcessStepConfig,
      WorkingCalendars,
      WorkingCalendarDays,
      WorkingCalendarHolidays,
      ProcessTypes,
      ProcessSubTypes,
      PaymentCategories,
      FtkEntities,
      Priorities,
      Currencies,
      Categories,
      PaymentSubCategories,
      PaymentMethod,
      TypeOfPayment,
      RequestDivision,
      Departments,
      GuaranteeTypes,
      TelcoOperators,
      OtherPaymentTypes,
      UtilityPaymentTypes,
      CcCustodians,
      CostCentres,
      Operator,
      LoaApproval,
      ProcessStatus,
      TaskStatus,
      Teams: ServiceTeams,
      Roles: ServiceRoles,
      Vendors: ServiceVendors,
      Customers: ServiceCustomers,
      TeamMembers: ServiceTeamMembers,
      RequestDropDown,
      RequestFilterQueries,
      Users: ServiceUsers,
      Delegations: ServiceDelegations
    } = this.entities;
    const {
      Users,
      Roles,
      Teams,
      Vendors,
      Customers,
      TeamMembers,
      Delegations
    } = this.masterEntities;

    // requestOrigin is security-sensitive audit data. Always replace any
    // client-supplied value with a value derived from the authenticated caller.
    this.before("CREATE", ProcessRequests, async (req) => {
      await this._applyTrustedRequestOrigin(req, Users);
    });

    this.before("UPDATE", ProcessRequests, (req) => {
      if (Object.prototype.hasOwnProperty.call(req.data, "requestOrigin")) {
        return req.reject(400, "Request origin is managed by the server and cannot be changed");
      }
    });

    this.on("READ", [ServiceUsers, ServiceRoles, ServiceTeams, ServiceVendors, ServiceCustomers, ServiceTeamMembers], (req) => {
      return this.master.run(req.query);
    });
    this.on(["CREATE", "UPDATE", "DELETE"], [ServiceUsers, ServiceRoles, ServiceTeams, ServiceVendors, ServiceCustomers, ServiceTeamMembers], (req) => {
      return this.master.run(req.query);
    });

    this.before(["CREATE", "UPDATE", "DELETE"], ServiceRoles, async (req) => {
      if (!this._isAdministrator(req)) {
        return req.reject(403, "Only an administrator can maintain roles");
      }

      if (req.event === "DELETE") {
        const sRoleCode = req.data.code || req.params?.[0]?.code;
        const oLoaRule = sRoleCode && await cds.tx(req).run(
          SELECT.one.from(LoaApproval).columns("ID").where({ roleCode: sRoleCode })
        );

        if (oLoaRule) {
          return req.reject(409, "The role is used by one or more LoA approval rules and cannot be deleted");
        }
      }
    });

    if (this.handle_attachments) {
      await this.handle_attachments();
    }

    this.before("READ", ServiceUsers, (req) => {
      if (!this._isAdministrator(req)) {
        req.query.where({ isActive: true });
      }
    });

    this.before("READ", ProcessRequests, async (req) => {
      if (this._isAdministrator(req)) {
        return;
      }
      if (this._canProvisionRequests(req)) {
        req.query.where({ createdBy: req.user.id });
        return;
      }
      const oReservationUser = await this._currentReservationUser(req, Users);
      const aDelegatorIds = await this._activeDelegatorIds(req, oReservationUser.user.ID);
      const aTeamIds = await this._activeTeamIdsForUser(oReservationUser.user.ID, TeamMembers);
      this._applyVisibleRequestsWhere(req.query, oReservationUser, aDelegatorIds, aTeamIds);
    });

    this.before("READ", TeamUnreservedRequests, async (req) => {
      if (this._isAdministrator(req)) {
        req.query.where({ reservedBy: null }).where({ status_code: { "!=": PROCESS_STATUS.PENDING_APPROVAL } });
        return;
      }
      const oReservationUser = await this._currentReservationUser(req, Users);
      const aTeamIds = await this._activeTeamIdsForUser(oReservationUser.user.ID, TeamMembers);
      if (!aTeamIds.length) {
        req.query.where(this._alwaysFalsePredicate());
        return;
      }
      req.query
        .where({ reservedBy: null })
        .where({ status_code: { "!=": PROCESS_STATUS.PENDING_APPROVAL } })
        .where({ processorTeam_ID: { in: aTeamIds } });
    });

    this.before("READ", this.entities.MyReservedRequests, async (req) => {
      const user = await this._currentReservationUser(req, Users);
      req.query.where(this._reservedRecordPredicate(user));
    });

    this.after("READ", TeamUnreservedRequests, (data) => {
      const aRequests = Array.isArray(data) ? data : [data];
      aRequests.filter(Boolean).forEach((request) => {
        if (!request.processorUser_ID && !request.reservedByUser_ID) {
          request.processor = null;
          request.processorEmail = null;
        }
      });
    });

    this.after("READ", ProcessRequests, async (data, req) => {
      const aRequests = Array.isArray(data) ? data : [data];
      aRequests.filter(Boolean).forEach((request) => {
        // Older team assignments stored the team name in the individual
        // processor snapshot. A team is not a processor until a user reserves
        // the request or an administrator assigns it to a user.
        if (
          request.processorTeam_ID
          && !request.processorUser_ID
          && !request.reservedByUser_ID
          && !request.reservedBy
        ) {
          request.processor = null;
          request.processorEmail = null;
        }
      });

      if (this._isAdministrator(req) || this._canProvisionRequests(req)) {
        return;
      }
      const oReservationUser = await this._currentReservationUser(req, Users);
      const aDelegatorIds = await this._activeDelegatorIds(req, oReservationUser.user.ID);
      this._filterExpandedTasksByAssignment(data, oReservationUser, aDelegatorIds);
    });

    this.before("READ", ProcessTasks, async (req) => {
      if (this._isAdministrator(req)) {
        return;
      }
      await this._filterByVisibleRequests(req, Users, "request_ID");
      await this._filterByAssignedTasks(req, Users);
    });

    this.before("READ", MyAssignedTasks, async (req) => {
      await this._filterByAssignedTasks(req, Users, true);
    });

    this.before("READ", MyPendingApprovalTasks, async (req) => {
      await this._filterByAssignedTasks(req, Users, true);
      await this._filterTasksByRequestTeams(req, Users, TeamMembers);
      req.query.where({ isLoaApproval: true });
    });

    this.before("READ", MyTeamTasks, async (req) => {
      await this._filterByTeamTasks(req, Users, TeamMembers, true);
    });

    this.before("READ", RequestDetailTasks, async (req) => {
      await this._filterByVisibleRequests(req, Users, "request_ID");
    });

    const fnClearUnassignedTeamTaskProcessor = (data) => {
      this._clearUnassignedTeamTaskProcessor(data);
    };
    this.after("READ", ProcessTasks, fnClearUnassignedTeamTaskProcessor);
    this.after("READ", MyTeamTasks, fnClearUnassignedTeamTaskProcessor);
    this.after("READ", RequestDetailTasks, fnClearUnassignedTeamTaskProcessor);
    this.after("READ", MyTeamTasks, (data) => {
      this._setTeamTaskAssignmentEligibility(data, { membershipPrevalidated: true });
    });
    this.after("READ", RequestDetailTasks, async (data, req) => {
      try {
        const oReservationUser = await this._currentReservationUser(req, Users);
        const aTeamIds = await this._activeTeamIdsForUser(oReservationUser.user.ID, TeamMembers);
        this._setTeamTaskAssignmentEligibility(data, { teamIds: aTeamIds });
      } catch (oError) {
        const iStatus = Number(oError.status || oError.statusCode || oError.code);
        if (![401, 403].includes(iStatus)) throw oError;
        // Technical clients or unprovisioned identities may still read data
        // allowed by their scopes, but they must never receive this UI action.
        this._setTeamTaskAssignmentEligibility(data, { teamIds: [] });
      }
    });

    this.before("READ", ProcessTaskTeamMembers, async (req) => {
      await this._filterByVisibleTaskMembers(req, Users, ProcessTaskTeamMembers, RequestDetailTasks);
    });

    this.before("READ", ProcessInvolvedParties, async (req) => {
      await this._filterByVisibleRequests(req, Users, "request_ID");
    });

    this.before("READ", ProcessAttachments, async (req) => {
      await this._filterAttachmentReads(req, Users);
    });

    this.before("READ", ProcessEmailMessages, async (req) => {
      await this._filterByVisibleRequests(req, Users, "request_ID");
    });

    this.before("READ", ProcessEmailAttachments, async (req) => {
      await this._filterByVisibleEmails(req, Users, ProcessEmailMessages);
    });

    this.before("READ", ProcessComments, async (req) => {
      await this._filterByVisibleRequests(req, Users, "request_ID");
    });

    this.before("READ", ProcessHistory, async (req) => {
      await this._filterByVisibleRequests(req, Users, "request_ID");
    });

    this.before(["CREATE", "UPDATE", "DELETE"], ServiceUsers, (req) => {
      if (!this._canProvisionUsers(req)) {
        return req.reject(403, "User administration or user provisioning authority is required");
      }
    });

    this.on("createUserWithTeams", async (req) => {
      if (!this._canProvisionUsers(req)) {
        return req.reject(403, "User administration or user provisioning authority is required");
      }
      return this.master.send({
        event: "createUserWithTeams",
        data: req.data
      });
    });

    this.on("createRequestWithAttachments", async (req) => {
      if (!this._canProvisionRequests(req)) {
        return req.reject(403, "Request provisioning authority is required");
      }

      let input;
      let attachments;
      try {
        input = typeof req.data.input === "string"
          ? JSON.parse(req.data.input)
          : (req.data.input || {});
        attachments = typeof req.data.attachments === "string"
          ? JSON.parse(req.data.attachments)
          : (req.data.attachments || []);
      } catch (_error) {
        return req.reject(400, "The Flowmate request or attachment payload contains invalid JSON");
      }

      if (!input || typeof input !== "object" || Array.isArray(input)) {
        return req.reject(400, "The Flowmate request payload must be a JSON object");
      }
      if (!Array.isArray(attachments)) {
        return req.reject(400, "The attachment payload must be an array");
      }

      const cleanInput = { ...input };
      ["ID", "referenceNumber", "createdAt", "createdBy", "modifiedAt", "modifiedBy"].forEach((field) => {
        delete cleanInput[field];
      });
      cleanInput.ID = cds.utils.uuid();
      // This action writes directly to persistence and therefore does not run
      // the ProcessRequests CREATE hook above.
      const originRequest = Object.create(req);
      originRequest.data = cleanInput;
      await this._applyTrustedRequestOrigin(originRequest, Users);

      if (!cleanInput.requesterUser_ID) {
        return req.reject(400, "requesterUser_ID is required for a provisioned Flowmate request");
      }
      if (!cleanInput.processType_code || !cleanInput.subProcessType_code || !String(cleanInput.title || "").trim()) {
        return req.reject(400, "Process type, subprocess type, and title are required");
      }
      if (!cleanInput.processorTeam_ID) {
        return req.reject(400, "Processor Team is required when creating a Flowmate request");
      }
      if (!attachments.length) {
        return req.reject(400, "At least one attachment is required for the Flowmate request");
      }

      const attachmentRows = [];
      for (const attachment of attachments) {
        if (!attachment || !String(attachment.filename || "").trim()) {
          return req.reject(400, "Every Flowmate attachment must have a filename");
        }
        if (!attachment.contentBase64 || typeof attachment.contentBase64 !== "string") {
          return req.reject(400, `Attachment ${attachment.filename} does not contain file content`);
        }
        let content;
        try {
          content = Buffer.from(attachment.contentBase64, "base64");
        } catch (_error) {
          return req.reject(400, `Attachment ${attachment.filename} contains invalid file content`);
        }
        if (!content.length) {
          return req.reject(400, `Attachment ${attachment.filename} is empty`);
        }
        attachmentRows.push({
          ID: cds.utils.uuid(),
          filename: String(attachment.filename).trim(),
          mimeType: String(attachment.mimeType || "application/octet-stream"),
          content
        });
      }

      const tx = cds.tx(req);
      const [processType, processSubtype, priority] = await Promise.all([
        tx.run(SELECT.one.from(ProcessTypes).where({
          code: cleanInput.processType_code,
          isActive: true
        })),
        tx.run(SELECT.one.from(ProcessSubTypes).where({
          code: cleanInput.subProcessType_code,
          processType_code: cleanInput.processType_code,
          isActive: true
        })),
        tx.run(SELECT.one.from(Priorities).where({
          code: cleanInput.priorityConfig_code || "MEDIUM",
          isActive: true
        }))
      ]);

      if (!processType) {
        return req.reject(400, "Selected process type is inactive or was not found");
      }
      if (!processSubtype) {
        return req.reject(400, "Selected process subtype is inactive or does not belong to the process type");
      }
      if (!priority) {
        return req.reject(400, "Selected priority was not found");
      }

      const requester = await this._getUser(req, cleanInput.requesterUser_ID, Users);
      if (!requester) {
        return req.reject(400, "The provisioned requester was not found or is inactive");
      }
      cleanInput.requester = this._userDisplayName(requester);
      cleanInput.requesterEmail = this._recordEmail(requester.email) || null;
      cleanInput.department ||= requester.department;

      const processorTeam = await this._getTeam(req, cleanInput.processorTeam_ID, Teams);
      if (!processorTeam) {
        return req.reject(400, "Selected processor team was not found or is inactive");
      }
      cleanInput.processorTeamName = processorTeam.name || processorTeam.teamCode;

      if (cleanInput.processorUser_ID) {
        const processor = await this._getUser(req, cleanInput.processorUser_ID, Users);
        if (!processor) {
          return req.reject(400, "Selected processor was not found or is inactive");
        }
        this._setProcessorSnapshot(cleanInput, processor);
      }

      cleanInput.priority = priority.name || priority.code;

      // Apply the same server-managed LoA plan used by the normal CREATE
      // handler. Without this, a provisioned request could skip approval
      // positioning even though the same subprocess created in the UI would
      // enter LoA or a later guided step.
      const createRequest = Object.create(req);
      createRequest.data = cleanInput;
      createRequest.event = "CREATE";
      await this._prepareLoaSnapshot(createRequest, null, processSubtype);
      await this._applyLoaApprovalRule(createRequest, processSubtype, LoaApproval);

      cleanInput.status_code ??= PROCESS_STATUS.DRAFT;
      cleanInput.referenceNumber ??= await this._nextReferenceNumber(req, ProcessRequests, "REQ");
      cleanInput.attachments = attachmentRows.map(({ ID, filename, mimeType }) => ({
        ID,
        filename,
        mimeType
      }));

      await tx.run(INSERT.into(ProcessRequests).entries(cleanInput));
      // Deep inserts normally create the composition rows. The fallback keeps
      // this service safe across CAP database adapters that flatten nested CQN
      // inserts, while the request validation above still sees the attachments.
      const existingAttachments = await tx.run(
        SELECT.from(ProcessAttachments).columns("ID").where({ request_ID: cleanInput.ID })
      );
      const existingAttachmentIds = new Set(existingAttachments.map((entry) => entry.ID));
      const missingAttachments = attachmentRows
        .filter((attachment) => !existingAttachmentIds.has(attachment.ID))
        .map((attachment) => ({
          ID: attachment.ID,
          request_ID: cleanInput.ID,
          filename: attachment.filename,
          mimeType: attachment.mimeType,
          content: attachment.content
        }));
      if (missingAttachments.length) {
        await tx.run(INSERT.into(ProcessAttachments).entries(missingAttachments));
      }
      for (const attachment of attachmentRows) {
        await tx.run(
          UPDATE(ProcessAttachments, attachment.ID).set({
            content: attachment.content
          })
        );
      }

      const createdRequest = await tx.run(
        SELECT.one.from(ProcessRequests).where({ ID: cleanInput.ID })
      );

      // This action is used by Flowmate CA and writes directly to the
      // persistence layer so that attachment bytes can be stored in the same
      // transaction. A direct INSERT does not execute the normal
      // ProcessRequests CREATE after-handler, so explicitly run the same
      // workflow post-processing as a request created from the Flowmate UI.
      await this._afterProcessRequestCreate(req, createdRequest);

      return tx.run(SELECT.one.from(ProcessRequests).where({ ID: cleanInput.ID }));
    });

    this.before(["CREATE", "UPDATE", "DELETE"], ProcessStepConfig, (req) => {
      if (!this._isAdministrator(req)) {
        return req.reject(403, "Only an administrator can maintain process configuration");
      }
    });
    this.after(["CREATE", "UPDATE", "DELETE"], ProcessStepConfig, () => this._clearConfigCache());
    this.before("DELETE", ProcessStepConfig, (req) => this._validateLoaStepConfig(req));

    this.before(["CREATE", "UPDATE", "DELETE"], [WorkingCalendars, WorkingCalendarDays, WorkingCalendarHolidays], async (req) => {
      if (!this._isAdministrator(req)) {
        return req.reject(403, "Only an administrator can maintain working calendars");
      }

      if (req.target === WorkingCalendarDays && req.event !== "DELETE") {
        const iDay = Number(req.data.dayOfWeek);
        if (!Number.isInteger(iDay) || iDay < 1 || iDay > 7) {
          return req.reject(400, "Day of week must be between 1 (Monday) and 7 (Sunday)");
        }
        this._validateWorkingHours(req);
      }

      if (req.target === WorkingCalendarHolidays && req.event !== "DELETE") {
        if (!req.data.holidayDate || !String(req.data.name || "").trim()) {
          return req.reject(400, "Holiday date and name are required");
        }
        this._validateWorkingHours(req, true);
      }

      if (req.target === WorkingCalendars && req.event !== "DELETE") {
        if (!String(req.data.code || "").trim() || !String(req.data.name || "").trim()) {
          return req.reject(400, "Calendar code and name are required");
        }
        try {
          new Intl.DateTimeFormat("en", { timeZone: req.data.timeZone || "Asia/Colombo" }).format();
        } catch (_error) {
          return req.reject(400, "Enter a valid IANA time zone, for example Asia/Colombo");
        }
      }
    });

    this.after(["CREATE", "UPDATE"], WorkingCalendars, async (calendar, req) => {
      if (!calendar?.isDefault) return;
      await cds.tx(req).run(
        UPDATE(WorkingCalendars).set({ isDefault: false }).where([
          { ref: ["ID"] }, "!=", { val: calendar.ID }
        ])
      );
    });
    this.after(["CREATE", "UPDATE", "DELETE"], [WorkingCalendars, WorkingCalendarDays, WorkingCalendarHolidays], () => this._clearConfigCache());

    this.before(["CREATE", "UPDATE", "DELETE"], LoaApproval, async (req) => {
      if (!this._isAdministrator(req)) {
        return req.reject(403, "Only an administrator can maintain LoA approval rules");
      }

      if (req.event !== "DELETE") {
        const sRuleId = req.data.ID || req.params?.at(-1)?.ID;
        const oExistingRule = req.event === "UPDATE" && sRuleId
          ? await cds.tx(req).run(SELECT.one.from(LoaApproval).where({ ID: sRuleId }))
          : null;
        const valueOf = (sField) => Object.prototype.hasOwnProperty.call(req.data, sField)
          ? req.data[sField]
          : oExistingRule?.[sField];
        const bStructuredRule = Boolean(String(valueOf("ruleCode") || "").trim());
        const bDirectUsers = this._booleanValue(valueOf("directUserAssignment"));
        const sSubProcessTypeCode = String(valueOf("subProcessType_code") || "").trim();
        const aRoleCodes = String(valueOf("approverRoleCodes") || valueOf("roleCode") || "")
          .split(";")
          .map((roleCode) => roleCode.trim())
          .filter(Boolean);
        const aApproverUserIds = [...new Set(String(valueOf("approverUserIds") || "")
          .split(";")
          .map((userId) => userId.trim())
          .filter(Boolean))];

        if ((!bDirectUsers && !aRoleCodes.length) || (bDirectUsers && !aApproverUserIds.length)
          || (!bStructuredRule && (
          valueOf("amount") === null
          || valueOf("amount") === undefined
          || !valueOf("operator_code")
        ))) {
          return req.reject(400, bDirectUsers
            ? "Rule code, amount range, and at least one direct approver are required"
            : "Rule code, amount range, and approver role(s) are required");
        }

        if (valueOf("minimumAmount") !== null && valueOf("minimumAmount") !== undefined
          && valueOf("maximumAmount") !== null && valueOf("maximumAmount") !== undefined
          && Number(valueOf("minimumAmount")) > Number(valueOf("maximumAmount"))) {
          return req.reject(400, "Minimum amount cannot be greater than maximum amount");
        }

        if (sSubProcessTypeCode) {
          const oSubtype = await cds.tx(req).run(
            SELECT.one.from(ProcessSubTypes).columns("code", "isActive").where({ code: sSubProcessTypeCode })
          );
          if (!oSubtype) {
            return req.reject(400, `Process subtype not found: ${sSubProcessTypeCode}`);
          }
          if (oSubtype.isActive === false) {
            return req.reject(400, "An LoA rule can only target an active process subtype");
          }
        }

        if (bDirectUsers) {
          if (aRoleCodes.length) {
            return req.reject(400, "Clear approver role codes when direct user assignment is enabled");
          }
          const aUsers = await this.master.run(
            SELECT.from(Users).columns("ID").where({ ID: { in: aApproverUserIds }, isActive: true })
          );
          const oActiveUserIds = new Set(aUsers.map((user) => String(user.ID)));
          const aMissingUsers = aApproverUserIds.filter((userId) => !oActiveUserIds.has(String(userId)));
          if (aMissingUsers.length) {
            return req.reject(400, `Direct approver user(s) not found or inactive: ${aMissingUsers.join(", ")}`);
          }
        } else {
          if (aApproverUserIds.length) {
            return req.reject(400, "Clear direct users when approver role assignment is enabled");
          }
          const sApprovalMode = String(valueOf("approvalMode") || "SINGLE").toUpperCase();
          if (sApprovalMode === "SINGLE" && aRoleCodes.length > 1) {
            return req.reject(400, "Single approver role mode accepts only one role; use Any Listed Approver Role for alternatives");
          }
          const aExistingRoles = await this.master.run(
            SELECT.from(Roles).columns("code").where({ code: { in: aRoleCodes } })
          );
          const oExistingRoleCodes = new Set(aExistingRoles.map((role) => role.code));
          const aMissingRoles = aRoleCodes.filter((roleCode) => !oExistingRoleCodes.has(roleCode));

          if (aMissingRoles.length) {
            return req.reject(400, `Approver role(s) not found: ${aMissingRoles.join(", ")}`);
          }
        }
      }
    });

    [ProcessTypes, PaymentCategories, FtkEntities, Priorities, Operator, ProcessStatus, TaskStatus, RequestDropDown, Currencies, Categories, PaymentSubCategories, PaymentMethod, TypeOfPayment, RequestDivision, Departments, GuaranteeTypes, TelcoOperators, OtherPaymentTypes, UtilityPaymentTypes].forEach((oCodeList) => {
      this.before(["CREATE", "UPDATE", "DELETE"], oCodeList, (req) => {
        if (!this._isAdministrator(req)) {
          return req.reject(403, "Only an administrator can maintain configuration code lists");
        }

        if (req.event !== "DELETE" && (!req.data.code || !req.data.name || !req.data.descr)) {
          return req.reject(400, "Code, name, and description are required");
        }
      });
      this.after(["CREATE", "UPDATE", "DELETE"], oCodeList, () => this._clearConfigCache());
    });

    this.before(["CREATE", "UPDATE", "DELETE"], CcCustodians, (req) => {
      if (!this._isAdministrator(req)) {
        return req.reject(403, "Only an administrator can maintain CC custodians");
      }

      if (req.event === "CREATE" && !String(req.data.custodianName || "").trim()) {
        return req.reject(400, "Custodian name is required");
      }

      if (Object.prototype.hasOwnProperty.call(req.data, "custodianName")) {
        req.data.custodianName = String(req.data.custodianName || "").trim();
        if (!req.data.custodianName) {
          return req.reject(400, "Custodian name is required");
        }
      }
    });
    this.before(["CREATE", "UPDATE", "DELETE"], CostCentres, (req) => {
      if (!this._isAdministrator(req)) {
        return req.reject(403, "Only an administrator can maintain cost centres");
      }

      if (req.event === "CREATE") {
        if (!String(req.data.businessEntity_code || "").trim() || !String(req.data.code || "").trim()) {
          return req.reject(400, "Entity and cost centre code are required");
        }
      }

      if (Object.prototype.hasOwnProperty.call(req.data, "code") && req.data.code) {
        req.data.code = String(req.data.code).trim().toUpperCase();
      }
    });

    this.before(["CREATE", "UPDATE", "DELETE"], ProcessSubTypes, async (req) => {
      if (!this._isAdministrator(req)) {
        return req.reject(403, "Only an administrator can maintain process subtypes");
      }

      if (req.event === "CREATE" && (!req.data.code || !req.data.name || !req.data.processType_code)) {
        return req.reject(400, "Subtype code, name, and process type are required");
      }

      if (Object.prototype.hasOwnProperty.call(req.data, "loaApprovalApplicable")) {
        req.data.loaApprovalApplicable = Boolean(req.data.loaApprovalApplicable);
        if (!req.data.loaApprovalApplicable) {
          const code = req.data.code || req.params?.[0]?.code;
          const approvalStep = code && await cds.tx(req).run(SELECT.one.from(ProcessStepConfig)
            .columns("ID").where({ subProcessType_code: code, stepType: "LOA" }));
          if (approvalStep) return req.reject(409, "Remove the configured LoA step before disabling LoA approval for this subtype");
        }
      }
    });
    this.after(["CREATE", "UPDATE", "DELETE"], ProcessSubTypes, () => this._clearConfigCache());

    this.before(["CREATE", "UPDATE", "DELETE"], ServiceVendors, (req) => {
      if (!this._canProvisionVendors(req)) {
        return req.reject(403, "Vendor administration or vendor provisioning authority is required");
      }
    });
    this.before(["CREATE", "UPDATE", "DELETE"], ServiceCustomers, (req) => {
      if (!this._canProvisionCustomers(req)) {
        return req.reject(403, "Customer administration or customer provisioning authority is required");
      }
    });
    this.before(["CREATE", "UPDATE", "DELETE"], [ServiceTeams, ServiceTeamMembers], (req) => {
      if (!this._canProvisionTeams(req)) {
        return req.reject(403, "Team administration or team provisioning authority is required");
      }
    });

    this.before("CREATE", ProcessStepConfig, async (req) => {
      req.data.referenceNumber = await this._nextReferenceNumber(req, ProcessStepConfig, "STP");
    });

    this.before(["CREATE", "UPDATE"], ProcessStepConfig, async (req) => {
      await this._validateLoaStepConfig(req);
      if (req.data.processorTeam_ID === "") {
        req.data.processorTeam_ID = null;
      }

      const sStepId = req.data.ID || req.params?.[0]?.ID;
      const oExisting = req.event === "UPDATE" && sStepId
        ? await cds.tx(req).run(SELECT.one.from(ProcessStepConfig).where({ ID: sStepId }))
        : {};
      const oStep = { ...oExisting, ...req.data };
      if (Object.prototype.hasOwnProperty.call(req.data, "isVendorNotification")) {
        req.data.isVendorNotification = Boolean(req.data.isVendorNotification);
      }
      if (oStep.isVendorNotification === true || req.data.isVendorNotification === true) {
        req.data.processorTeam_ID = null;
        req.data.processorTeamName = null;
        oStep.processorTeam_ID = null;
      }

      // Processor (optional): assign the task straight to one user instead of the team queue.
      if (Object.prototype.hasOwnProperty.call(req.data, "processorUser_ID") && req.data.processorUser_ID === "") {
        req.data.processorUser_ID = null;
      }
      if (oStep.isVendorNotification === true || oStep.stepType === "LOA") {
        req.data.processorUser_ID = null;
        req.data.processorUserName = null;
        oStep.processorUser_ID = null;
      }
      if (req.data.processorUser_ID) {
        const oStepProcessor = await this._getUser(req, req.data.processorUser_ID, Users);

      if (!oStepProcessor) {
        return req.reject(400, "Selected processor was not found or is inactive");
      }
        req.data.processorUserName = this._userDisplayName(oStepProcessor);
      } else if (Object.prototype.hasOwnProperty.call(req.data, "processorUser_ID")) {
        req.data.processorUserName = null;
      }
      if (Object.prototype.hasOwnProperty.call(req.data, "requestOrigin")) {
        const sRequestOrigin = String(req.data.requestOrigin || "").trim().toUpperCase();
        const bLoaWithoutOrigin = oStep.stepType === "LOA" && !sRequestOrigin;
        if (!bLoaWithoutOrigin && !["INTERNAL_USER", "VENDOR", "EXTERNAL_API"].includes(sRequestOrigin)) {
          return req.reject(400, "Select a valid request origin for the process step");
        }
        req.data.requestOrigin = bLoaWithoutOrigin ? null : sRequestOrigin;
        oStep.requestOrigin = req.data.requestOrigin;
      }

      if (!oStep.subProcessType_code || !oStep.stepNo || !oStep.stepName) {
        return req.reject(400, "Process subtype, step number, and step name are required");
      }

      const oSubProcessType = await cds.tx(req).run(
        SELECT.one.from(ProcessSubTypes)
          .columns("code")
          .where({ code: oStep.subProcessType_code })
      );

      if (!oSubProcessType) {
        return req.reject(400, "Selected process subtype was not found");
      }

      const oDuplicate = await cds.tx(req).run(
        SELECT.one.from(ProcessStepConfig).where({
          subProcessType_code: oStep.subProcessType_code,
          stepNo: oStep.stepNo
        })
      );

      if (oDuplicate && oDuplicate.ID !== sStepId) {
        return req.reject(409, "A process step already exists for this process subtype and step number");
      }

      if (oStep.processorTeam_ID) {
        const oTeam = await this._getTeam(req, oStep.processorTeam_ID, Teams);

        if (!oTeam) {
          return req.reject(400, "Selected processor team was not found");
        }

        req.data.processorTeamName = oTeam.name || oTeam.teamCode;
      } else if (Object.prototype.hasOwnProperty.call(req.data, "processorTeam_ID")) {
        req.data.processorTeamName = null;
      }
    });

    this.before("READ", RequestFilterQueries, (req) => {
      req.query.where({ owner: this._queryOwner(req) });
    });

    this.before("CREATE", RequestFilterQueries, async (req) => {
      req.data.referenceNumber = await this._nextReferenceNumber(req, RequestFilterQueries, "QRY");
      req.data.owner = this._queryOwner(req);

      if (!req.data.name) {
        return req.reject(400, "Query name is required");
      }
    });

    this.before("UPDATE", RequestFilterQueries, async (req) => {
      await this._rejectIfRequestFilterQueryOwnedByAnotherUser(req, RequestFilterQueries);

      if (Object.prototype.hasOwnProperty.call(req.data, "owner")) {
        req.data.owner = this._queryOwner(req);
      }

      if (Object.prototype.hasOwnProperty.call(req.data, "name") && !req.data.name) {
        return req.reject(400, "Query name is required");
      }
    });

    this.before("DELETE", RequestFilterQueries, async (req) => {
      await this._rejectIfRequestFilterQueryOwnedByAnotherUser(req, RequestFilterQueries);
    });

    this.before(["CREATE", "UPDATE"], ProcessRequests, async (req) => {
      const bProcessSelectionChanged = req.event === "CREATE" ||
        Object.prototype.hasOwnProperty.call(req.data, "processType_code") ||
        Object.prototype.hasOwnProperty.call(req.data, "subProcessType_code");

      if (!bProcessSelectionChanged) {
        return;
      }

      const sRequestId = this._requestIdFromReq(req);
      const oExisting = req.event === "UPDATE" && sRequestId
        ? await cds.tx(req).run(
          SELECT.one.from(ProcessRequests)
            .columns("processType_code", "subProcessType_code")
            .where({ ID: sRequestId })
        )
        : {};
      const sProcessTypeCode = Object.prototype.hasOwnProperty.call(req.data, "processType_code")
        ? req.data.processType_code
        : oExisting?.processType_code;
      const sSubProcessTypeCode = Object.prototype.hasOwnProperty.call(req.data, "subProcessType_code")
        ? req.data.subProcessType_code
        : oExisting?.subProcessType_code;

      if (!sProcessTypeCode) {
        return req.reject(400, "Process type is required");
      }

      const [oProcessType, oConfiguredSubType] = await Promise.all([
        cds.tx(req).run(SELECT.one.from(ProcessTypes).columns("code").where({ code: sProcessTypeCode, isActive: true })),
        cds.tx(req).run(
          SELECT.one.from(ProcessSubTypes)
            .columns("code")
            .where({ processType_code: sProcessTypeCode, isActive: true })
        )
      ]);

      if (!oProcessType) {
          return req.reject(400, "Selected process type is inactive or was not found");
      }

      if (oConfiguredSubType && !sSubProcessTypeCode) {
        return req.reject(400, "Select a process subtype for the selected process type");
      }

      if (sSubProcessTypeCode) {
        const oMatchingSubType = await cds.tx(req).run(
          SELECT.one.from(ProcessSubTypes)
            .columns("code")
            .where({ code: sSubProcessTypeCode, processType_code: sProcessTypeCode, isActive: true })
        );

        if (!oMatchingSubType) {
          return req.reject(400, "Selected process subtype is inactive or does not belong to the selected process type");
        }
      }

    });

    // this.before(["CREATE", "UPDATE"], ProcessRequests, async (req) => {
    //   const aFactoringFields = [
    //     "paymentCategory_code",
    //     "businessEntity_code",
    //     "taskLevelFlow",
    //     "vendor_ID",
    //     "remarks"
    //   ];

    //   if (!aFactoringFields.some((sField) => Object.prototype.hasOwnProperty.call(req.data, sField))) {
    //     return;
    //   }

    //   let sSubProcessTypeCode = req.data.subProcessType_code;

    //   if (!sSubProcessTypeCode && req.event === "UPDATE") {
    //     const sRequestId = this._requestIdFromReq(req);
    //     const oExisting = sRequestId && await cds.tx(req).run(
    //       SELECT.one.from(ProcessRequests)
    //         .columns("subProcessType_code")
    //         .where({ ID: sRequestId })
    //     );

    //     sSubProcessTypeCode = oExisting?.subProcessType_code;
    //   }

    //   if (!FTK_FACTORING_SUBTYPES.has(sSubProcessTypeCode)) {
    //     return req.reject(400, "FTK Factoring fields are only available for the Factoring subprocess");
    //   }

    // });
    //check that the required fields for the selected process subtype are present in the request payload. If any required field is missing, reject the request with a 400 error and a message indicating which fields are missing.
    this.before("CREATE", ProcessRequests, async (req) => {
      const sSubProcessTypeCode = req.data.subProcessType_code;
      const oFieldSet = SUBTYPE_FIELDS[sSubProcessTypeCode];

      if (!oFieldSet) {
        return;
      }

      const aMissing = oFieldSet.required.filter((sField) => {
        if (
          sField === "invoices" ||
          sField === "travelExpenses" ||
          sField === "glBreakups" ||
          sField === "merchantEntityValues" || sField === "settlementEntries" || sField === "directForeignTravelEntries"
        ) {
          return !Array.isArray(req.data[sField]) || req.data[sField].length === 0;
        }
        return !this._hasValue(req.data[sField]);
      });

      if (
        this._isPoBasedNonAdvanceSubtype(sSubProcessTypeCode) &&
        req.data.paymentCategory_code === "FOREIGN" &&
        !this._hasValue(req.data.whtCertificateReference)
      ) {
        aMissing.push("whtCertificateReference");
      }
      if (
        this._isNonPoInterconnectRoamPaySubtype(sSubProcessTypeCode) &&
        req.data.paymentCategory_code === "FOREIGN" &&
        !this._hasValue(req.data.whtCertificateReference)
      ) {
        aMissing.push("whtCertificateReference");
      }

      if (
        sSubProcessTypeCode === "NON_PO_IDEAMART" &&
        !this._hasValue(req.data.brcHighestTransactionValue)
      ) {
        aMissing.push("brcHighestTransactionValue");
      }

      if (
        this._isNonPoTaxLiabilitySubtype(sSubProcessTypeCode) &&
        DIN_MANDATORY_ENTITIES.includes(req.data.businessEntity_code) &&
        !this._hasValue(req.data.din)
      ) {
        aMissing.push("din");
      }
      // if (
      //     sSubProcessTypeCode === "NON_PO_CC_PAYMENT" &&
      //     req.data.whtEligibilityConfirmation !== true
      // ) {
      //     aMissing.push("whtEligibilityConfirmation");
      // }

      if (aMissing.length) {
        return req.reject(
          400,
          `${aMissing.join(", ")} ${aMissing.length === 1 ? "is" : "are"} mandatory for this process subtype`
        );
      }
      this._rejectInvalidCurrencyForPaymentCategory(req);
        if (sSubProcessTypeCode === "NON_PO_CC_SETTLEMENT") {
        const aEntries = Array.isArray(req.data.settlementEntries)
          ? req.data.settlementEntries
          : [];

        const aRequestIds = [
          ...new Set(
            aEntries
              .map((oEntry) => oEntry.paymentRequestRef_ID)
              .filter(Boolean)
          )
        ];

        if (!aRequestIds.length) {
          return;
        }

        const aValidRequests = await cds.tx(req).run(
          SELECT.from(ProcessRequests)
            .columns("ID")
            .where({
              ID: { in: aRequestIds },
              subProcessType_code: "NON_PO_CC_PAYMENT"
            })
        );

        const oValidIds = new Set(
          aValidRequests.map((oRequest) => oRequest.ID)
        );

        const bAllValid = aRequestIds.every((sId) =>
          oValidIds.has(sId)
        );

        if (!bAllValid) {
          return req.reject(
            400,
            "Each settlement entry must reference a valid Credit Card Payment request"
          );
        }
      }

      if (["PO_BEFORE_INVOICE_ADVANCE", "PO_AFTER_INVOICE_ADVANCE", "PO_BEFORE_INVOICE_ADV_STLMT", "PO_BEFORE_INVOICE_ADV_STLMT_100%", "PO_AFTER_INVOICE_ADV_STLMT", "PO_AFTER_INVOICE_ADV_STLMT_100%"].includes(sSubProcessTypeCode)
        && (req.event === "CREATE" || Object.hasOwn(req.data, "invoices"))) {
        const aInvoices = Array.isArray(req.data.invoices) ? req.data.invoices : [];
        const aAmounts = aInvoices
          .map((oInvoice) => Number(oInvoice.amount))
          .filter((fAmount) => Number.isFinite(fAmount));

        req.data.highestInvoiceValue = aAmounts.length ? Math.max(...aAmounts) : null;
      }

    });
    this.before(["CREATE", "UPDATE"], ProcessRequests, async (req) => {
      const sSelectedApprovers = req.data.selectedLoaApproverIds;
      const bSelectionSupplied = Object.hasOwn(req.data, "selectedLoaApproverIds");
      delete req.data.selectedLoaApproverIds;
      if (bSelectionSupplied && req.event !== "CREATE") {
        return req.reject(400, "LoA approvers can only be selected when creating a request");
      }
      const sRequestId = this._requestIdFromReq(req);
      const oExisting = req.event === "UPDATE" && sRequestId
        ? await cds.tx(req).run(
          SELECT.one.from(ProcessRequests)
            .where({ ID: sRequestId }).forUpdate()
        )
        : null;
      const sSubProcessTypeCode = Object.prototype.hasOwnProperty.call(req.data, "subProcessType_code")
        ? req.data.subProcessType_code
        : oExisting?.subProcessType_code;
      const oSubProcessType = sSubProcessTypeCode
        ? await cds.tx(req).run(
          SELECT.one.from(ProcessSubTypes)
            .columns("loaApprovalApplicable")
            .where({ code: sSubProcessTypeCode })
        )
        : null;

      await this._prepareLoaSnapshot(req, oExisting, oSubProcessType);

      if (oExisting?.loaWorkflowMode === "GUIDED" && oExisting.loaApprovalState === "APPROVED") {
        req.data.amount = oExisting.amount;
        req.data.role = oExisting.role;
        return;
      }

      if (!oSubProcessType?.loaApprovalApplicable) {
        if (bSelectionSupplied) return req.reject(400, "LoA approvers cannot be selected for this subprocess type");
        req.data.amount = null;
        req.data.role = null;
        req.data.loaRequiresAll = false;
        req.data.loaApproverSource = null;
        req.data.loaApproverUserIds = null;
        req.data.loaApprovalRuleCode = null;
        return;
      }

      let vAmount = Object.prototype.hasOwnProperty.call(req.data, "amount")
      ? req.data.amount
      : oExisting?.amount;

    // For subtypes whose LoA basis is another field, that field is the source of truth
    // const sSourceField = LOA_AMOUNT_SOURCE_FIELD[sSubProcessTypeCode];
    // if (sSourceField) {
    //   vAmount = Object.prototype.hasOwnProperty.call(req.data, sSourceField)
    //     ? req.data[sSourceField]
    //     : oExisting?.[sSourceField];
    // }
      const vSourceField = LOA_AMOUNT_SOURCE_FIELD[sSubProcessTypeCode];
        if (Array.isArray(vSourceField)) {

      const aValues = vSourceField
        .map((sField) => {
          if (Object.prototype.hasOwnProperty.call(req.data, sField)) {
            return req.data[sField];
          }

          return oExisting?.[sField];
        })
        .filter((vValue) =>
          vValue !== null &&
          vValue !== undefined &&
          vValue !== "" &&
          Number.isFinite(Number(vValue))
        )
        .map((vValue) => Number(vValue));

      vAmount = aValues.length > 0
        ? Math.max(...aValues)
        : null;

    } else if (vSourceField) {

      vAmount = Object.prototype.hasOwnProperty.call(req.data, vSourceField)
        ? req.data[vSourceField]
        : oExisting?.[vSourceField];
    }

    const fAmount = Number(vAmount);

      if (vAmount === null || vAmount === undefined || vAmount === "" || !Number.isFinite(fAmount)) {
        return req.reject(400, "Amount is required when LoA approval is applicable");
      }

      const oLoaRule = await this._resolveLoaRule(req, LoaApproval, fAmount, {
        ...oExisting,
        ...req.data,
        subProcessType_code: sSubProcessTypeCode
      });

      if (!oLoaRule) {
        return req.reject(400, `No LoA approval rule is configured for amount ${fAmount}`);
      }

      const bDirectUsers = this._booleanValue(oLoaRule.directUserAssignment);
      // The backend plan is authoritative. If the UI has stale step data and
      // submits approvers for a later LoA gate, ignore that obsolete selection.
      // The current matrix will be resolved when the workflow reaches the gate.
      const bUseCreationSelection = this._useSuppliedLoaApprovers(
        req.event,
        bSelectionSupplied,
        req.data.loaBeforeProcessing
      );
      const sSelectedIds = bUseCreationSelection
        ? await this._validateLoaSelectedApprovers(req, sSelectedApprovers, oLoaRule, Users)
        : (oExisting?.loaApproverSource === "USER" ? oExisting.loaApproverUserIds : null);
      if (oExisting?.loaApproverSource === "USER" && sSelectedIds) {
        await this._validateLoaSelectedApprovers(req, sSelectedIds, oLoaRule, Users);
      }
      req.data.amount = fAmount;
      req.data.role = bDirectUsers
        ? "DIRECT_USER"
        : (oLoaRule.approverRoleCodes || oLoaRule.roleCode || "");
      req.data.loaRequiresAll = this._booleanValue(oLoaRule.requireAllApprovers);
      req.data.loaApproverSource = (sSelectedIds || bDirectUsers) ? "USER" : "ROLE";
      req.data.loaApproverUserIds = sSelectedIds || (bDirectUsers ? oLoaRule.approverUserIds : null);
      req.data.loaApprovalRuleCode = oLoaRule.ruleCode || null;
      if (req.event === "CREATE" && req.data.loaBeforeProcessing) {
        req.data.status_code = PROCESS_STATUS.PENDING_APPROVAL;
        req.data.currentStep = req.data.loaStepNo || 0;
      }
    });

    this.before(["CREATE", "UPDATE"], ProcessRequests, async (req) => {
      const sRequestId = this._requestIdFromReq(req);
      const oExisting = req.event === "UPDATE" && sRequestId
        ? await cds.tx(req).run(
          SELECT.one.from(ProcessRequests)
            .columns(
              "title",
              "subProcessType_code",
              "paymentCategory_code",
              "businessEntity_code",
              "vendor_ID"
            )
            .where({ ID: sRequestId })
        )
        : null;
      const valueOf = (sProperty) => Object.prototype.hasOwnProperty.call(req.data, sProperty)
        ? req.data[sProperty]
        : oExisting?.[sProperty];
      const sTitle = String(valueOf("title") || "").trim();

      // if (!sTitle) {
      //   return req.reject(400, "Request title is required");
      // }

      if (Object.prototype.hasOwnProperty.call(req.data, "title")) {
        req.data.title = sTitle;
      }
      // Vendor document archival link: optional, but must be http(s) when provided
      if (Object.prototype.hasOwnProperty.call(req.data, "documentArchiveUrl")) {
        const sArchiveUrl = String(req.data.documentArchiveUrl || "").trim();

        if (sArchiveUrl) {
          try {
            const oUrl = new URL(sArchiveUrl);
            if (!["http:", "https:"].includes(oUrl.protocol)) {
              throw new Error();
            }
          } catch {
            return req.reject(400, "Document archival link must be a valid HTTP or HTTPS URL");
          }
        }

        req.data.documentArchiveUrl = sArchiveUrl || null;
      }
      const sSubProcessTypeCode = valueOf("subProcessType_code");
      // if (sSubProcessTypeCode === "FTK_FACTORING_PENDING_UAC") {
      //   return;
      // }
      // if (sSubProcessTypeCode !== "FTK_FACTORING_PO_VALIDATION") {
      //   return;
      // }

      // const aMissingFields = [
      //   ["Payment category", valueOf("paymentCategory_code")],
      //   ["Entity", valueOf("businessEntity_code")],
      //   ["Vendor code and vendor name", valueOf("vendor_ID")]
      // ]
      //   .filter(([, vValue]) => !String(vValue || "").trim())
      //   .map(([sLabel]) => sLabel);
      // const sVendorId = valueOf("vendor_ID");

      // if (sVendorId) {
      //   const oVendor = await this.master.run(
      //     SELECT.one.from(Vendors)
      //       .columns("vendorCode", "vendorName")
      //       .where({ ID: sVendorId })
      //   );

      //   if (!oVendor?.vendorCode || !oVendor?.vendorName) {
      //     if (!aMissingFields.includes("Vendor code and vendor name")) {
      //       aMissingFields.push("Vendor code and vendor name");
      //     }
      //   } else {
      //     req.data.vendorCode = oVendor.vendorCode;
      //     req.data.vendorName = oVendor.vendorName;
      //   }
      // }

      let bHasAttachment;

      if (req.event === "CREATE") {
        const vAttachments = req.data.attachments;
        const aAttachments = Array.isArray(vAttachments)
          ? vAttachments
          : vAttachments?.results || [];

        bHasAttachment = aAttachments.some((oAttachment) =>
          String(oAttachment?.filename || "").trim()
        );

        if (bHasAttachment) {
          if (aAttachments.some((oAttachment) => !String(oAttachment?.filename || "").trim())) {
            return req.reject(400, "Every attachment must have a filename");
          }

          const sFirstReferenceNumber = await this._nextReferenceNumber(
            req,
            ProcessAttachments,
            "ATT"
          );
          const iFirstReferenceNumber = Number(sFirstReferenceNumber.slice(4));

          aAttachments.forEach((oAttachment, iIndex) => {
            oAttachment.filename = String(oAttachment.filename || "").trim();
            oAttachment.mimeType ||= "application/octet-stream";
            oAttachment.referenceNumber ||= `ATT-${String(iFirstReferenceNumber + iIndex).padStart(6, "0")}`;
          });
        }
      } else {
        const oAttachment = await cds.tx(req).run(
          SELECT.one.from(ProcessAttachments)
            .columns("ID")
            .where({ request_ID: sRequestId })
        );

        bHasAttachment = Boolean(oAttachment);
      }

      // if (!bHasAttachment) {
      //   aMissingFields.push("At least one attachment");
      // }

      // if (aMissingFields.length) {
      //   return req.reject(
      //     400,
      //     `${aMissingFields.join(", ")} ${aMissingFields.length === 1 ? "is" : "are"} mandatory for FTK Factoring PO Validation`
      //   );
      // }
      // Attachment is mandatory except for FTK Factoring Pending UAC
        if (sSubProcessTypeCode !== "FTK_FACTORING_PENDING_UAC" && !bHasAttachment) {
          return req.reject(
            400,
            "At least one attachment is mandatory"
          );
        }
    });

    this.before("CREATE", ProcessRequests, async (req) => {

      req.data.referenceNumber = await this._nextReferenceNumber(req, ProcessRequests, "REQ");
      req.data.requesterEmail = null;
      req.data.reservedByEmail = null;
      const bIntegrationRequest = this._canProvisionRequests(req);
      if (bIntegrationRequest && !req.data.requesterUser_ID) {
        return req.reject(400, "requesterUser_ID is required for an integration-created request");
      }
      const oReservationUser = bIntegrationRequest
        ? { user: null, displayName: req.user?.id || "integration-client" }
        : await this._currentReservationUser(req, Users);

      req.data.priorityConfig_code ??= "MEDIUM";
      const oPriority = await cds.tx(req).run(
        SELECT.one.from(Priorities)
          .columns("code", "name")
          .where({ code: req.data.priorityConfig_code })
      );

      if (!oPriority) {
        return req.reject(400, "Selected priority was not found");
      }

      req.data.priority = oPriority.name || oPriority.code;

      if (req.data.requesterUser_ID) {
        const oRequester = await this._getUser(req, req.data.requesterUser_ID, Users);

        if (!oRequester) {
          return req.reject(400, "Selected requester was not found");
        }

        req.data.requester = this._userDisplayName(oRequester);
        req.data.requesterEmail = this._recordEmail(oRequester.email) || null;
        req.data.department ||= oRequester.department;
      } else {
        const oCurrentUser = oReservationUser.user;

        if (oCurrentUser) {
          req.data.requesterUser_ID = oCurrentUser.ID;
          req.data.requester = this._userDisplayName(oCurrentUser);
          req.data.requesterEmail = this._recordEmail(oCurrentUser.email) || null;
          req.data.department ||= oCurrentUser.department;
        }
      }

      if (req.data.processorUser_ID) {
        const oProcessor = await this._getUser(req, req.data.processorUser_ID, Users);

        if (!oProcessor) {
          return req.reject(400, "Selected processor was not found");
        }

        this._setProcessorSnapshot(req.data, oProcessor);
      }

      if (!req.data.processorTeam_ID) {
        return req.reject(400, "Processor Team is required when creating a request");
      }

      if (req.data.processorTeam_ID) {
        const oTeam = await this._getTeam(req, req.data.processorTeam_ID, Teams);

        if (!oTeam) {
          return req.reject(400, "Selected processor team was not found");
        }

        this._setProcessorTeamSnapshot(req.data, oTeam);
      }

      if (req.data.vendor_ID) {
        const oVendor = await this.master.run(
          SELECT.one.from(Vendors)
            .columns("ID", "vendorCode", "vendorName")
            .where({ ID: req.data.vendor_ID })
        );

        if (!oVendor) {
          return req.reject(400, "Selected vendor was not found");
        }

        this._setVendorSnapshot(req.data, oVendor);
      }
      if (req.data.customer_ID) {
        const oCustomer = await this.master.run(
          SELECT.one.from(Customers).columns("ID", "customerCode", "customerName").where({ ID: req.data.customer_ID })
        );
        if (!oCustomer) return req.reject(400, "Selected customer was not found");
        this._setCustomerSnapshot(req.data, oCustomer);
      }

      req.data.status_code ??= PROCESS_STATUS.DRAFT;
      req.data.requester ??= oReservationUser.displayName || req.user?.id || "anonymous";
      req.data.currentStep ??= 0;
    });

    this.after("CREATE", ProcessRequests, async (request, req) => {
      await this._afterProcessRequestCreate(req, request, Users);
    });


    this.before(["UPDATE", "DELETE"], ProcessRequests, async (req) => {
      const sRequestId = this._requestIdFromReq(req);

      if (sRequestId) {
        // Requester may delete their own request while it is unreserved or pending approval
        if (req.event === "DELETE" && await this._isRequesterDeletingOwnOpenRequest(req, sRequestId)) {
          return;
        }
        await this._rejectIfRequestLocked(req, sRequestId);
      }

      if (req.event === "UPDATE") {
        const aOwnershipFields = [
          "reservedByUser_ID",
          "reservedBy",
          "reservedAt",
          "processorUser_ID",
          "processor",
          "processorEmail"
        ];

        if (aOwnershipFields.some((sField) => Object.prototype.hasOwnProperty.call(req.data, sField))) {
          return req.reject(403, "Use Assign to me or the administrator assignment action to change request ownership");
        }
      }
    });

    this.before("UPDATE", ProcessRequests, async (req) => {
      if (["requesterEmail", "reservedByEmail"].some(field => Object.hasOwn(req.data, field))) {
        return req.reject(400, "Ownership emails are maintained by the server");
      }
      if (Object.prototype.hasOwnProperty.call(req.data, "priorityConfig_code")) {
      const oCurrentRequest = await this._getRequest(req, this._requestIdFromReq(req));
      if (!oCurrentRequest) {
        return req.reject(404, "Process request was not found");
      }
      await this._rejectIfRequestReservedByAnotherUser(req, oCurrentRequest, Users);

        const oPriority = await cds.tx(req).run(
          SELECT.one.from(Priorities)
            .columns("code", "name")
            .where({ code: req.data.priorityConfig_code })
        );

        if (!oPriority) {
          return req.reject(400, "Selected priority was not found");
        }

        req.data.priority = oPriority.name || oPriority.code;
      }

      if (req.data.processorUser_ID) {
        const oProcessor = await this._getUser(req, req.data.processorUser_ID, Users);

        if (!oProcessor) {
          return req.reject(400, "Selected processor was not found");
        }

        this._setProcessorSnapshot(req.data, oProcessor);
      }

      if (req.data.processorTeam_ID) {
        const oTeam = await this._getTeam(req, req.data.processorTeam_ID, Teams);

        if (!oTeam) {
          return req.reject(400, "Selected processor team was not found");
        }

        this._setProcessorTeamSnapshot(req.data, oTeam);
      }

      if (Object.prototype.hasOwnProperty.call(req.data, "vendor_ID")) {
        if (!req.data.vendor_ID) {
          req.data.vendor_ID = null;
          req.data.vendorCode = null;
          req.data.vendorName = null;
        } else {
          const oVendor = await this.master.run(
            SELECT.one.from(Vendors)
              .columns("ID", "vendorCode", "vendorName")
              .where({ ID: req.data.vendor_ID })
          );

          if (!oVendor) {
            return req.reject(400, "Selected vendor was not found");
          }

          this._setVendorSnapshot(req.data, oVendor);
        }
      }
      if (Object.prototype.hasOwnProperty.call(req.data, "customer_ID")) {
        if (!req.data.customer_ID) {
          req.data.customer_ID = null;
          req.data.customerCode = null;
          req.data.customerName = null;
        } else {
          const oCustomer = await this.master.run(
            SELECT.one.from(Customers).columns("ID", "customerCode", "customerName").where({ ID: req.data.customer_ID })
          );
          if (!oCustomer) return req.reject(400, "Selected customer was not found");
          this._setCustomerSnapshot(req.data, oCustomer);
        }
      }
    });
    
    this.before("UPDATE", ProcessRequests, async (req) => {
      const bUpdatesIvArchivalUrl = Object.hasOwn(req.data, "ivArchivalUrl");
      const bUpdatesRevisedDueDate = Object.hasOwn(req.data, "revisedDueDate");

      if (!bUpdatesIvArchivalUrl && !bUpdatesRevisedDueDate) {
        return;
      }

      const oRequest = await this._getRequest(req, this._requestIdFromReq(req));
      if (!oRequest) {
        return req.reject(404, "Process request was not found");
      }
      if ([PROCESS_STATUS.COMPLETED, PROCESS_STATUS.REJECTED, PROCESS_STATUS.PENDING_APPROVAL].includes(oRequest.status_code)) {
        return req.reject(409, "IV archival link and revised due date cannot be changed for this request status");
      }

      const oCurrentUser = await this._currentReservationUser(req, Users);
      // PR may edit only the archival link. Revised due date remains I2P-only.
      const aAllowedTeamCodes = bUpdatesRevisedDueDate
        ? [REVISED_DUE_DATE_EDITOR_TEAM_CODE]
        : IV_ARCHIVAL_EDITOR_TEAM_CODES;
      const aAllowedTeams = await this.master.run(
        SELECT.from(Teams)
          .columns("ID")
          .where({ teamCode: { in: aAllowedTeamCodes }, isActive: true })
      );
      const aAllowedTeamIds = aAllowedTeams.map((oTeam) => oTeam.ID);

      if (!aAllowedTeamIds.length) {
        return req.reject(403, "The required editor team is not configured");
      }

      const oMembership = await this.master.run(
        SELECT.one.from(TeamMembers)
          .columns("ID")
          .where({
            team_ID: { in: aAllowedTeamIds },
            user_ID: oCurrentUser.user.ID,
            isActive: true
          })
      );

      if (!oMembership) {
        const sPermission = bUpdatesRevisedDueDate
          ? "Only active I2P team members can edit the revised due date"
          : "Only active I2P or PR team members can edit the IV archival link";
        return req.reject(403, sPermission);
      }

      if (!bUpdatesIvArchivalUrl) {
        return;
      }

      const sUrl = String(req.data.ivArchivalUrl || "").trim();

      if (sUrl) {
        try {
          const oUrl = new URL(sUrl);
          if (!["http:", "https:"].includes(oUrl.protocol)) {
            throw new Error();
          }
        } catch {
          return req.reject(400, "IV archival link must be a valid HTTP or HTTPS URL");
        }
      }

      req.data.ivArchivalUrl = sUrl || null;
    });

    this.before(["CREATE", "UPDATE", "DELETE"], this.entities.Invoices, (req) => this._validateLoaInvoiceWrite(req));

    this.before("CREATE", ProcessTasks, async (req) => {
      await this._rejectIfRequestLocked(req, req.data.request_ID);
      await this._validateManualTaskLoaFields(req);

      req.data.referenceNumber = await this._nextReferenceNumber(req, ProcessTasks, "TSK");

      // Backend-only compatibility: external clients can still maintain an assignee snapshot.
      if (req.data.assignedUser_ID) {
        const oAssignee = await this._getUser(req, req.data.assignedUser_ID, Users);

        if (!oAssignee) {
          return req.reject(400, "Selected assignee was not found");
        }

        req.data.assignedTo = this._userAddress(oAssignee);
      }

      if (req.data.processorUser_ID) {
        const oProcessor = await this._getUser(req, req.data.processorUser_ID, Users);

        if (!oProcessor) {
          return req.reject(400, "Selected processor was not found");
        }

        this._setProcessorSnapshot(req.data, oProcessor);
      }

      if (req.data.processorTeam_ID) {
        const oTeam = await this._getTeam(req, req.data.processorTeam_ID, Teams);

        if (!oTeam) {
          return req.reject(400, "Selected processor team was not found");
        }

        this._setTaskProcessorTeamSnapshot(req.data, oTeam);
      }

      if (!req.data.isTeamTask && !req.data.processorUser_ID && !req.data.assignedUser_ID && !req.data.processor && !req.data.assignedTo) {
        const oReservationUser = await this._currentReservationUser(req, Users);
        const oCurrentUser = oReservationUser.user;

        if (oCurrentUser) {
          req.data.processorUser_ID = oCurrentUser.ID;
          this._setProcessorSnapshot(req.data, oCurrentUser);
        } else {
          req.data.processor = oReservationUser.displayName;
          req.data.processorEmail = oReservationUser.email || null;
        }
      }
      const reportingRequest = await this._getRequest(req, req.data.request_ID);
      const reportingStep = await cds.tx(req).run(SELECT.one.from(this.entities.ProcessStepConfig).where({
        subProcessType_code: reportingRequest.subProcessType_code, stepNo: req.data.stepNo
      }));
      Object.assign(req.data, await this._i2pTaskTiming(req, reportingRequest, reportingStep || { stepNo: req.data.stepNo }));
      Object.assign(req.data, await this._captureTaskRecordEmails(req, req.data, reportingRequest));
    });

    this.after("CREATE", ProcessTasks, async (task, req) => {
      if (task.processorTeam_ID) {
        await this._syncTaskTeamMembersFromTeam(req, task.ID, task.processorTeam_ID, ProcessTaskTeamMembers, TeamMembers);
        await this._notifyTeamAssignment(req, {
          assignmentType: "TASK",
          task,
          teamId: task.processorTeam_ID,
          teamName: task.processorTeamName
        });
      } else if (task.processorEmail || task.processorUser_ID || task.assignedUser_ID) {
        await this._notifyTaskAssignment(req, { task });
      }
    });

    this.before("CREATE", ProcessTaskTeamMembers, async (req) => {
      if (!req.data.task_ID || !req.data.user_ID) {
        return req.reject(400, "Select a task and a team member");
      }

      const oTask = await this._getTask(req, req.data.task_ID);
      const oUser = await this._getUser(req, req.data.user_ID, Users);

      if (!oTask) {
        return req.reject(400, "Selected task was not found");
      }

      await this._rejectIfRequestLocked(req, oTask.request_ID);

      if (oTask.processorUser_ID || oTask.processorEmail || (!oTask.isTeamTask && oTask.processor)) {
        return req.reject(400, "Team members can only be added to unassigned team tasks");
      }

      if (!oUser) {
        return req.reject(400, "Selected team member was not found");
      }

      const oExisting = await cds.tx(req).run(
        SELECT.one.from(ProcessTaskTeamMembers).where({
          task_ID: req.data.task_ID,
          user_ID: req.data.user_ID
        })
      );

      if (oExisting) {
        return req.reject(409, "This user is already assigned as a team candidate for the task");
      }

      req.data.referenceNumber = await this._nextReferenceNumber(req, ProcessTaskTeamMembers, "TMB");
      req.data.displayName = this._userDisplayName(oUser);
      req.data.email = this._userEmail(oUser);

      await cds.tx(req).run(
        UPDATE(ProcessTasks, req.data.task_ID).set({ isTeamTask: true })
      );
    });

    this.before(["UPDATE", "DELETE"], ProcessTaskTeamMembers, async (req) => {
      const sMemberId = this._requestIdFromReq(req);
      const oMember = sMemberId
        ? await cds.tx(req).run(SELECT.one.from(ProcessTaskTeamMembers).where({ ID: sMemberId }))
        : null;

      if (!oMember) {
        return;
      }

      const oTask = await this._getTask(req, oMember.task_ID);
      await this._rejectIfRequestLocked(req, oTask?.request_ID);
    });

    this.before("UPDATE", ProcessTasks, async (req) => {
      const sTaskId = this._requestIdFromReq(req);
      const oExistingTask = sTaskId ? await this._getTask(req, sTaskId) : null;

      if (!oExistingTask) {
        return req.reject(404, "Selected task was not found");
      }
      if (oExistingTask.isLoaApproval) return req.reject(409, "Use the LoA approval actions to update approval tasks");
      await this._validateManualTaskLoaFields(req, oExistingTask);

      await this._rejectIfTaskAssignedToAnotherUser(req, oExistingTask, Users);
      await this._rejectIfParentRequestTerminal(req, oExistingTask.request_ID);
      if (['processorUser_ID', 'assignedUser_ID', 'processorTeam_ID'].some(field =>
        Object.hasOwn(req.data, field) && req.data[field] !== oExistingTask[field])) req.data.assignedAt = this._now();
      if (Object.hasOwn(req.data, "assignedUser_ID")) {
        const assignee = req.data.assignedUser_ID ? await this._getUser(req, req.data.assignedUser_ID, Users) : null;
        if (req.data.assignedUser_ID && !assignee) return req.reject(400, "Selected assignee was not found");
        req.data.assignedUserEmail = this._recordEmail(assignee?.email) || null;
      }

      if (!req.data.processorUser_ID) {
        return;
      }

      if (oExistingTask?.processorTeam_ID && !oExistingTask.processorUser_ID) {
        return req.reject(409, "A configured team task cannot be assigned through the Processor field; claim it from the team queue");
      }

      const oProcessor = await this._getUser(req, req.data.processorUser_ID, Users);

      if (!oProcessor) {
        return req.reject(400, "Selected processor was not found");
      }

      this._setProcessorSnapshot(req.data, oProcessor);
    });

    this.before("DELETE", ProcessTasks, async (req) => {
      const sTaskId = this._requestIdFromReq(req);
      const oTask = sTaskId ? await this._getTask(req, sTaskId) : null;

      if (this._isMandatoryTask(oTask)) {
        return req.reject(
          409,
          "Mandatory tasks cannot be deleted. If the task is not required, approve it and record the reason in the comments."
        );
      }

      await this._rejectIfTaskAssignedToAnotherUser(req, oTask, Users);
      await this._rejectIfParentRequestTerminal(req, oTask?.request_ID);
    });

    this.after("CREATE", ProcessTasks, async (task, req) => {
      if (!task.request_ID || !task.stepNo || task.status_code === TASK_STATUS.APPROVED) {
        return;
      }

      const request = await this._getRequest(req, task.request_ID);

      if (!request || this._isLockedRequest(request)) {
        return;
      }

      const steps = await this._getSteps(req, request.subProcessType_code);
      const step = steps.find((oStep) => Number(oStep.stepNo || 0) === Number(task.stepNo || 0));
      const oDeadline = step
        ? await this._calculateSlaDeadline(req, request.subProcessType_code, step.slaDays)
        : {};

      await cds.tx(req).run(
        UPDATE(ProcessRequests, task.request_ID).set({
          status_code: PROCESS_STATUS.IN_PROGRESS,
          currentStep: task.stepNo,
          dueDate: oDeadline.dueDate || request.dueDate,
          slaDueAt: oDeadline.slaDueAt || request.slaDueAt,
          slaCalendarCode: oDeadline.slaCalendarCode || request.slaCalendarCode,
          completedAt: null
        })
      );
    });

    this.before("CREATE", ProcessInvolvedParties, async (req) => {
      if (!req.data.request_ID || (!req.data.user_ID && !req.data.team_ID) || (req.data.user_ID && req.data.team_ID)) {
        return req.reject(400, "Select either an involved party or an involved party team");
      }

      const oRequest = await this._getRequest(req, req.data.request_ID);
      const oUser = req.data.user_ID ? await this._getUser(req, req.data.user_ID, Users) : null;

      if (!oRequest) {
        return req.reject(400, "Selected request was not found");
      }

      if (this._isLockedRequest(oRequest)) {
        return this._rejectLockedRequest(req);
      }

      if (req.data.user_ID && !oUser) {
        return req.reject(400, "Selected involved party was not found");
      }

      if (req.data.team_ID) {
        const oTeam = await this._getTeam(req, req.data.team_ID, Teams);
        if (!oTeam) return req.reject(400, "Selected involved party team was not found");
        req.data.teamName = oTeam.name;
      }

      const oExisting = await cds.tx(req).run(
        SELECT.one.from(ProcessInvolvedParties).where({
          request_ID: req.data.request_ID,
          user_ID: req.data.user_ID || null,
          team_ID: req.data.team_ID || null
        })
      );

      if (oExisting) {
        return req.reject(409, "This user is already an involved party for the request");
      }

      req.data.referenceNumber = await this._nextReferenceNumber(req, ProcessInvolvedParties, "PTY");
      if (oUser) {
        req.data.displayName = this._userDisplayName(oUser);
        req.data.email = oUser.email;
        req.data.department = oUser.department;
      } else {
        // A team belongs exclusively in the Processor Team column.
        req.data.displayName = null;
        req.data.email = null;
        req.data.department = null;
      }
    });

    this.before(["UPDATE", "DELETE"], ProcessInvolvedParties, async (req) => {
      await this._rejectIfInvolvedPartyRequestLocked(req);
    });

    this.before("CREATE", ProcessComments, async (req) => {
      await this._rejectIfRequestLocked(req, req.data.request_ID);
      req.data.referenceNumber = await this._nextReferenceNumber(req, ProcessComments, "CMT");
    });

    this.before(["UPDATE", "DELETE"], ProcessComments, async (req) => {
      await this._rejectIfCommentRequestLocked(req);
    });

    this.before("CREATE", ProcessAttachments, async (req) => {
      if (!req.data.request_ID || !String(req.data.filename || "").trim()) {
        return req.reject(400, "Select a request and provide an attachment filename");
      }

      const oRequest = await this._getRequest(req, req.data.request_ID);

      if (!oRequest) {
        return req.reject(400, "Selected request was not found");
      }

      await this._rejectIfAttachmentRequestLocked(req, { upload: true });
      req.data.referenceNumber ??= await this._nextReferenceNumber(req, ProcessAttachments, "ATT");
    });

    this.before(["UPDATE", "DELETE"], ProcessAttachments, async (req) => {
      await this._rejectIfAttachmentRequestLocked(req, { upload: this._isAttachmentContentUpload(req) });
    });

    this.before("UPDATE", ProcessAttachments, (req) => {
      if (
        Object.prototype.hasOwnProperty.call(req.data, "filename")
        && !String(req.data.filename || "").trim()
      ) {
        return req.reject(400, "Attachment filename is required");
      }
    });

    this.before("DELETE", ProcessAttachments, async (req) => {
      const sAttachmentId = this._requestIdFromReq(req);
      const oAttachment = sAttachmentId
        ? await cds.tx(req).run(
          SELECT.one.from(ProcessAttachments)
            .columns("request_ID")
            .where({ ID: sAttachmentId })
        )
        : null;

      if (!oAttachment?.request_ID) {
        return;
      }

      const oRequest = await cds.tx(req).run(
        SELECT.one.from(ProcessRequests)
          .columns("subProcessType_code")
          .where({ ID: oAttachment.request_ID })
      );

      if (oRequest?.subProcessType_code !== "FTK_FACTORING_PO_VALIDATION") {
        return;
      }

      const { count: iAttachmentCount = 0 } = await cds.tx(req).run(
        SELECT.one.from(ProcessAttachments)
          .columns("count(1) as count")
          .where({ request_ID: oAttachment.request_ID })
      ) || {};

      if (Number(iAttachmentCount) <= 1) {
        return req.reject(400, "At least one attachment is mandatory for FTK Factoring PO Validation");
      }
    });

    this.before(["CREATE", "UPDATE", "DELETE"], ProcessEmailMessages, (req) => {
      return req.reject(405, "Use the request email action to create or change email interface records");
    });

    this.before(["CREATE", "UPDATE", "DELETE"], ProcessEmailAttachments, (req) => {
      return req.reject(405, "Email attachment interface records are maintained by the request email action");
    });

    this.before("CREATE", ServiceDelegations, async (req) => {
      const oDelegation = req.data;
      const sCurrentUser = req.user?.id || "anonymous";
      const bCreatedOnBehalf = Boolean(
        oDelegation.delegatorUser_ID || oDelegation.delegator && oDelegation.delegator !== sCurrentUser
      );

      if (!oDelegation.delegateUser_ID) {
        return req.reject(400, "Select a delegate from the user list");
      }

      const oDelegate = await this._getUser(req, oDelegation.delegateUser_ID, Users);

      if (!oDelegate) {
        return req.reject(400, "Selected delegate was not found");
      }

      if (bCreatedOnBehalf && !oDelegation.delegatorUser_ID) {
        return req.reject(400, "Select the user on leave from the user list");
      }

      if (oDelegation.delegatorUser_ID) {
        const oDelegator = await this._getUser(req, oDelegation.delegatorUser_ID, Users);

        if (!oDelegator) {
          return req.reject(400, "Selected user on leave was not found");
        }

      } else {
        const oCurrentUser = await this._findUserByPrincipal(req, sCurrentUser, Users);
        oDelegation.delegatorUser_ID ||= oCurrentUser?.ID;
      }

      oDelegation.forwardNotifications ??= true;
      oDelegation.enabled ??= true;
      oDelegation.createdOnBehalf = bCreatedOnBehalf;

      if (bCreatedOnBehalf && !this._isAdministrator(req)) {
        return req.reject(403, "Only an administrator can create a delegation for another user");
      }

      if (!oDelegation.delegatorUser_ID || !oDelegation.delegateUser_ID || !oDelegation.startDate || !oDelegation.endDate) {
        return req.reject(400, "User, delegate, start date, and end date are required");
      }

      if (oDelegation.delegatorUser_ID === oDelegation.delegateUser_ID) {
        return req.reject(400, "A user cannot be assigned as their own delegate");
      }

      if (oDelegation.startDate > oDelegation.endDate) {
        return req.reject(400, "End date must be on or after start date");
      }

      delete oDelegation.delegator;
      delete oDelegation.delegate;
    });

    this.before("READ", ServiceDelegations, async (req) => {
      if (!this._isAdministrator(req)) {
        const oCurrentUser = await this._currentReservationUser(req, Users);
        req.query.where({ delegatorUser_ID: oCurrentUser?.ID || null });
      }
    });

    this.before("UPDATE", ServiceDelegations, (req) => {
      return req.reject(405, "Delete and recreate a delegation to change its details");
    });

    this.before("DELETE", ServiceDelegations, async (req) => {
      if (this._isAdministrator(req)) {
        return;
      }

      const oDelegation = await this.master.run(
        SELECT.one.from(Delegations).where({ ID: req.data.ID || req.params?.[0]?.ID })
      );
      const oCurrentUser = await this._currentReservationUser(req, Users);

      if (!oDelegation || oDelegation.delegator_ID !== oCurrentUser?.ID) {
        return req.reject(403, "Only the delegation owner or an administrator can delete this assignment");
      }
    });

    this.on(["READ", "CREATE", "UPDATE", "DELETE"], ServiceDelegations, (req) => {
      return this.master.run(req.query);
    });

    this.before("CREATE", ProcessHistory, async (req) => {
      await this._rejectIfRequestLocked(req, req.data.request_ID);
      req.data.referenceNumber = await this._nextReferenceNumber(req, ProcessHistory, "HIS");
    });

    this.before(["UPDATE", "DELETE"], ProcessHistory, async (req) => {
      const sHistoryId = this._requestIdFromReq(req);
      const oHistory = sHistoryId
        ? await cds.tx(req).run(SELECT.one.from(ProcessHistory).columns("request_ID").where({ ID: sHistoryId }))
        : null;

      await this._rejectIfRequestLocked(req, oHistory?.request_ID || req.data?.request_ID);
    });

    this.on("approveTask", async (req) => {
      const task = await this._getTask(req, req.data.taskId);
      if (task?.isLoaApproval) {
        return this._decideLoaApproval(req, task, "APPROVED", req.data.remarks, Users);
      }
      return this._approveTaskOnly(req, req.data.taskId, req.data.remarks, Users);
    });

    this.on("approveLoaRequest", async (req) => {
      const task = await this._getTask(req, req.data.taskId);
      return this._decideLoaApproval(req, task, "APPROVED", req.data.remarks, Users);
    });

    this.on("rejectLoaRequest", async (req) => {
      const task = await this._getTask(req, req.data.taskId);
      return this._decideLoaApproval(req, task, "REJECTED", req.data.remarks, Users);
    });

    this.on("analyzeGuidedTaskCompletion", async (req) => {
      const task = await this._getTask(req, req.data.taskId);

      if (!task) {
        return req.reject(404, `Task ${req.data.taskId} was not found`);
      }

      return this._analyzeGuidedStepCompletion(req, task.request_ID, task.stepNo, Users);
    });

    this.on("completeGuidedTask", async (req) => {
      const task = await this._getTask(req, req.data.taskId);

      if (!task) {
        return req.reject(404, `Task ${req.data.taskId} was not found`);
      }

      return this._completeGuidedStep(
        req,
        task.request_ID,
        task.stepNo,
        req.data.remarks,
        req.data.progressionMode || "continue",
        Users
      );
    });

    this.on("analyzeGuidedStepCompletion", async (req) => {
      return this._analyzeGuidedStepCompletion(req, req.data.requestId, req.data.stepNo, Users);
    });

    this.on("getRequestCreationLoaContext", async (req) => {
      return this._getRequestCreationLoaContext(req, req.data.subProcessTypeCode);
    });

    this.on("previewRequestCreationLoa", async (req) => {
      return this._buildRequestCreationLoaPreview(
        req,
        req.data.subProcessTypeCode,
        req.data.amount,
        req.data.requestingDivisionCode
      );
    });

    this.on("previewGuidedLoa", async (req) => {
      return this._previewGuidedLoa(
        req,
        req.data.requestId,
        req.data.stepNo,
        req.data.progressionMode || "continue",
        Users
      );
    });

    this.on("completeGuidedStep", async (req) => {
      return this._completeGuidedStep(
        req,
        req.data.requestId,
        req.data.stepNo,
        req.data.remarks,
        req.data.progressionMode || "continue",
        Users
      );
    });

    this.on("getGuidedProcessTasks", async (req) => {
      const requestId = req.data.requestId;
      const request = await this._getRequest(req, requestId);

      if (!request) {
        return req.reject(404, "Selected request was not found");
      }

      const oReservationUser = await this._currentReservationUser(req, Users);

      // if (request.reservedBy && !await this._canActForReservedRequest(req, request, oReservationUser)) {
      //   return req.reject(403, `Request is reserved by ${request.reservedBy} and cannot be accessed by another user`);
      // }

      return cds.tx(req).run(
        SELECT.from(this._dbProcessTasksEntity())
          .columns("ID", "stepNo", "status_code", "isMandatory", "isLoaApproval", "decision")
          .where({ request_ID: requestId })
      );
    });

    this.on("rejectTask", async (req) => {
      const { taskId, remarks } = req.data;
      const task = await this._getTask(req, taskId);

      if (!task) {
        return req.reject(404, `Task ${taskId} was not found`);
      }

      if (task.isLoaApproval) {
        return this._decideLoaApproval(req, task, "REJECTED", remarks, Users);
      }
      await this._rejectIfParentRequestTerminal(req, task.request_ID);

      await this._rejectIfTaskAssignedToAnotherUser(req, task, Users);

      const request = await this._getRequest(req, task.request_ID);

      if (this._isLockedRequest(request)) {
        return this._rejectLockedRequest(req);
      }

      await cds.tx(req).run([
        UPDATE(ProcessTasks, taskId).set({
          status_code: TASK_STATUS.REJECTED,
          decision: "REJECTED",
          remarks,
          completedAt: this._now()
        }),
        UPDATE(ProcessRequests, task.request_ID).set({
          status_code: PROCESS_STATUS.REJECTED,
          completedAt: this._now()
        })
      ]);

      await this._writeHistory(req, {
        requestId: task.request_ID,
        stepNo: task.stepNo,
        action: "REJECTED",
        actor: req.user?.id,
        oldStatus: request.status_code,
        newStatus: PROCESS_STATUS.REJECTED,
        remarks
      });
      await this._notifyRequestFinalStatus(req, task.request_ID, remarks);

      return true;
    });

    this.on("sendBack", async (req) => {
      const { taskId, remarks, targetStepNo, processorUserId  } = req.data;
      const task = await this._getTask(req, taskId);

      if (!task) {
        return req.reject(404, `Task ${taskId} was not found`);
      }

      if (task.status_code === TASK_STATUS.SENT_BACK) {
        return req.reject(409, "This task has already been sent back and cannot be sent back again");
      }

      await this._rejectIfTaskAssignedToAnotherUser(req, task, Users);

      const request = await this._getRequest(req, task.request_ID);

      if (request.status_code === PROCESS_STATUS.PENDING_APPROVAL || task.isLoaApproval) {
        return req.reject(409, "Use the LoA approval decision before sending this request back");
      }
      if (request.loaWorkflowMode === "GUIDED" && request.loaApprovalState === "APPROVED"
        && Number(targetStepNo) <= Number(request.loaStepNo)) {
        return req.reject(409, "An approved LoA step cannot be reopened; create a successor request for revised approval");
      }

      if (this._isLockedRequest(request)) {
        return this._rejectLockedRequest(req);
      }

      const steps = await this._getSteps(req, request.subProcessType_code);
      const taskStepNo = Number(task.stepNo || 0);
      const sendBackStepNo = Number(targetStepNo || 0);

      if (!sendBackStepNo || sendBackStepNo >= taskStepNo) {
        return req.reject(400, `Select a guided step before step ${taskStepNo} to send back this task`);
      }

      const sendBackStep = this._findStepByNo(steps, sendBackStepNo);

      if (!sendBackStep) {
        return req.reject(400, `Guided step ${sendBackStepNo} is not configured for this request type`);
      }

      
    let oAssignee = null;
      if (processorUserId) {
        oAssignee = await this._getUser(req, processorUserId, Users);
        if (!oAssignee) {
          return req.reject(400, "Select an active user to assign the sent back task to");
        }

        const sTargetTeamId = sendBackStep.processorTeam_ID

        // Enforce team membership only when a responsible team exists.
        // With no team, any active user can be selected.
        if (sTargetTeamId) {
          const aTeamIds = await this._activeTeamIdsForUser(oAssignee.ID);
          if (!aTeamIds.includes(sTargetTeamId)) {
            return req.reject(400, `The selected processor must be an active member of the team responsible for step ${sendBackStep.stepNo}`);
          }
        }
      }
      
      await cds.tx(req).run(
        UPDATE(ProcessTasks, taskId).set({
          status_code: TASK_STATUS.SENT_BACK,
          decision: "SENT_BACK",
          remarks,
          completedAt: this._now()
        })
      );

      await this._createTask(req, task.request_ID, sendBackStep, { request, assignToUser: oAssignee, notificationType: TASK_NOTIFICATION_TYPE.SENT_BACK });
      const oDeadline = await this._calculateSlaDeadline(req, request.subProcessType_code, sendBackStep.slaDays);

      await cds.tx(req).run(
        UPDATE(ProcessRequests, task.request_ID).set({
          status_code: PROCESS_STATUS.SENT_BACK,
          currentStep: sendBackStep.stepNo,
          ...oDeadline,
          completedAt: null
        })
      );

      await this._writeHistory(req, {
        requestId: task.request_ID,
        stepNo: sendBackStep.stepNo,
        action: "SENT_BACK",
        actor: req.user?.id,
        oldStatus: request.status_code,
        newStatus: PROCESS_STATUS.SENT_BACK,
        remarks: (sendBackStep.stepNo === task.stepNo
        ? (remarks || "")
        : `${remarks || ""} Sent back from step ${task.stepNo || ""} to step ${sendBackStep.stepNo}.`.trim())
        + (oAssignee ? ` Assigned to ${this._userDisplayName(oAssignee)}.` : "")
      });

      return true;
    });

    this.on("reserveRequest", async (req) => {
      const { requestId } = req.data;
      const request = await this._getRequest(req, requestId);

      if (!request) {
        return req.reject(404, `Process request ${requestId} was not found`);
      }

      if (request.status_code === PROCESS_STATUS.PENDING_APPROVAL) {
        return req.reject(409, "This request must be approved before it can be reserved");
      }

      if (this._isLockedRequest(request)) {
        return this._rejectLockedRequest(req);
      }

      if (request.reservedBy) {
        await this._rejectIfRequestReservedByAnotherUser(req, request, Users);
        return true;
      }

      const oReservationUser = await this._currentReservationUser(req, Users);
      const oCurrentUser = oReservationUser.user;

      if (!this._isAdministrator(req)) {
        const aTeamIds = await this._activeTeamIdsForUser(oCurrentUser?.ID, TeamMembers);
        if (!request.processorTeam_ID || !aTeamIds.includes(request.processorTeam_ID)) {
          return req.reject(403, "Only an active member of the request's processor team can reserve this request");
        }
      }

      const sReservedBy = oReservationUser.displayName;
      const sProcessorEmail = oReservationUser.email || null;

      await cds.tx(req).run(
        UPDATE(ProcessRequests, requestId).set({
          reservedByUser_ID: oCurrentUser?.ID || null,
          reservedByEmail: this._recordEmail(oCurrentUser?.email) || null,
          reservedBy: sReservedBy,
          reservedAt: this._now(),
          processorUser_ID: oCurrentUser?.ID || null,
          processor: sReservedBy,
          processorEmail: sProcessorEmail
        })
      );

      await this._writeHistory(req, {
        requestId,
        stepNo: request.currentStep || 0,
        action: "RESERVED",
        actor: req.user?.id,
        oldStatus: request.status_code,
        newStatus: request.status_code,
        remarks: `Request reserved by ${sReservedBy}`
      });

      return true;
    });

    this.on("assignRequestToUser", async (req) => {
      if (!this._isAdministrator(req)) {
        return req.reject(403, "Only an administrator can assign a request to another user");
      }

      const { requestId, userId } = req.data;
      const request = await this._getRequest(req, requestId);

      if (!request) {
        return req.reject(404, `Process request ${requestId} was not found`);
      }
      if (request.status_code === PROCESS_STATUS.PENDING_APPROVAL) {
        return req.reject(409, "This request must be approved before it can be assigned");
      }
      if (this._isLockedRequest(request)) {
        return this._rejectLockedRequest(req);
      }

      const oUser = await this._getUser(req, userId, Users);
      if (!oUser) {
        return req.reject(400, "Select an active user");
      }
      const oPrimaryTeam = await this._getPrimaryTeamForUser(req, oUser.ID, TeamMembers, Teams);

      const sDisplayName = this._userDisplayName(oUser);
      const sEmail = this._userEmail(oUser);
      const sPrimaryTeamName = oPrimaryTeam.name || oPrimaryTeam.teamCode;

      await cds.tx(req).run(
        UPDATE(ProcessRequests, requestId).set({
          reservedByUser_ID: oUser.ID,
          reservedByEmail: this._recordEmail(oUser.email) || null,
          reservedBy: sDisplayName,
          reservedAt: this._now(),
          processorUser_ID: oUser.ID,
          processor: sDisplayName,
          processorEmail: sEmail,
          processorTeam_ID: oPrimaryTeam.ID,
          processorTeamName: sPrimaryTeamName
        })
      );

      await this._writeHistory(req, {
        requestId,
        stepNo: request.currentStep || 0,
        action: "ASSIGNED_BY_ADMIN",
        actor: req.user?.id,
        oldStatus: request.status_code,
        newStatus: request.status_code,
        remarks: `Request assigned and reserved to ${sDisplayName}; processor team set to ${sPrimaryTeamName}`
      });

      return true;
    });

    // Manual request Change Status disabled.
//     this.on("updateRequestStatus", async (req) => {
//       const { requestId, statusCode } = req.data;
//       const request = await cds.tx(req).run(SELECT.one.from(ProcessRequests).where({ ID: requestId }).forUpdate());
//
//       if (!request) {
//         return req.reject(404, `Process request ${requestId} was not found`);
//       }
//
//       if (request.status_code === PROCESS_STATUS.PENDING_APPROVAL) {
//         return req.reject(409, "Use the LoA approval decision to move a pending request forward");
//       }
//
//       await this._rejectIfRequestReservedByAnotherUser(req, request, Users);
//
//       if (this._isLockedRequest(request)) {
//         return this._rejectLockedRequest(req);
//       }
//
//       if (!await this._isConfiguredStatus(req, ProcessStatus, statusCode)) {
//         return req.reject(400, "Select a valid request status");
//       }
//
//       if (request.status_code === statusCode) {
//         return true;
//       }
//       if (request.loaWorkflowMode === "GUIDED" && statusCode === PROCESS_STATUS.PENDING_APPROVAL) {
//         return req.reject(409, "LoA approval starts automatically when the configured guided step is reached");
//       }
//
//       if (statusCode === PROCESS_STATUS.COMPLETED) {
//         if (request.loaWorkflowMode === "GUIDED" && request.loaApprovalState !== "APPROVED") {
//           return req.reject(409, "Complete the configured LoA approval before completing this request");
//         }
//         const steps = await this._getSteps(req, request.subProcessType_code);
//         const incompleteStep = await this._findIncompleteGuidedStep(req, requestId, steps, {
//           includeClosingSteps: true,
//           allowTerminalTasks: true
//         });
//
//         if (incompleteStep) {
//           return req.reject(400, `Complete step ${incompleteStep.stepNo} - ${incompleteStep.stepName} and approve all its tasks before completing this request`);
//         }
//       }
//
//       await cds.tx(req).run(
//         UPDATE(ProcessRequests, requestId).set({ status_code: statusCode,
//           ...([PROCESS_STATUS.COMPLETED, PROCESS_STATUS.REJECTED].includes(statusCode) ? { completedAt: this._now() } : {}) })
//       );
//       if (statusCode === PROCESS_STATUS.COMPLETED) {
//         if (request.subProcessType_code === "NON_PO_CC_PAYMENT") {
//           return req.reject(409, "Credit Card Payment requests can only be completed through a settlement request");
//         }
//         await this._completePredecessorOnSettlement(req, request);
//       }
//
//       await this._writeHistory(req, {
//         requestId,
//         stepNo: request.currentStep || 0,
//         action: "STATUS_CHANGED",
//         actor: req.user?.id,
//         oldStatus: request.status_code,
//         newStatus: statusCode,
//         remarks: "Request status changed manually"
//       });
//       await this._notifyRequestFinalStatus(req, requestId, "Request status changed manually");
//
//       return true;
//     });
//
//
    this.on("updateTaskStatus", async (req) => {
      const { taskId, statusCode } = req.data;
      const task = await this._getTask(req, taskId);

      if (!task) {
        return req.reject(404, `Task ${taskId} was not found`);
      }

      if (task.isLoaApproval) {
        return req.reject(409, "Use Approve or Reject to complete an LoA approval task");
      }

      await this._rejectIfTaskAssignedToAnotherUser(req, task, Users);

      await this._rejectIfParentRequestTerminal(req, task.request_ID);

      if (!await this._isConfiguredStatus(req, TaskStatus, statusCode)) {
        return req.reject(400, "Select a valid task status");
      }

      if (task.status_code === statusCode) {
        return true;
      }

      await cds.tx(req).run(
        UPDATE(ProcessTasks, taskId).set({ status_code: statusCode,
          completedAt: [TASK_STATUS.APPROVED, TASK_STATUS.REJECTED].includes(statusCode) ? this._now() : null })
      );

      await this._writeHistory(req, {
        requestId: task.request_ID,
        stepNo: task.stepNo,
        action: "TASK_STATUS_CHANGED",
        actor: req.user?.id,
        oldStatus: task.status_code,
        newStatus: statusCode,
        remarks: `Task status changed manually: ${task.taskName || ""}`
      });

      return true;
    });

    this.on("assignRequestProcessor", async (req) => {
      const { requestId, processorUserId } = req.data;
      const request = await this._getRequest(req, requestId);

      if (!request) {
        return req.reject(404, `Process request ${requestId} was not found`);
      }

      await this._rejectIfRequestReservedByAnotherUser(req, request, Users);

      if (this._isLockedRequest(request)) {
        return this._rejectLockedRequest(req);
      }

      const oProcessor = await this._getUser(req, processorUserId, Users);

      if (!oProcessor) {
        return req.reject(400, "Select an active request processor");
      }

      const oCurrentUser = await this._currentReservationUser(req, Users);
      if (oCurrentUser.user.ID !== processorUserId) {
        return req.reject(403, "Only an administrator can assign a request to another user");
      }

      const sProcessor = this._userDisplayName(oProcessor);
      const sProcessorEmail = this._userEmail(oProcessor);

      if (request.processorUser_ID === processorUserId && request.processor === sProcessor && request.processorEmail === sProcessorEmail) {
        return true;
      }

      await cds.tx(req).run(
        UPDATE(ProcessRequests, requestId).set({
          processorUser_ID: processorUserId,
          processor: sProcessor,
          processorEmail: sProcessorEmail
        })
      );

      await this._writeHistory(req, {
        requestId,
        stepNo: request.currentStep || 0,
        action: "PROCESSOR_ASSIGNED",
        actor: req.user?.id,
        oldStatus: request.status_code,
        newStatus: request.status_code,
        remarks: `Request processor assigned: ${sProcessor}`
      });

      return true;
    });

    this.on("assignRequestTeam", async (req) => {
      const { requestId, teamId } = req.data;
      const request = await this._getRequest(req, requestId);

      if (!request) {
        return req.reject(404, `Process request ${requestId} was not found`);
      }

      await this._rejectIfRequestReservedByAnotherUser(req, request, Users);

      if (this._isLockedRequest(request)) {
        return this._rejectLockedRequest(req);
      }

      const oTeam = await this._getTeam(req, teamId, Teams);

      if (!oTeam) {
        return req.reject(400, "Select an active processor team");
      }

      const oPayload = {
        processorTeam_ID: oTeam.ID,
        processorTeamName: oTeam.name || oTeam.teamCode
      };

      await cds.tx(req).run(
        UPDATE(ProcessRequests, requestId).set(oPayload)
      );

      await this._writeHistory(req, {
        requestId,
        stepNo: request.currentStep || 0,
        action: "TEAM_ASSIGNED",
        actor: req.user?.id,
        oldStatus: request.status_code,
        newStatus: request.status_code,
        remarks: `Request team assigned: ${oTeam.name}`
      });

      // if (request.processorTeam_ID !== teamId) {
      //   await this._notifyTeamAssignment(req, {
      //     assignmentType: "PROCESS",
      //     request: { ...request, ...oPayload },
      //     teamId,
      //     teamName: oTeam.name
      //   });
      // }

      return true;
    });

    this.on("changeRequestTeamAndRelease", async (req) => {
      const { requestId, teamId } = req.data;
      const request = await cds.tx(req).run(
        SELECT.one.from(ProcessRequests).where({ ID: requestId }).forUpdate()
      );

      if (!request) {
        return req.reject(404, `Process request ${requestId} was not found`);
      }
      if (this._isLockedRequest(request)) {
        return this._rejectLockedRequest(req);
      }
      if (request.status_code === PROCESS_STATUS.PENDING_APPROVAL) {
        return req.reject(409, "A request awaiting LoA approval cannot be handed to another team");
      }
      if (!request.reservedBy || !request.processorUser_ID) {
        return req.reject(409, "Only a reserved request can be handed to another team");
      }

      const oReservationUser = await this._currentReservationUser(req, Users);
      if (!this._isReservedByCurrentUser(request, oReservationUser)
        || request.processorUser_ID !== oReservationUser.user?.ID) {
        return req.reject(403, "Only the person who reserved this request can change its processor team");
      }

      const oTeam = await this._getTeam(req, teamId, Teams);
      if (!oTeam) {
        return req.reject(400, "Select an active processor team");
      }
      if (request.processorTeam_ID === oTeam.ID) {
        return req.reject(409, "Select a different processor team to release this request");
      }

      const oTeamSnapshot = {
        processorTeam_ID: oTeam.ID,
        processorTeamName: oTeam.name || oTeam.teamCode
      };
      const oReleaseSnapshot = {
        ...oTeamSnapshot,
        processorUser_ID: null,
        processor: null,
        processorEmail: null,
        reservedByUser_ID: null,
        reservedByEmail: null,
        reservedBy: null,
        reservedAt: null
      };
      const tx = cds.tx(req);

      // Move open work at the current step to the destination team's queue as
      // well; otherwise an old individual assignment could strand the task.
      const aCurrentTasks = await tx.run(
        SELECT.from(ProcessTasks).where({
          request_ID: requestId,
          stepNo: request.currentStep || 0,
          status_code: { in: [TASK_STATUS.OPEN, TASK_STATUS.SENT_BACK] },
          isLoaApproval: false
        })
      );
      await tx.run(UPDATE(ProcessRequests, requestId).set(oReleaseSnapshot));

      for (const task of aCurrentTasks) {
        await tx.run(UPDATE(ProcessTasks, task.ID).set({
          assignedAt: this._now(),
          assignedUser_ID: null,
          assignedUserEmail: null,
          processorUser_ID: null,
          processorTeam_ID: oTeam.ID,
          processorTeamName: oTeam.name || oTeam.teamCode,
          assignedTo: null,
          processor: null,
          processorEmail: null,
          isTeamTask: true
        }));
        await tx.run(DELETE.from(ProcessTaskTeamMembers).where({ task_ID: task.ID }));
        await this._syncTaskTeamMembersFromTeam(req, task.ID, oTeam.ID, ProcessTaskTeamMembers, TeamMembers);
      }

      await this._writeHistory(req, {
        requestId,
        stepNo: request.currentStep || 0,
        action: "REQUEST_TEAM_CHANGED_AND_RELEASED",
        actor: req.user?.id,
        oldStatus: request.status_code,
        newStatus: request.status_code,
        remarks: `Request released from ${request.processorTeamName || "its previous team"} to ${oTeam.name || oTeam.teamCode}; it is available for reservation by that team`
      });

      // await this._notifyTeamAssignment(req, {
      //   assignmentType: "PROCESS",
      //   request: { ...request, ...oReleaseSnapshot },
      //   teamId: oTeam.ID,
      //   teamName: oTeam.name || oTeam.teamCode
      // });

      return true;
    });

    this.on("assignTaskProcessor", async (req) => {
      const { taskId, processorUserId } = req.data;
      const task = await this._getTask(req, taskId);

      if (!task) {
        return req.reject(404, `Task ${taskId} was not found`);
      }

      if (task.processorTeam_ID && !task.processorUser_ID) {
        return req.reject(409, "A configured team task cannot be assigned through the Processor field; claim it from the team queue");
      }

      await this._rejectIfTaskAssignedToAnotherUser(req, task, Users);

      await this._rejectIfParentRequestTerminal(req, task.request_ID);

      const oProcessor = await this._getUser(req, processorUserId, Users);

      if (!oProcessor) {
        return req.reject(400, "Select an active task processor");
      }

      const sProcessor = this._userDisplayName(oProcessor);
      const sProcessorEmail = this._userEmail(oProcessor);

      if (task.processorUser_ID === processorUserId && task.processor === sProcessor && task.processorEmail === sProcessorEmail) {
        return true;
      }

      await cds.tx(req).run(
        UPDATE(ProcessTasks, taskId).set({
          processorUser_ID: processorUserId,
          assignedAt: this._now(),
          processorTeam_ID: null,
          processorTeamName: null,
          isTeamTask: false,
          processor: sProcessor,
          processorEmail: sProcessorEmail
        })
      );
      await cds.tx(req).run(
        DELETE.from(ProcessTaskTeamMembers).where({ task_ID: taskId })
      );

      await this._writeHistory(req, {
        requestId: task.request_ID,
        stepNo: task.stepNo,
        action: "TASK_PROCESSOR_ASSIGNED",
        actor: req.user?.id,
        oldStatus: task.status_code,
        newStatus: task.status_code,
        remarks: `Task processor assigned: ${sProcessor}`
      });

      await this._notifyTaskAssignment(req, {
        task: {
          ...task,
          processorUser_ID: processorUserId,
          processorTeam_ID: null,
          processorTeamName: null,
          processor: sProcessor,
          processorEmail: sProcessorEmail
        }
      });

      return true;
    });

    this.on("assignTaskTeam", async (req) => {
      const { taskId, teamId } = req.data;
      const task = await this._getTask(req, taskId);

      if (!task) {
        return req.reject(404, `Task ${taskId} was not found`);
      }

      await this._rejectIfRequestLocked(req, task.request_ID);
      await this._rejectIfRequestReservedByAnotherUser(req, await this._getRequest(req, task.request_ID), Users);

      const oTeam = await this._getTeam(req, teamId, Teams);

      if (!oTeam) {
        return req.reject(400, "Select an active task team");
      }

      const oPayload = {
        isTeamTask: true,
        assignedAt: this._now(),
        assignedUser_ID: null,
        assignedUserEmail: null,
        processorUser_ID: null,
        assignedTo: null,
        processor: null,
        processorEmail: null
      };
      this._setTaskProcessorTeamSnapshot(oPayload, oTeam);

      await cds.tx(req).run(
        UPDATE(ProcessTasks, taskId).set(oPayload)
      );
      await this._syncTaskTeamMembersFromTeam(req, taskId, teamId, ProcessTaskTeamMembers, TeamMembers);

      await this._writeHistory(req, {
        requestId: task.request_ID,
        stepNo: task.stepNo,
        action: "TASK_TEAM_ASSIGNED",
        actor: req.user?.id,
        oldStatus: task.status_code,
        newStatus: task.status_code,
        remarks: `Task team assigned: ${oTeam.name}`
      });

      if (task.processorTeam_ID !== teamId) {
        await this._notifyTeamAssignment(req, {
          assignmentType: "TASK",
          task: { ...task, ...oPayload },
          teamId,
          teamName: oTeam.name
        });
      }

      return true;
    });

    this.on("assignTeamTaskToMe", async (req) => {
      const { taskId } = req.data;
      const task = await this._getTask(req, taskId);

      if (!task) {
        return req.reject(404, `Task ${taskId} was not found`);
      }

      const request = await this._getRequest(req, task.request_ID);

      if (this._isLockedRequest(request)) {
        return this._rejectLockedRequest(req);
      }

      if (!this._isOpenLikeTask(task)) {
        return req.reject(409, "Only open or sent-back team tasks can be assigned");
      }

      if (!this._isRequestReserved(request)) {
        return req.reject(409, "Reserve the request before assigning a team task");
      }

      const oReservationUser = await this._currentReservationUser(req, Users);
      const oCurrentUser = oReservationUser.user;

      if (!oCurrentUser) {
        return req.reject(403, "Your logged-in user must exist in the user table before a team task can be assigned");
      }

      if (task.processorUser_ID || task.processorEmail || (!task.isTeamTask && task.processor)) {
        if (this._isTaskAssignedToCurrentUser(task, oReservationUser)) {
          return true;
        }

        return req.reject(409, "This team task is already assigned to another user");
      }

      const bVisibleTeamTask = await this._isTeamTaskVisibleForUser(req, taskId, oReservationUser, TeamMembers);

      if (!bVisibleTeamTask) {
        return req.reject(403, "This team task is not available for your team membership");
      }

      await cds.tx(req).run(
        UPDATE(ProcessTasks, taskId).set({
          assignedUser_ID: oCurrentUser.ID,
          assignedUserEmail: this._recordEmail(oCurrentUser.email) || null,
          assignedAt: this._now(),
          processorUser_ID: oCurrentUser.ID,
          assignedTo: this._userDisplayName(oCurrentUser),
          processor: this._userDisplayName(oCurrentUser),
          processorEmail: this._userEmail(oCurrentUser)
        })
      );

      await this._writeHistory(req, {
        requestId: task.request_ID,
        stepNo: task.stepNo,
        action: "TEAM_TASK_ASSIGNED",
        actor: req.user?.id,
        oldStatus: task.status_code,
        newStatus: task.status_code,
        remarks: `Team task assigned to ${this._userDisplayName(oCurrentUser)}`
      });

      await this._notifyTaskAssignment(req, {
        task: {
          ...task,
          assignedUser_ID: oCurrentUser.ID,
          assignedUserEmail: this._recordEmail(oCurrentUser.email) || null,
          processorUser_ID: oCurrentUser.ID,
          assignedTo: this._userDisplayName(oCurrentUser),
          processor: this._userDisplayName(oCurrentUser),
          processorEmail: this._userEmail(oCurrentUser)
        }
      });

      return true;
    });

    this.on("notifyTaskProcessor", async (req) => {
      const oTask = await this._getTask(req, req.data.taskId);

      if (!oTask) {
        return req.reject(404, `Task ${req.data.taskId} was not found`);
      }

      await this._rejectIfRequestLocked(req, oTask.request_ID);

      const iRecipientCount = await this._notifyTaskAssignment(req, {
        task: oTask,
        failWhenUnassigned: true,
        recipientScope: "PROCESSOR",
        notificationType: TASK_NOTIFICATION_TYPE.REMINDER
      });

      return { recipientCount: iRecipientCount };
    });

    this.on("notifyTaskTeam", async (req) => {
      const oTask = await this._getTask(req, req.data.taskId);

      if (!oTask) {
        return req.reject(404, `Task ${req.data.taskId} was not found`);
      }

      await this._rejectIfRequestLocked(req, oTask.request_ID);

      const iRecipientCount = await this._notifyTaskAssignment(req, {
        task: oTask,
        failWhenUnassigned: true,
        recipientScope: "TEAM",
        notificationType: TASK_NOTIFICATION_TYPE.REMINDER
      });

      return { recipientCount: iRecipientCount };
    });

    this.on("getCurrentUserDetails", async (req) => {
      const oReservationUser = await this._currentReservationUser(req, Users);
      const oUser = oReservationUser.user;

      return {
        ID: oUser?.ID || null,
        displayName: oUser ? this._userDisplayName(oUser) : oReservationUser.displayName,
        email: oUser ? this._userEmail(oUser) : oReservationUser.email,
        userPrincipalName: oUser?.userPrincipalName || "",
        department: oUser?.department || "",
        userType: oUser?.userType || "INTERNAL"
      };
    });

    this.on("resolveNotificationRecipient", async (req) => {
      const sOriginalRecipient = req.data.userId;

      if (!sOriginalRecipient) {
        return req.reject(400, "Notification recipient is required");
      }

      return this._resolveDelegatedRecipient(req, sOriginalRecipient, Delegations);
    });

    this.on("resolveTaskNotificationRecipient", async (req) => {
      const task = await this._getTask(req, req.data.taskId);

      if (!task) {
        return req.reject(404, `Task ${req.data.taskId} was not found`);
      }

      if (!task.processorUser_ID) {
        return req.reject(400, "Please maintain an email first for the processor.");
      }

      const oProcessor = await this.master.run(
        SELECT.one.from(Users).where({ ID: task.processorUser_ID, isActive: true })
      );

      if (!oProcessor?.email) {
        return req.reject(400, "Please maintain an email first for the processor.");
      }

      return this._resolveDelegatedRecipient(req, oProcessor.email, Delegations);
    });

    this.on("resolveTaskTeamNotificationRecipients", async (req) => {
      const task = await this._getTask(req, req.data.taskId);

      if (!task) {
        return req.reject(404, `Task ${req.data.taskId} was not found`);
      }

      const aMembers = await cds.tx(req).run(
        SELECT.from(ProcessTaskTeamMembers).where({ task_ID: req.data.taskId })
      );

      const aEmails = [...new Set(aMembers
        .map((oMember) => oMember.email)
        .filter(Boolean))];

      if (!aEmails.length) {
        return req.reject(400, "Please maintain at least one team member email first.");
      }

      const aRecipients = [];
      let iDelegatedCount = 0;

      for (const sEmail of aEmails) {
        const oResolved = await this._resolveDelegatedRecipient(req, sEmail, Delegations);
        aRecipients.push(oResolved.recipient);

        if (oResolved.delegated) {
          iDelegatedCount += 1;
        }
      }

      await cds.tx(req).run(
        UPDATE(ProcessTaskTeamMembers)
          .set({ notifiedAt: this._now() })
          .where({ task_ID: req.data.taskId })
      );

      return {
        recipients: [...new Set(aRecipients)].join(","),
        recipientCount: aRecipients.length,
        delegatedCount: iDelegatedCount
      };
    });

    this.on("resolveInvolvedPartyNotificationRecipient", async (req) => {
      const oParty = await cds.tx(req).run(
        SELECT.one.from(ProcessInvolvedParties).where({ ID: req.data.partyId })
      );

      if (!oParty) {
        return req.reject(404, `Involved party ${req.data.partyId} was not found`);
      }

      const oUser = await this.master.run(
        SELECT.one.from(Users).where({ ID: oParty.user_ID, isActive: true })
      );

      if (!oUser?.email) {
        return req.reject(400, "Please maintain an email first for the involved party.");
      }

      return this._resolveDelegatedRecipient(req, oUser.email, Delegations);
    });

    this.on("resolveInvolvedPartyNotificationRecipients", async (req) => {
      const oParty = await cds.tx(req).run(
        SELECT.one.from(ProcessInvolvedParties).where({ ID: req.data.partyId })
      );
      if (!oParty) return req.reject(404, `Involved party ${req.data.partyId} was not found`);

      if (oParty.team_ID) {
        const aMemberships = await this.master.run(
          SELECT.from(TeamMembers).columns("user_ID").where({ team_ID: oParty.team_ID, isActive: true })
        );
        const aUserIds = [...new Set(aMemberships.map((membership) => membership.user_ID).filter(Boolean))];
        const aUsers = aUserIds.length ? await this.master.run(
          SELECT.from(Users).columns("email").where({ ID: { in: aUserIds }, isActive: true })
        ) : [];
        const aRecipients = [...new Set(aUsers.map((user) => user.email).filter(Boolean))];
        if (!aRecipients.length) return req.reject(400, "No active team member has an email address.");
        return { recipients: aRecipients.join(","), recipientCount: aRecipients.length };
      }

      const oUser = await this.master.run(SELECT.one.from(Users).where({ ID: oParty.user_ID, isActive: true }));
      if (!oUser?.email) return req.reject(400, "Please maintain an email first for the involved party.");
      const oRecipient = await this._resolveDelegatedRecipient(req, oUser.email, Delegations);
      return { recipients: oRecipient.recipient, recipientCount: 1 };
    });

    this.on("sendRequestEmail", async (req) => {
      const { requestId, toRecipients, ccRecipients, subject, body, attachmentIds } = req.data;
      const request = await this._getRequest(req, requestId);

      if (!request) {
        return req.reject(404, `Process request ${requestId} was not found`);
      }

      await this._rejectIfRequestReservedByAnotherUser(req, request, Users);

      const aToRecipients = this._parseEmailRecipients(toRecipients);
      const aCcRecipients = this._parseEmailRecipients(ccRecipients);

      this._rejectInvalidEmailRecipients(req, aToRecipients, "To");
      this._rejectInvalidEmailRecipients(req, aCcRecipients, "CC");

      if (!aToRecipients.length) {
        return req.reject(400, "At least one To recipient is required");
      }

      if (!body) {
        return req.reject(400, "Email body is required");
      }

      const aAttachmentIds = this._parseAttachmentIds(attachmentIds);
      const aAttachments = await this._getEmailAttachmentRows(req, requestId, aAttachmentIds, ProcessAttachments);
      const sEmailId = cds.utils.uuid();
      const sReferenceNumber = await this._nextReferenceNumber(req, ProcessEmailMessages, "EML");
      const sStatus = "QUEUED";

      await cds.tx(req).run(
        INSERT.into(ProcessEmailMessages).entries({
          ID: sEmailId,
          referenceNumber: sReferenceNumber,
          request_ID: requestId,
          toRecipients: aToRecipients.join(", "),
          ccRecipients: aCcRecipients.join(", "),
          subject: subject || `Flowmate request ${request.referenceNumber || ""}`.trim(),
          body,
          status: sStatus,
          interfaceSystem: "EMAIL",
          queuedAt: this._now()
        })
      );

      if (aAttachments.length) {
        await cds.tx(req).run(
          INSERT.into(ProcessEmailAttachments).entries(aAttachments.map((oAttachment) => ({
            ID: cds.utils.uuid(),
            referenceNumber: oAttachment.referenceNumber || null,
            emailMessage_ID: sEmailId,
            attachment_ID: oAttachment.ID,
            filename: oAttachment.filename,
            mimeType: oAttachment.mimeType
          })))
        );
      }

      await this._writeHistory(req, {
        requestId,
        stepNo: request.currentStep || 0,
        action: "EMAIL_QUEUED",
        actor: req.user?.id,
        oldStatus: request.status_code,
        newStatus: request.status_code,
        remarks: `Email queued to ${aToRecipients.join(", ")} with ${aAttachments.length} attachment(s)`
      });

      return {
        emailId: sEmailId,
        status: sStatus,
        attachmentCount: aAttachments.length
      };
    });

    this.on("runSlaBreachScan", async (req) => {
      return this._runSlaBreachScan(req);
    });
    this.on("recalculateOpenSlaDeadlines", async (req) => {
      if (!this._isAdministrator(req)) return req.reject(403, "Only an administrator can recalculate SLA deadlines");
      return this._recalculateOpenSlaDeadlines(req, req.data.calendarId);
    });
    this.on("getFlowmateCAConnectionStatus", async () => this._peerConnectionStatus({
      service: this.flowmateCA,
      entityName: "Requests",
      application: "Flowmate CA",
      endpoint: "flowmate-ca-api"
    }));

    this.on("getAribaBusinessPartners", async (req) => {
      try {
        const response = await executeHttpRequest(
          { destinationName: "RISE_QA_ARIBA" },
          {
            method: "GET",
            url: "/sap/opu/odata/sap/API_BUSINESS_PARTNER/A_BusinessPartner?$top=10&$select=BusinessPartner,BusinessPartnerCategory,BusinessPartnerGrouping,OrganizationBPName1&$format=json",
            headers: { accept: "application/json" },
            timeout: 30000
          }
        );

        const payload = response.data;
        const records = Array.isArray(payload?.d?.results)
          ? payload.d.results
          : Array.isArray(payload?.value)
            ? payload.value
            : null;

        if (!records) {
          cds.log("ariba-business-partner").error("SAP Business Partner API returned an unsupported response shape");
          return req.reject(502, "The SAP Business Partner service returned an unexpected response");
        }

        return records.slice(0, 10).map((record) => ({
          BusinessPartner: record.BusinessPartner,
          BusinessPartnerCategory: record.BusinessPartnerCategory,
          BusinessPartnerGrouping: record.BusinessPartnerGrouping,
          OrganizationBPName1: record.OrganizationBPName1
        }));
      } catch (error) {
        const status = Number(error.response?.status || error.statusCode || 0);
        cds.log("ariba-business-partner").error("Destination call to SAP Business Partner API failed", {
          status: status || undefined
        });

        if (status === 401 || status === 403) {
          return req.reject(502, `SAP Business Partner API rejected the destination authentication (HTTP ${status}). Check the RISE_QA_ARIBA destination credentials and SAP authorizations.`);
        }
        return req.reject(502, status
          ? `SAP Business Partner API call failed (HTTP ${status})`
          : "Could not connect to the SAP Business Partner service through the RISE_QA_ARIBA destination");
      }
    });

    this.on("getUserAdministrationCapabilities", (req) => ({
      canMaintainUsers: this._isAdministrator(req)
    }));

    this.on("getRequestReservationCounts", async (req) => {
      const oReservationUser = await this._currentReservationUser(req, Users);
      const qUnreserved = SELECT.one.from(ProcessRequests).columns("count(1) as count");
      const qReservedByMe = SELECT.one.from(ProcessRequests).columns("count(1) as count");

      if (!this._isAdministrator(req)) {
        const aTeamIds = await this._activeTeamIdsForUser(oReservationUser.user.ID, TeamMembers);
        if (!aTeamIds.length) {
          qUnreserved.where(this._alwaysFalsePredicate());
        } else {
          qUnreserved.where({ processorTeam_ID: { in: aTeamIds } });
        }
      }

      qReservedByMe.where(this._reservedRecordPredicate(oReservationUser));

      const [oUnreserved, oReserved] = await Promise.all([
        cds.tx(req).run(
          qUnreserved.where({ reservedBy: null }).where({ status_code: { "!=": PROCESS_STATUS.PENDING_APPROVAL } })
        ),
        cds.tx(req).run(qReservedByMe)
      ]);

      return {
        unreservedRequests: Number(oUnreserved?.count || oUnreserved?.COUNT || 0),
        reservedRequests: Number(oReserved?.count || oReserved?.COUNT || 0)
      };
    });

    this.on("getPendingApprovalCount", async (req) => {
      const oReservationUser = await this._currentReservationUser(req, Users);
      const aDelegatorIds = await this._activeDelegatorIds(req, oReservationUser.user.ID);
      const aAssignmentPredicates = this._taskAssignmentPredicates(oReservationUser, aDelegatorIds);
      if (!aAssignmentPredicates.length) return 0;
      const qCount = SELECT.one.from(ProcessTasks).columns("count(1) as count")
        .where({ xpr: aAssignmentPredicates })
        .where({ isLoaApproval: true, status_code: TASK_STATUS.OPEN });
      await this._filterTasksByRequestTeams({ user: req.user, query: qCount, reject: req.reject.bind(req) }, Users, TeamMembers);
      const oCount = await cds.tx(req).run(qCount);
      return Number(oCount?.count || oCount?.COUNT || 0);
    });

    this.on("getMyTaskCount", async (req) => {
      const oReservationUser = await this._currentReservationUser(req, Users);
      const aDelegatorIds = await this._activeDelegatorIds(req, oReservationUser.user.ID);
      const aAssignmentPredicates = this._taskAssignmentPredicates(oReservationUser, aDelegatorIds);

      if (!aAssignmentPredicates.length) {
        return 0;
      }

      const oTaskCount = await cds.tx(req).run(
        SELECT.one.from(ProcessTasks)
          .columns("count(1) as count")
          .where({ xpr: aAssignmentPredicates })
          .where({ isLoaApproval: false })
      );

      return Number(oTaskCount?.count || oTaskCount?.COUNT || 0);
    });

    this.on("getMyTeamTaskCount", async (req) => {
      const oReservationUser = await this._currentReservationUser(req, Users);
      const aMemberships = await this.master.run(
        SELECT.from(TeamMembers)
          .columns("team_ID")
          .where({ user_ID: oReservationUser.user.ID, isActive: true })
      );
      const aTeamIds = [...new Set(aMemberships.map((oMembership) => oMembership.team_ID).filter(Boolean))];

      if (!aTeamIds.length) {
        return 0;
      }

      const oTaskCount = await cds.tx(req).run(
        SELECT.one.from(ProcessTasks)
          .columns("count(1) as count")
          .where({ isTeamTask: true })
          .where([
            { ref: ["processorUser_ID"] }, "is", "null",
            "and", { ref: ["processorEmail"] }, "is", "null",
            "and", { ref: ["processorTeam_ID"] }, "in", { list: aTeamIds.map((sTeamId) => ({ val: sTeamId })) }
          ])
      );

      return Number(oTaskCount?.count || oTaskCount?.COUNT || 0);
    });

    this.on("getReportDashboard", async (req) => {
      return this._getReportDashboard(req, req.data.filter || {}, ProcessRequests, ProcessTasks, ProcessTypes, Users);
    });

    this.on("getReportDrilldown", async (req) => {
      return this._getReportDrilldown(req, req.data, Users);
    });

    this.on("exportReportDashboardPdf", async (req) => {
      const sDashboardKey = String(req.data.dashboardKey || "operational").toLowerCase();
      const aSupportedDashboards = ["overallsla", "averageprocessing", "operational", "sla", "teams", "trends", "users", "audit"];
      if (!aSupportedDashboards.includes(sDashboardKey)) {
        return req.reject(400, "Select a valid dashboard for PDF export");
      }
      const oDashboard = await this._getReportDashboard(
        req,
        req.data.filter || {},
        ProcessRequests,
        ProcessTasks,
        ProcessTypes,
        Users
      );
      const oRange = this._reportDateRange(req, req.data.filter?.fromDate, req.data.filter?.toDate);
      const aCharts = this._validatedReportChartSnapshots(req, sDashboardKey, req.data.charts);
      const oPdf = await this._renderReportDashboardPdf(sDashboardKey, oDashboard, oRange, aCharts);
      return {
        fileName: oPdf.fileName,
        mimeType: "application/pdf",
        content: oPdf.content.toString("base64")
      };
    });

    this.on("getApplicationCapabilities", (req) => ({
      isAdmin: this._isAdministrator(req),
      canMaintainUsers: this._isAdministrator(req),
      canDelegateOnBehalf: this._isAdministrator(req)
    }));

    return super.init();
  }

  _now() {
    return new Date().toISOString();
  }

  async _peerConnectionStatus({ service, entityName, application, endpoint }) {
    const checkedAt = this._now();
    try {
      const entity = service.entities[entityName];
      const rows = await service.run(SELECT.from(entity).columns("ID").limit(1));
      return {
        reachable: true,
        application,
        endpoint,
        sampleRecords: Array.isArray(rows) ? rows.length : (rows ? 1 : 0),
        checkedAt,
        message: `Authenticated connection to ${application} is ready`
      };
    } catch (error) {
      cds.log("peer-integration").warn(`${application} connection check failed`, error.message);
      return {
        reachable: false,
        application,
        endpoint,
        sampleRecords: 0,
        checkedAt,
        message: `Connection failed: ${error.message}`.slice(0, 500)
      };
    }
  }
  _rejectInvalidCurrencyForPaymentCategory(req, data = req.data) {
    if (!this._hasValue(data.currency_code)) {
      return;
    }

    if (data.paymentCategory_code === "LOCAL" && data.currency_code !== "LKR") {
      return req.reject(400, "Currency must be LKR when the payment category is Local");
    }

    if (data.paymentCategory_code === "FOREIGN" && data.currency_code === "LKR") {
      return req.reject(400, "Currency cannot be LKR when the payment category is Foreign");
    }
  }

  _hasValue(value) {
    return value !== null && value !== undefined && String(value).trim() !== "";
  }
  _isPoBasedNonAdvanceSubtype(sCode) {
    return [
      "PO_BEFORE_INVOICE_NON_ADV",
      "PO_BEFORE_INVOICE_NON_ADV_LIAB",
      "PO_AFTER_INVOICE_NON_ADV",
      "PO_AFTER_INVOICE_NON_ADV_LIAB"
    ].includes(sCode);
  }
  _isNonPoTaxLiabilitySubtype(sCode) {
    return [
      "NON_PO_TAX_LIAB_PAY_OTTP",
      "NON_PO_TAX_LIAB_PAY_PAYORDER"
    ].includes(sCode);
  }
   _isNonPoInterconnectRoamPaySubtype(sCode) {
    return [
        "NON_PO_INTERCONNECTION_PAY",
        "NON_PO_ROAMING_PAY"
    ].includes(sCode);
}
  _isSlaDeadlineBreached(request, today = new Date().toISOString().slice(0, 10)) {
    if (request?.slaDueAt) {
      const deadline = Date.parse(request.slaDueAt);
      return Number.isFinite(deadline) && deadline < Date.now();
    }
    return Boolean(request?.dueDate && String(request.dueDate).slice(0, 10) < today);
  }

  _validateWorkingHours(req, bHoliday = false) {
    const bWorking = req.data.isWorkingDay === true;
    const sStart = req.data.startTime;
    const sEnd = req.data.endTime;

    if (!bWorking && bHoliday) return;
    if (!bWorking) return;
    if (!sStart || !sEnd || this._timeToMinutes(sEnd) <= this._timeToMinutes(sStart)) {
      req.reject(400, "A working day must have an end time later than its start time");
    }
  }

  _timeToMinutes(value) {
    if (value && typeof value === "object" && Number.isFinite(value.ms)) {
      return Math.floor(value.ms / 60000);
    }
    const duration = /^PT(?:(\d+)H)?(?:(\d+)M)?/i.exec(String(value || ""));
    if (duration) {
      return (Number(duration[1] || 0) * 60) + Number(duration[2] || 0);
    }
    const [hours, minutes] = String(value || "00:00").split(":").map(Number);
    return (hours * 60) + minutes;
  }

  _zonedParts(date, timeZone) {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23"
    }).formatToParts(date).reduce((result, part) => {
      if (part.type !== "literal") result[part.type] = part.value;
      return result;
    }, {});
    return {
      date: `${parts.year}-${parts.month}-${parts.day}`,
      minutes: (Number(parts.hour) * 60) + Number(parts.minute),
      year: Number(parts.year), month: Number(parts.month), day: Number(parts.day)
    };
  }

  _zonedDateTimeToUtc(dateValue, timeValue, timeZone) {
    const [year, month, day] = String(dateValue).split("-").map(Number);
    const [hour, minute, second = 0] = String(timeValue || "00:00:00").split(":").map(Number);
    const desired = Date.UTC(year, month - 1, day, hour, minute, second);
    let guess = desired;

    for (let index = 0; index < 3; index += 1) {
      const actual = this._zonedParts(new Date(guess), timeZone);
      const actualAsUtc = Date.UTC(actual.year, actual.month - 1, actual.day, Math.floor(actual.minutes / 60), actual.minutes % 60, second);
      guess += desired - actualAsUtc;
    }
    return new Date(guess);
  }

  _addLocalDays(dateValue, days) {
    const date = new Date(`${dateValue}T00:00:00Z`);
    date.setUTCDate(date.getUTCDate() + days);
    return date.toISOString().slice(0, 10);
  }

  _isoDayOfWeek(dateValue) {
    const day = new Date(`${dateValue}T00:00:00Z`).getUTCDay();
    return day === 0 ? 7 : day;
  }

  async _workingCalendar(req, subProcessTypeCode) {
    const { WorkingCalendars, WorkingCalendarDays, WorkingCalendarHolidays, ProcessSubTypes } = this.entities;
    const tx = cds.tx(req);
    let calendarId;

    if (subProcessTypeCode) {
      const subType = await tx.run(
        SELECT.one.from(ProcessSubTypes).columns("workingCalendar_ID").where({ code: subProcessTypeCode })
      );
      calendarId = subType?.workingCalendar_ID;
    }

    const calendar = calendarId
      ? await tx.run(SELECT.one.from(WorkingCalendars).where({ ID: calendarId, isActive: true }))
      : await tx.run(SELECT.one.from(WorkingCalendars).where({ isDefault: true, isActive: true }));
    if (!calendar) return null;

    const [days, holidays] = await Promise.all([
      tx.run(SELECT.from(WorkingCalendarDays).where({ calendar_ID: calendar.ID })),
      tx.run(SELECT.from(WorkingCalendarHolidays).where({ calendar_ID: calendar.ID, isActive: true }))
    ]);
    return { ...calendar, days, holidays };
  }

  async _calculateSlaDeadline(req, subProcessTypeCode, slaDays = 0, startAt = new Date()) {
    const startedAt = new Date(startAt);
    const calendar = await this._workingCalendar(req, subProcessTypeCode);

    if (!calendar?.days?.some((day) => day.isWorkingDay)) {
      const fallback = new Date(startAt);
      fallback.setUTCDate(fallback.getUTCDate() + Number(slaDays || 0));
      return {
        dueDate: fallback.toISOString().slice(0, 10),
        slaStartedAt: startedAt.toISOString(),
        slaDueAt: fallback.toISOString(),
        slaCalendarCode: calendar?.code || null
      };
    }

    const timeZone = calendar.timeZone || "Asia/Colombo";
    const schedules = new Map(calendar.days.map((day) => [Number(day.dayOfWeek), day]));
    const holidays = new Map(calendar.holidays.map((holiday) => [String(holiday.holidayDate).slice(0, 10), holiday]));
    const normalWorkingMinutes = Math.max(...calendar.days
      .filter((day) => day.isWorkingDay)
      .map((day) => this._timeToMinutes(day.endTime) - this._timeToMinutes(day.startTime)));
    let remaining = Math.max(0, Number(slaDays || 0) * normalWorkingMinutes);
    let cursor = new Date(startAt);

    for (let guard = 0; guard < 3700; guard += 1) {
      const local = this._zonedParts(cursor, timeZone);
      const holiday = holidays.get(local.date);
      const weekly = schedules.get(this._isoDayOfWeek(local.date));
      const schedule = holiday
        ? (holiday.isWorkingDay ? holiday : null)
        : (weekly?.isWorkingDay ? weekly : null);

      if (schedule) {
        const startMinutes = this._timeToMinutes(schedule.startTime);
        const endMinutes = this._timeToMinutes(schedule.endTime);
        const effectiveMinutes = Math.max(local.minutes, startMinutes);

        if (effectiveMinutes < endMinutes) {
          const effectiveStart = this._zonedDateTimeToUtc(
            local.date,
            `${String(Math.floor(effectiveMinutes / 60)).padStart(2, "0")}:${String(effectiveMinutes % 60).padStart(2, "0")}:00`,
            timeZone
          );
          const available = endMinutes - effectiveMinutes;
          if (remaining <= available) {
            const dueAt = new Date(effectiveStart.getTime() + (remaining * 60000));
            return {
              dueDate: this._zonedParts(dueAt, timeZone).date,
              slaStartedAt: startedAt.toISOString(),
              slaDueAt: dueAt.toISOString(),
              slaCalendarCode: calendar.code
            };
          }
          remaining -= available;
        }
      }

      const nextDate = this._addLocalDays(local.date, 1);
      cursor = this._zonedDateTimeToUtc(nextDate, "00:00:00", timeZone);
    }
    throw new Error(`Unable to calculate SLA deadline for working calendar ${calendar.code}`);
  }

  async _recalculateOpenSlaDeadlines(req, calendarId) {
    const { ProcessRequests, ProcessStepConfig, ProcessSubTypes, WorkingCalendars } = this.entities;
    const tx = cds.tx(req);
    const calendar = calendarId
      ? await tx.run(SELECT.one.from(WorkingCalendars).columns("ID", "code", "isDefault").where({ ID: calendarId }))
      : null;
    if (calendarId && !calendar) return req.reject(404, "Working calendar was not found");

    const requests = await tx.run(
      SELECT.from(ProcessRequests).columns(
        "ID", "subProcessType_code", "currentStep", "slaStartedAt", "createdAt", "modifiedAt", "status_code"
      ).where([
        { ref: ["status_code"] }, "not in", {
          list: [PROCESS_STATUS.COMPLETED, PROCESS_STATUS.REJECTED].map((status) => ({ val: status }))
        }
      ])
    );
    let updated = 0;
    for (const request of requests) {
      if (calendar) {
        const subType = await tx.run(
          SELECT.one.from(ProcessSubTypes).columns("workingCalendar_ID").where({ code: request.subProcessType_code })
        );
        const effectiveCalendarId = subType?.workingCalendar_ID || (calendar.isDefault ? calendar.ID : null);
        if (effectiveCalendarId !== calendar.ID) continue;
      }
      const step = await tx.run(
        SELECT.one.from(ProcessStepConfig).columns("slaDays").where({
          subProcessType_code: request.subProcessType_code,
          stepNo: request.currentStep
        })
      );
      if (!step) continue;
      const startedAt = request.slaStartedAt || request.modifiedAt || request.createdAt || this._now();
      const deadline = await this._calculateSlaDeadline(req, request.subProcessType_code, step.slaDays, new Date(startedAt));
      await tx.run(UPDATE(ProcessRequests, request.ID).set(deadline));
      updated += 1;
    }
    return updated;
  }

  async _getReportDashboard(req, filter, ProcessRequests, ProcessTasks, ProcessTypes, Users) {
    const oCurrentUser = this._isAdministrator(req)
      ? null
      : await this._currentReservationUser(req, Users);
    const oRange = this._reportDateRange(req, filter.fromDate, filter.toDate);
    const qReportingScope = await this._i2pVisibleRequestIds(req);
    const qScopedRequests = SELECT.from(ProcessRequests).columns("ID");
    const fnApplyRequestFilters = (query) => {
      query.where([
        { ref: ["createdAt"] }, ">=", { val: oRange.fromDateTime },
        "and",
        { ref: ["createdAt"] }, "<=", { val: oRange.toDateTime }
      ]);
      query.where({ ID: { in: qReportingScope } });
      if (filter.currencyCode) query.where({ currency_code: filter.currencyCode });
      if (filter.taskFlow) query.where({ ID: { in: SELECT.from(cds.entities('flowmate.reporting').TaskFacts).columns('requestId').where({ taskFlow: filter.taskFlow }) } });
      if (filter.processTypeCode) {
        query.where({ processType_code: filter.processTypeCode });
      }
      if (filter.subProcessTypeCode) {
        query.where({ subProcessType_code: filter.subProcessTypeCode });
      }
      if (filter.statusCode) {
        query.where({ status_code: filter.statusCode });
      }
      return query;
    };

    fnApplyRequestFilters(qScopedRequests);
    const aRequests = await cds.tx(req).run(fnApplyRequestFilters(
      SELECT.from(ProcessRequests).columns(
        "ID", "createdAt", "completedAt", "dueDate", "slaDueAt", "status_code", "processType_code", "referenceNumber", "title"
      )
    ));
    const aProcessTypes = await cds.tx(req).run(SELECT.from(ProcessTypes).columns("code", "name"));
    const mProcessNames = new Map(aProcessTypes.map((oType) => [oType.code, oType.name || oType.code]));
    const sToday = new Date().toISOString().slice(0, 10);
    const mStatus = new Map();
    const mProcess = new Map();
    const mTrend = new Map();
    let iCompleted = 0;
    let iOpen = 0;
    let iOverdue = 0;
    let iSlaEligible = 0;
    let iSlaMet = 0;

    aRequests.forEach((oRequest) => {
      const sStatus = oRequest.status_code || "UNSPECIFIED";
      const sProcess = oRequest.processType_code || "UNSPECIFIED";
      const sPeriod = String(oRequest.createdAt || "").slice(0, 7);
      const bCompleted = sStatus === PROCESS_STATUS.COMPLETED;
      const bClosed = bCompleted || sStatus === PROCESS_STATUS.REJECTED;
      const bOverdue = !bClosed && this._isSlaDeadlineBreached(oRequest, sToday);

      mStatus.set(sStatus, (mStatus.get(sStatus) || 0) + 1);
      mProcess.set(sProcess, (mProcess.get(sProcess) || 0) + 1);
      if (sPeriod) {
        mTrend.set(sPeriod, (mTrend.get(sPeriod) || 0) + 1);
      }
      iCompleted += bCompleted ? 1 : 0;
      iOpen += bClosed ? 0 : 1;
      iOverdue += bOverdue ? 1 : 0;
      if ((oRequest.slaDueAt || oRequest.dueDate) && (bClosed || bOverdue)) {
        iSlaEligible += 1;
        const sCompletedAt = oRequest.completedAt || new Date().toISOString();
        const bMet = oRequest.slaDueAt
          ? Date.parse(sCompletedAt) <= Date.parse(oRequest.slaDueAt)
          : String(sCompletedAt).slice(0, 10) <= oRequest.dueDate;
        iSlaMet += bMet ? 1 : 0;
      }
    });

    const aTeamRows = await cds.tx(req).run(
      SELECT.from(ProcessTasks)
        .columns("processorTeam_ID", "processorTeamName", "count(1) as count")
        .where({ request_ID: { in: qScopedRequests } })
        .where([
          { ref: ["status_code"] }, "not in", {
            list: [TASK_STATUS.APPROVED, TASK_STATUS.REJECTED].map((sStatus) => ({ val: sStatus }))
          }
        ])
        .groupBy("processorTeam_ID", "processorTeamName")
    );
    const { query: qBreachedTasks } = await this._i2pFilteredQuery(req, 'TaskFacts', filter);
    const aOverdueTaskRows = await cds.tx(req).run(qBreachedTasks.where({
      slaResult: 'SLA_EXCEEDED', isCurrentStep: true, taskStatus: { in: ['OPEN', 'SENT_BACK'] },
      requestStatus: { not: { in: ['COMPLETED', 'REJECTED', 'CANCELLED', 'SUSPENDED'] } }
    }).orderBy('slaDueAt', 'ID').limit(50));
    const [aUserActivityRows, aAuditActivityRows] = await Promise.all([
      cds.tx(req).run(
        SELECT.from(this.entities.ProcessHistory)
          .columns("actor", "count(1) as count")
          .where({ request_ID: { in: qScopedRequests } })
          .groupBy("actor")
      ),
      cds.tx(req).run(
        SELECT.from(this.entities.ProcessHistory)
          .columns("action", "count(1) as count")
          .where({ request_ID: { in: qScopedRequests } })
          .groupBy("action")
      )
    ]);
    const mRequests = new Map(aRequests.map((oRequest) => [oRequest.ID, oRequest]));
    const fnBreakdown = (mValues, fnLabel = (sKey) => this._reportLabel(sKey)) => [...mValues.entries()]
      .map(([sKey, iCount]) => ({ code: sKey, label: fnLabel(sKey), count: iCount }))
      .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));

    const oOverallSla = await this._getOverallSlaMetrics(req, filter, oRange, oCurrentUser);
    const oAverageProcessing = await this._getAverageProcessingMetrics(req, filter, oRange, oCurrentUser);

    return {
      totalRequests: aRequests.length,
      openRequests: iOpen,
      completedRequests: iCompleted,
      overdueRequests: iOverdue,
      slaCompliancePercent: iSlaEligible ? Number(((iSlaMet / iSlaEligible) * 100).toFixed(2)) : 100,
      statusBreakdown: fnBreakdown(mStatus),
      processBreakdown: fnBreakdown(mProcess, (sKey) => mProcessNames.get(sKey) || this._reportLabel(sKey)),
      monthlyTrend: [...mTrend.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([sPeriod, iCount]) => ({
        period: sPeriod,
        label: new Intl.DateTimeFormat("en", { month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(`${sPeriod}-01T00:00:00Z`)),
        count: iCount
      })),
      teamWorkload: aTeamRows.map((oRow) => ({
        code: oRow.processorTeam_ID || "UNASSIGNED",
        label: oRow.processorTeamName || "Unassigned",
        count: Number(oRow.count || oRow.COUNT || 0)
      })).sort((a, b) => b.count - a.count),
      userActivity: aUserActivityRows.map((oRow) => ({
        code: oRow.actor || "SYSTEM",
        label: oRow.actor || "System",
        count: Number(oRow.count || oRow.COUNT || 0)
      })).sort((a, b) => b.count - a.count),
      auditActivity: aAuditActivityRows.map((oRow) => ({
        code: oRow.action || "UNSPECIFIED",
        label: this._reportLabel(oRow.action),
        count: Number(oRow.count || oRow.COUNT || 0)
      })).sort((a, b) => b.count - a.count),
      overdueTasks: aOverdueTaskRows.map((oTask) => {
        const oRequest = mRequests.get(oTask.requestId) || {};
        const sDeadline = oTask.slaDueAt;
        const iOverdueDays = sDeadline
          ? Math.max(0, Math.floor((Date.now() - Date.parse(sDeadline)) / 86400000))
          : 0;
        return {
          ID: oTask.ID,
          referenceNumber: oTask.taskReference,
          taskName: oTask.taskFlow,
          requestId: oTask.requestId,
          requestNumber: oRequest.referenceNumber,
          requestTitle: oRequest.title,
          teamName: oTask.teamName || "Unassigned",
          dueDate: String(oTask.slaDueAt).slice(0, 10),
          overdueDays: iOverdueDays,
          statusCode: oTask.taskStatus
        };
      }).sort((a, b) => b.overdueDays - a.overdueDays),
      ...oOverallSla,
      ...oAverageProcessing
    };
  }

  async _getOverallSlaMetrics(req, filter, oRange, oCurrentUser) {
    const OverallSlaReport = cds.entities("flowmate.db").OverallSlaReport;
    const qMetrics = SELECT.from(OverallSlaReport)
      .columns(
        "mainFlowCode", "mainFlowName", "subFlowCode", "subFlowName", "slaResult", "currencyCode",
        "count(ID) as volume", "sum(amount) as value"
      )
      .where([
        { ref: ["reportingDate"] }, ">=", { val: oRange.fromDateTime },
        "and",
        { ref: ["reportingDate"] }, "<=", { val: oRange.toDateTime }
      ])
      .groupBy("mainFlowCode", "mainFlowName", "subFlowCode", "subFlowName", "slaResult", "currencyCode");

    qMetrics.where({ ID: { in: await this._i2pVisibleRequestIds(req) } });
    this._applyI2pDashboardDimensions(qMetrics, filter);
    if (filter.processTypeCode) {
      qMetrics.where({ mainFlowCode: filter.processTypeCode });
    }
    if (filter.subProcessTypeCode) {
      qMetrics.where({ subFlowCode: filter.subProcessTypeCode });
    }
    if (filter.statusCode) {
      qMetrics.where({ statusCode: filter.statusCode });
    }

    const aRows = await cds.tx(req).run(qMetrics);
    const currencies = new Set(aRows.map(row => row.currencyCode || 'Unspecified'));
    const mixedCurrencies = currencies.size > 1;
    const fnAccumulator = (mainFlowCode = null, mainFlowName = null, subFlowCode = null, subFlowName = null) => ({
      mainFlowCode,
      mainFlowName: mainFlowName || this._reportLabel(mainFlowCode),
      subFlowCode,
      subFlowName: subFlowCode ? (subFlowName || this._reportLabel(subFlowCode)) : null,
      volume: 0,
      value: 0,
      withinSlaVolume: 0,
      withinSlaValue: 0,
      exceededSlaVolume: 0,
      exceededSlaValue: 0
    });
    const oOverall = fnAccumulator();
    const mMainFlows = new Map();
    const mSubFlows = new Map();
    const fnAdd = (oTarget, sResult, iVolume, fValue) => {
      oTarget.volume += iVolume;
      oTarget.value += fValue;
      if (sResult === "WITHIN_SLA") {
        oTarget.withinSlaVolume += iVolume;
        oTarget.withinSlaValue += fValue;
      } else if (sResult === "SLA_EXCEEDED") {
        oTarget.exceededSlaVolume += iVolume;
        oTarget.exceededSlaValue += fValue;
      }
    };

    aRows.forEach((oRow) => {
      const sMainCode = oRow.mainFlowCode || "UNSPECIFIED";
      const sSubCode = oRow.subFlowCode || "UNSPECIFIED";
      const sMainKey = sMainCode;
      const sSubKey = `${sMainCode}\u0000${sSubCode}`;
      const iVolume = Number(oRow.volume || oRow.VOLUME || 0);
      const fValue = Number(oRow.value || oRow.VALUE || 0);
      const sResult = oRow.slaResult;
      if (!mMainFlows.has(sMainKey)) {
        mMainFlows.set(sMainKey, fnAccumulator(sMainCode, oRow.mainFlowName));
      }
      if (!mSubFlows.has(sSubKey)) {
        mSubFlows.set(sSubKey, fnAccumulator(sMainCode, oRow.mainFlowName, sSubCode, oRow.subFlowName));
      }
      fnAdd(oOverall, sResult, iVolume, fValue);
      fnAdd(mMainFlows.get(sMainKey), sResult, iVolume, fValue);
      fnAdd(mSubFlows.get(sSubKey), sResult, iVolume, fValue);
    });

    const fnFinalize = (oMetric) => ({
      ...oMetric,
      value: mixedCurrencies ? null : Number(oMetric.value.toFixed(2)),
      withinSlaValue: mixedCurrencies ? null : Number(oMetric.withinSlaValue.toFixed(2)),
      exceededSlaValue: mixedCurrencies ? null : Number(oMetric.exceededSlaValue.toFixed(2)),
      withinSlaPercent: oMetric.volume ? Number(((oMetric.withinSlaVolume / oMetric.volume) * 100).toFixed(2)) : 0,
      exceededSlaPercent: oMetric.volume ? Number(((oMetric.exceededSlaVolume / oMetric.volume) * 100).toFixed(2)) : 0
    });
    const oTotals = fnFinalize(oOverall);
    const fnSort = (a, b) => b.volume - a.volume || a.mainFlowName.localeCompare(b.mainFlowName)
      || String(a.subFlowName || "").localeCompare(String(b.subFlowName || ""));

    return {
      valueCurrencyNotice: mixedCurrencies ? 'Select one currency to display financial values. Request volumes include all selected currencies.' : '',
      overallSlaVolume: oTotals.volume,
      overallSlaValue: oTotals.value,
      overallWithinVolume: oTotals.withinSlaVolume,
      overallWithinValue: oTotals.withinSlaValue,
      overallWithinPercent: oTotals.withinSlaPercent,
      overallExceededVolume: oTotals.exceededSlaVolume,
      overallExceededValue: oTotals.exceededSlaValue,
      overallExceededPercent: oTotals.exceededSlaPercent,
      mainFlowSlaMetrics: [...mMainFlows.values()].map(fnFinalize).sort(fnSort),
      subFlowSlaMetrics: [...mSubFlows.values()].map(fnFinalize).sort(fnSort)
    };
  }

  async _getAverageProcessingMetrics(req, filter, oRange, oCurrentUser) {
    const AverageProcessingDaysReport = cds.entities("flowmate.db").AverageProcessingDaysReport;
    const qMetrics = SELECT.from(AverageProcessingDaysReport)
      .columns(
        "mainFlowCode", "mainFlowName", "subFlowCode", "subFlowName",
        "count(ID) as completedVolume", "sum(processingDays) as totalProcessingDays"
      )
      .where([
        { ref: ["reportingDate"] }, ">=", { val: oRange.fromDateTime },
        "and",
        { ref: ["reportingDate"] }, "<=", { val: oRange.toDateTime }
      ])
      .groupBy("mainFlowCode", "mainFlowName", "subFlowCode", "subFlowName");

    qMetrics.where({ ID: { in: await this._i2pVisibleRequestIds(req) } });
    this._applyI2pDashboardDimensions(qMetrics, filter);
    if (filter.processTypeCode) {
      qMetrics.where({ mainFlowCode: filter.processTypeCode });
    }
    if (filter.subProcessTypeCode) {
      qMetrics.where({ subFlowCode: filter.subProcessTypeCode });
    }
    const aRows = await cds.tx(req).run(qMetrics);
    const fnAccumulator = (mainFlowCode = null, mainFlowName = null, subFlowCode = null, subFlowName = null) => ({
      mainFlowCode,
      mainFlowName: mainFlowName || this._reportLabel(mainFlowCode),
      subFlowCode,
      subFlowName: subFlowCode ? (subFlowName || this._reportLabel(subFlowCode)) : null,
      completedVolume: 0,
      totalProcessingDays: 0
    });
    const oOverall = fnAccumulator();
    const mMainFlows = new Map();
    const mSubFlows = new Map();
    const fnAdd = (oTarget, iVolume, fDays) => {
      oTarget.completedVolume += iVolume;
      oTarget.totalProcessingDays += fDays;
    };

    aRows.forEach((oRow) => {
      const sMainCode = oRow.mainFlowCode || "UNSPECIFIED";
      const sSubCode = oRow.subFlowCode || "UNSPECIFIED";
      const sSubKey = `${sMainCode}\u0000${sSubCode}`;
      const iVolume = Number(oRow.completedVolume || oRow.COMPLETEDVOLUME || 0);
      const fDays = Number(oRow.totalProcessingDays || oRow.TOTALPROCESSINGDAYS || 0);
      if (!mMainFlows.has(sMainCode)) {
        mMainFlows.set(sMainCode, fnAccumulator(sMainCode, oRow.mainFlowName));
      }
      if (!mSubFlows.has(sSubKey)) {
        mSubFlows.set(sSubKey, fnAccumulator(sMainCode, oRow.mainFlowName, sSubCode, oRow.subFlowName));
      }
      fnAdd(oOverall, iVolume, fDays);
      fnAdd(mMainFlows.get(sMainCode), iVolume, fDays);
      fnAdd(mSubFlows.get(sSubKey), iVolume, fDays);
    });

    const fnFinalize = (oMetric) => ({
      mainFlowCode: oMetric.mainFlowCode,
      mainFlowName: oMetric.mainFlowName,
      subFlowCode: oMetric.subFlowCode,
      subFlowName: oMetric.subFlowName,
      completedVolume: oMetric.completedVolume,
      averageProcessingDays: oMetric.completedVolume
        ? Number((oMetric.totalProcessingDays / oMetric.completedVolume).toFixed(2))
        : 0
    });
    const fnSort = (a, b) => b.averageProcessingDays - a.averageProcessingDays
      || a.mainFlowName.localeCompare(b.mainFlowName)
      || String(a.subFlowName || "").localeCompare(String(b.subFlowName || ""));

    return {
      completedProcessingVolume: oOverall.completedVolume,
      overallAverageProcessingDays: oOverall.completedVolume
        ? Number((oOverall.totalProcessingDays / oOverall.completedVolume).toFixed(2))
        : 0,
      mainFlowProcessingMetrics: [...mMainFlows.values()].map(fnFinalize).sort(fnSort),
      subFlowProcessingMetrics: [...mSubFlows.values()].map(fnFinalize).sort(fnSort)
    };
  }

  async _getReportDrilldown(req, data, Users) {
    const sDashboardKey = String(data.dashboardKey || "").toLowerCase();
    const sMetricKey = String(data.metricKey || "");
    const mAllowedMetrics = {
      overallsla: new Set(["totalVolume", "totalValue", "withinSla", "exceededSla"]),
      averageprocessing: new Set(["averageProcessing", "completedVolume"])
    };
    if (!mAllowedMetrics[sDashboardKey]?.has(sMetricKey)) {
      return req.reject(400, "Select a valid dashboard tile for drill-down");
    }

    const iPage = Math.max(1, Number.parseInt(data.page, 10) || 1);
    const iPageSize = Math.min(100, Math.max(10, Number.parseInt(data.pageSize, 10) || 25));
    const iOffset = (iPage - 1) * iPageSize;
    const oRange = this._reportDateRange(req, data.filter?.fromDate, data.filter?.toDate);
    const oCurrentUser = this._isAdministrator(req) ? null : await this._currentReservationUser(req, Users);
    const qReportingScope = await this._i2pVisibleRequestIds(req);
    const bAverageProcessing = sDashboardKey === "averageprocessing";
    const ReportEntity = bAverageProcessing
      ? cds.entities("flowmate.db").AverageProcessingDaysReport
      : cds.entities("flowmate.db").OverallSlaReport;

    const fnApplyFilters = (query) => {
      query.where([
        { ref: ["reportingDate"] }, ">=", { val: oRange.fromDateTime },
        "and",
        { ref: ["reportingDate"] }, "<=", { val: oRange.toDateTime }
      ]);
      query.where({ ID: { in: qReportingScope } });
      this._applyI2pDashboardDimensions(query, data.filter || {});
      if (data.filter?.processTypeCode) query.where({ mainFlowCode: data.filter.processTypeCode });
      if (data.filter?.subProcessTypeCode) query.where({ subFlowCode: data.filter.subProcessTypeCode });
      if (!bAverageProcessing && data.filter?.statusCode) query.where({ statusCode: data.filter.statusCode });
      if (sMetricKey === "withinSla") query.where({ slaResult: "WITHIN_SLA" });
      if (sMetricKey === "exceededSla") query.where({ slaResult: "SLA_EXCEEDED" });
      return query;
    };

    const qCount = fnApplyFilters(SELECT.one.from(ReportEntity).columns("count(ID) as count"));
    const aColumns = bAverageProcessing
      ? ["ID", "requestReference", "requestTitle", "mainFlowName", "subFlowName", "statusCode", "createdAt", "completedAt", "processingDays"]
      : ["ID", "requestReference", "requestTitle", "mainFlowName", "subFlowName", "amount", "statusCode", "reportingDate", "completedAt", "slaDueAt", "slaResult"];
    const qRows = fnApplyFilters(SELECT.from(ReportEntity).columns(...aColumns))
      .orderBy({ ref: ["reportingDate"], sort: "desc" })
      .limit(iPageSize, iOffset);
    const [oCount, aRows] = await Promise.all([
      cds.tx(req).run(qCount),
      cds.tx(req).run(qRows)
    ]);

    return {
      total: Number(oCount?.count || oCount?.COUNT || 0),
      page: iPage,
      pageSize: iPageSize,
      rows: aRows.map((oRow) => ({
        ID: oRow.ID,
        requestReference: oRow.requestReference,
        requestTitle: oRow.requestTitle,
        mainFlowName: oRow.mainFlowName || this._reportLabel(oRow.mainFlowCode),
        subFlowName: oRow.subFlowName || this._reportLabel(oRow.subFlowCode),
        amount: oRow.amount == null ? null : Number(oRow.amount),
        statusCode: oRow.statusCode,
        createdAt: bAverageProcessing ? oRow.createdAt : oRow.reportingDate,
        completedAt: oRow.completedAt,
        slaDueAt: oRow.slaDueAt,
        slaResult: oRow.slaResult,
        processingDays: oRow.processingDays == null ? null : Number(Number(oRow.processingDays).toFixed(2))
      }))
    };
  }

  _validatedReportChartSnapshots(req, sDashboardKey, charts) {
    const mAllowedChartKeys = {
      overallsla: new Set(["overallSlaVolume", "overallSlaValue"]),
      averageprocessing: new Set(["averageProcessing"]),
      operational: new Set(["statusBreakdown", "processBreakdown"]),
      sla: new Set(),
      teams: new Set(["teamWorkload"]),
      trends: new Set(["monthlyTrend", "processBreakdown"]),
      users: new Set(["userActivity"]),
      audit: new Set(["auditActivity"]),
      i2p: new Set(["i2pReportChart"])
    };
    const aCharts = Array.isArray(charts) ? charts : [];
    if (aCharts.length > 4) {
      return req.reject(400, "A maximum of four dashboard charts can be exported at once");
    }
    const oAllowedKeys = mAllowedChartKeys[sDashboardKey];
    return aCharts.map((oChart) => {
      const sKey = String(oChart?.chartKey || "");
      const sTitle = String(oChart?.title || "").trim().slice(0, 150);
      const sSvg = String(oChart?.svg || "");
      if (!oAllowedKeys.has(sKey)) {
        return req.reject(400, `Chart ${sKey || "without a key"} is not valid for this dashboard`);
      }
      if (!sSvg.trim().startsWith("<svg") || sSvg.length > 1500000) {
        return req.reject(400, `Chart ${sKey} contains invalid or excessive SVG content`);
      }
      return { chartKey: sKey, title: sTitle || this._reportLabel(sKey), svg: this._sanitizeReportChartSvg(sSvg) };
    });
  }

  _sanitizeReportChartSvg(svg) {
    return svg
      .replace(/<script\b[^>]*>[\s\S]*?<\/script\s*>/gi, "")
      .replace(/<foreignObject\b[^>]*>[\s\S]*?<\/foreignObject\s*>/gi, "")
      .replace(/\s+on[a-z]+\s*=\s*("[^"]*"|'[^']*')/gi, "")
      .replace(/\s+(?:href|xlink:href)\s*=\s*("|')(?!(?:#|data:image\/))[^"']*\1/gi, "");
  }

  _renderReportDashboardPdf(sDashboardKey, oData, oRange, aCharts = []) {
    const mTitles = {
      overallsla: "Overall SLA Dashboard",
      averageprocessing: "Average Processing Days",
      operational: "Operational Overview",
      sla: "SLA & Aging",
      teams: "Team Workload",
      trends: "Process Trends",
      users: "User Activity",
      audit: "Audit Activity"
    };
    const sTitle = mTitles[sDashboardKey];
    const sPeriod = `${oRange.fromDateTime.slice(0, 10)} to ${oRange.toDateTime.slice(0, 10)}`;

    return new Promise((resolve, reject) => {
      const oDocument = new PDFDocument({ size: "A4", layout: "landscape", margin: 42, bufferPages: true });
      const aChunks = [];
      oDocument.on("data", (oChunk) => aChunks.push(oChunk));
      oDocument.on("error", reject);
      oDocument.on("end", () => resolve({
        fileName: `flowmate-${sDashboardKey}-${oRange.toDateTime.slice(0, 10)}.pdf`,
        content: Buffer.concat(aChunks)
      }));

      this._drawPdfHeader(oDocument, sTitle, sPeriod);
      const fnDrawChartOrFallback = (sKey, sFallbackTitle, fnFallback) => {
        const oChart = aCharts.find((oItem) => oItem.chartKey === sKey);
        if (oChart) {
          this._drawPdfSvgChart(oDocument, oChart.title || sFallbackTitle, oChart.svg);
        } else {
          fnFallback();
        }
      };
      switch (sDashboardKey) {
        case "overallsla":
          this._drawPdfKpis(oDocument, [
            ["Transaction Volume", oData.overallSlaVolume],
            ["Transaction Value", oData.overallSlaValue == null ? 'Select currency' : Number(oData.overallSlaValue).toFixed(2)],
            ["Within SLA", `${oData.overallWithinPercent}%`],
            ["SLA Exceeded", `${oData.overallExceededPercent}%`]
          ]);
          fnDrawChartOrFallback("overallSlaVolume", "SLA Volume by Main Flow", () =>
            this._drawPdfSlaBars(oDocument, "SLA Volume by Main Flow", oData.mainFlowSlaMetrics, "withinSlaVolume", "exceededSlaVolume"));
          if (oData.valueCurrencyNotice) {
            oDocument.font('Helvetica').fontSize(10).fillColor('#475569').text(oData.valueCurrencyNotice, 42, oDocument.y, { width: 750 });
            oDocument.moveDown();
          } else fnDrawChartOrFallback("overallSlaValue", "SLA Value by Main Flow", () =>
            this._drawPdfSlaBars(oDocument, "SLA Value by Main Flow", oData.mainFlowSlaMetrics, "withinSlaValue", "exceededSlaValue"));
          this._drawPdfTable(oDocument, "SLA Performance by Sub Flow", oData.subFlowSlaMetrics, [
            ["Main Flow", "mainFlowName", 70], ["Sub Flow", "subFlowName", 145],
            ["Volume", "volume", 47], ["Value", "value", 76],
            ["Within SLA Volume", "withinSlaVolume", 53], ["Within SLA Value", "withinSlaValue", 74], ["Within %", "withinSlaPercent", 55],
            ["Exceeded Volume", "exceededSlaVolume", 54], ["Exceeded Value", "exceededSlaValue", 80], ["Exceeded %", "exceededSlaPercent", 56]
          ]);
          break;
        case "averageprocessing":
          this._drawPdfKpis(oDocument, [
            ["Average Processing Days", oData.overallAverageProcessingDays],
            ["Completed Requests", oData.completedProcessingVolume]
          ]);
          fnDrawChartOrFallback("averageProcessing", "Average Processing Days by Main Flow", () =>
            this._drawPdfBars(oDocument, "Average Processing Days by Main Flow", oData.mainFlowProcessingMetrics.map((oRow) => ({
              code: oRow.mainFlowCode,
              label: oRow.mainFlowName,
              count: oRow.averageProcessingDays
            }))));
          this._drawPdfTable(oDocument, "Average Processing Days by Sub Flow", oData.subFlowProcessingMetrics, [
            ["Main Flow", "mainFlowName", 180], ["Sub Flow", "subFlowName", 220],
            ["Completed", "completedVolume", 90], ["Average Days", "averageProcessingDays", 100]
          ]);
          break;
        case "sla":
          this._drawPdfKpis(oDocument, [
            ["SLA Compliance", `${oData.slaCompliancePercent}%`],
            ["Overdue Requests", oData.overdueRequests],
            ["Open Requests", oData.openRequests]
          ]);
          this._drawPdfTable(oDocument, "Overdue Open Tasks", oData.overdueTasks, [
            ["Request", "requestNumber", 80], ["Task", "taskName", 160], ["Team", "teamName", 130],
            ["Due Date", "dueDate", 80], ["Days", "overdueDays", 50]
          ]);
          break;
        case "teams":
          fnDrawChartOrFallback("teamWorkload", "Open Task Workload by Team", () =>
            this._drawPdfBars(oDocument, "Open Task Workload by Team", oData.teamWorkload));
          break;
        case "trends":
          fnDrawChartOrFallback("monthlyTrend", "Monthly Request Trend", () =>
            this._drawPdfTrend(oDocument, "Monthly Request Trend", oData.monthlyTrend));
          fnDrawChartOrFallback("processBreakdown", "Requests by Process Type", () =>
            this._drawPdfBars(oDocument, "Requests by Process Type", oData.processBreakdown));
          break;
        case "users":
          this._drawPdfTable(oDocument, "Recorded Activities by User", oData.userActivity, [
            ["User", "label", 560], ["Activities", "count", 150]
          ]);
          break;
        case "audit":
          this._drawPdfTable(oDocument, "Audit Events by Action", oData.auditActivity, [
            ["Action", "label", 560], ["Events", "count", 150]
          ]);
          break;
        default:
          this._drawPdfKpis(oDocument, [
            ["Total Requests", oData.totalRequests], ["Open Requests", oData.openRequests],
            ["Completed Requests", oData.completedRequests], ["Overdue Requests", oData.overdueRequests]
          ]);
          fnDrawChartOrFallback("statusBreakdown", "Requests by Status", () =>
            this._drawPdfBars(oDocument, "Requests by Status", oData.statusBreakdown));
          fnDrawChartOrFallback("processBreakdown", "Requests by Process Type", () =>
            this._drawPdfBars(oDocument, "Requests by Process Type", oData.processBreakdown));
      }

      const iPageCount = oDocument.bufferedPageRange().count;
      for (let iPage = 0; iPage < iPageCount; iPage += 1) {
        oDocument.switchToPage(iPage);
        oDocument.fontSize(8).fillColor("#64748b")
          .text(`Generated by Flowmate | Page ${iPage + 1} of ${iPageCount}`, 42, 535, { align: "right", width: 710, lineBreak: false });
      }
      oDocument.end();
    });
  }

  _drawPdfSvgChart(oDocument, sTitle, sSvg) {
    if (oDocument.y + 350 > oDocument.page.height - 65) {
      oDocument.addPage();
      oDocument.y = 42;
    }
    oDocument.fillColor("#1e293b").font("Helvetica-Bold").fontSize(14).text(sTitle, 42, oDocument.y);
    const iTop = oDocument.y + 10;
    oDocument.roundedRect(42, iTop, 710, 300, 6).fillAndStroke("#ffffff", "#dbe3ea");
    SVGtoPDF(oDocument, sSvg, 52, iTop + 10, {
      width: 690,
      height: 280,
      preserveAspectRatio: "xMidYMid meet",
      assumePt: true
    });
    oDocument.y = iTop + 318;
  }

  _drawPdfHeader(oDocument, sTitle, sPeriod) {
    oDocument.fillColor("#0f7490").rect(0, 0, 842, 76).fill();
    oDocument.fillColor("#ffffff").font("Helvetica-Bold").fontSize(22).text(sTitle, 42, 22);
    oDocument.font("Helvetica").fontSize(10).text(`Reporting period: ${sPeriod}`, 42, 51);
    oDocument.y = 98;
  }

  _drawPdfKpis(oDocument, aKpis) {
    const iWidth = 165;
    const iGap = 14;
    const iTop = oDocument.y;
    aKpis.forEach(([sLabel, vValue], iIndex) => {
      const iLeft = 42 + iIndex * (iWidth + iGap);
      oDocument.roundedRect(iLeft, iTop, iWidth, 62, 6).fillAndStroke("#f0f9fb", "#b9dce4");
      oDocument.fillColor("#475569").font("Helvetica").fontSize(9).text(String(sLabel), iLeft + 12, iTop + 11, { width: iWidth - 24 });
      oDocument.fillColor("#0f7490").font("Helvetica-Bold").fontSize(20).text(String(vValue ?? 0), iLeft + 12, iTop + 29, { width: iWidth - 24 });
    });
    oDocument.y = iTop + 80;
  }

  _drawPdfBars(oDocument, sTitle, aRows = []) {
    if (oDocument.y > 390) {
      oDocument.addPage();
      oDocument.y = 42;
    }
    oDocument.fillColor("#1e293b").font("Helvetica-Bold").fontSize(14).text(sTitle, 42, oDocument.y);
    const aVisibleRows = aRows;
    if (!aVisibleRows.length) {
      oDocument.moveDown(0.6).fillColor("#64748b").font("Helvetica").fontSize(10).text("No data for the selected filters.");
      oDocument.moveDown(1);
      return;
    }
    const iMaximum = Math.max(...aVisibleRows.map((oRow) => Number(oRow.count || 0)), 1);
    let iTop = oDocument.y + 12;
    aVisibleRows.forEach((oRow) => {
      if (iTop + 35 > oDocument.page.height - 65) {
        oDocument.addPage();
        oDocument.font("Helvetica-Bold").fontSize(14).text(sTitle, 42, 42);
        iTop = oDocument.y + 12;
      }
      const iCount = Number(oRow.count || 0);
      oDocument.fillColor("#334155").font("Helvetica").fontSize(9).text(String(oRow.label || oRow.code), 42, iTop + 3, { width: 170, ellipsis: true });
      oDocument.fillColor("#e2e8f0").rect(220, iTop, 450, 14).fill();
      oDocument.fillColor("#0f7490").rect(220, iTop, Math.max(2, (iCount / iMaximum) * 450), 14).fill();
      oDocument.fillColor("#334155").font("Helvetica-Bold").text(String(iCount), 680, iTop + 3, { width: 50, align: "right" });
      iTop += 22;
    });
    oDocument.y = iTop + 12;
  }

  _drawPdfSlaBars(oDocument, sTitle, aRows = [], sWithinProperty, sExceededProperty) {
    if (oDocument.y > 390) {
      oDocument.addPage();
      oDocument.y = 42;
    }
    oDocument.fillColor("#1e293b").font("Helvetica-Bold").fontSize(14).text(sTitle, 42, oDocument.y);
    const aVisibleRows = aRows;
    if (!aVisibleRows.length) {
      oDocument.moveDown(0.6).fillColor("#64748b").font("Helvetica").fontSize(10).text("No data for the selected filters.");
      oDocument.moveDown(1);
      return;
    }
    const iMaximum = Math.max(...aVisibleRows.map((oRow) =>
      Number(oRow[sWithinProperty] || 0) + Number(oRow[sExceededProperty] || 0)), 1);
    let iTop = oDocument.y + 12;
    aVisibleRows.forEach((oRow) => {
      if (iTop + 45 > oDocument.page.height - 65) {
        oDocument.addPage();
        oDocument.font("Helvetica-Bold").fontSize(14).text(sTitle, 42, 42);
        iTop = oDocument.y + 12;
      }
      const fWithin = Number(oRow[sWithinProperty] || 0);
      const fExceeded = Number(oRow[sExceededProperty] || 0);
      const iWithinWidth = (fWithin / iMaximum) * 430;
      const iExceededWidth = (fExceeded / iMaximum) * 430;
      oDocument.fillColor("#334155").font("Helvetica").fontSize(9)
        .text(String(oRow.mainFlowName || oRow.mainFlowCode), 42, iTop + 3, { width: 170, ellipsis: true });
      oDocument.fillColor("#e2e8f0").rect(220, iTop, 430, 14).fill();
      if (iWithinWidth > 0) oDocument.fillColor("#30914c").rect(220, iTop, iWithinWidth, 14).fill();
      if (iExceededWidth > 0) oDocument.fillColor("#c0392b").rect(220 + iWithinWidth, iTop, iExceededWidth, 14).fill();
      oDocument.fillColor("#334155").font("Helvetica-Bold").fontSize(8)
        .text(`${fWithin} / ${fExceeded}`, 660, iTop + 3, { width: 70, align: "right" });
      iTop += 22;
    });
    oDocument.fillColor("#30914c").font("Helvetica-Bold").fontSize(8).text("Within SLA", 220, iTop + 2);
    oDocument.fillColor("#c0392b").text("SLA Exceeded", 290, iTop + 2);
    oDocument.y = iTop + 22;
  }

  _drawPdfTrend(oDocument, sTitle, aRows = []) {
    oDocument.fillColor("#1e293b").font("Helvetica-Bold").fontSize(14).text(sTitle, 42, oDocument.y);
    const aVisibleRows = aRows.slice(-12);
    if (!aVisibleRows.length) {
      oDocument.moveDown(0.6).fillColor("#64748b").font("Helvetica").fontSize(10).text("No data for the selected filters.");
      oDocument.moveDown(1);
      return;
    }
    const iLeft = 70;
    const iTop = oDocument.y + 18;
    const iWidth = 650;
    const iHeight = 130;
    const iMaximum = Math.max(...aVisibleRows.map((oRow) => Number(oRow.count || 0)), 1);
    oDocument.strokeColor("#cbd5e1").moveTo(iLeft, iTop).lineTo(iLeft, iTop + iHeight).lineTo(iLeft + iWidth, iTop + iHeight).stroke();
    const aPoints = aVisibleRows.map((oRow, iIndex) => ({
      x: iLeft + (aVisibleRows.length === 1 ? iWidth / 2 : (iIndex / (aVisibleRows.length - 1)) * iWidth),
      y: iTop + iHeight - (Number(oRow.count || 0) / iMaximum) * iHeight,
      row: oRow
    }));
    oDocument.strokeColor("#0f7490").lineWidth(2);
    aPoints.forEach((oPoint, iIndex) => iIndex ? oDocument.lineTo(oPoint.x, oPoint.y) : oDocument.moveTo(oPoint.x, oPoint.y));
    oDocument.stroke();
    aPoints.forEach((oPoint) => {
      oDocument.fillColor("#0f7490").circle(oPoint.x, oPoint.y, 3).fill();
      oDocument.fillColor("#475569").font("Helvetica").fontSize(7).text(String(oPoint.row.label), oPoint.x - 25, iTop + iHeight + 6, { width: 50, align: "center" });
    });
    oDocument.y = iTop + iHeight + 35;
  }

  _drawPdfTable(doc, title, rows = [], columns = []) {
    const bottom = doc.page.height - 65;
    let y = doc.y;
    const height = (values, bold) => {
      doc.font(bold ? "Helvetica-Bold" : "Helvetica").fontSize(8);
      return Math.max(21, ...values.map((v, i) => doc.heightOfString(v, { width: columns[i][2] - 8 }) + 10));
    };
    const draw = (values, bold, h) => {
      let x = 42;
      values.forEach((v, i) => {
        const w = columns[i][2];
        doc.font(bold ? "Helvetica-Bold" : "Helvetica").fontSize(8).fillColor(bold ? "#0f7490" : "#334155")
          .text(v, x + 4, y + 4, { width: w - 8, height: h - 7 });
        x += w;
      });
      y += h;
      doc.moveTo(42, y).lineTo(x, y).strokeColor("#dbe3ea").stroke();
    };
    const heading = () => {
      doc.font("Helvetica-Bold").fontSize(14).fillColor("#1e293b").text(title, 42, y);
      y = doc.y + 10;
      const labels = columns.map(c => c[0]);
      draw(labels, true, height(labels, true));
    };
    if (y + 90 > bottom) { doc.addPage(); y = 42; }
    heading();
    for (const row of rows) {
      const values = columns.map(c => String(row[c[1]] ?? ""));
      const h = height(values, false);
      if (y + h > bottom) { doc.addPage(); y = 42; heading(); }
      draw(values, false, h);
    }
    if (!rows.length) { doc.font("Helvetica").fontSize(10).text("No data for the selected filters.", 46, y + 6); y += 28; }
    doc.y = y + 10;
  }

  _reportDateRange(req, fromDate, toDate) {
    const oToday = new Date();
    const oDefaultFrom = new Date(Date.UTC(oToday.getUTCFullYear(), oToday.getUTCMonth(), 1));
    const sFrom = fromDate || oDefaultFrom.toISOString().slice(0, 10);
    const sTo = toDate || oToday.toISOString().slice(0, 10);
    const oFrom = new Date(`${sFrom}T00:00:00Z`);
    const oTo = new Date(`${sTo}T23:59:59.999Z`);

    if (!Number.isFinite(oFrom.getTime()) || !Number.isFinite(oTo.getTime()) || oFrom > oTo) {
      return req.reject(400, "Enter a valid reporting date range");
    }
    if ((oTo - oFrom) / 86400000 > 366) {
      return req.reject(400, "The reporting date range cannot exceed 366 days");
    }
    return { fromDateTime: oFrom.toISOString(), toDateTime: oTo.toISOString() };
  }

  _reportLabel(value) {
    return String(value || "Unspecified")
      .toLowerCase()
      .replace(/_/g, " ")
      .replace(/\b\w/g, (sCharacter) => sCharacter.toUpperCase());
  }

  async _getRequest(req, requestId) {
    return cds.tx(req).run(SELECT.one.from(this.entities.ProcessRequests).where({ ID: requestId }));
  }

  _requestIdFromReq(req) {
    return req.data?.ID || req.params?.[0]?.ID || req.params?.[0];
  }

  _isLockedRequest(request) {
    return LOCKED_REQUEST_STATUSES.has(request?.status_code);
  }

  _rejectLockedRequest(req) {
    return req.reject(403, "Completed or rejected requests are locked and cannot be modified");
  }

  async _rejectIfRequestReservedByAnotherUser(req, request, Users = this.masterEntities.Users) {
    if (request?.status_code === PROCESS_STATUS.PENDING_APPROVAL) {
      return req.reject(409, "This request is awaiting LoA approval and cannot be changed");
    }
    if (!request?.reservedBy || !request?.processorUser_ID) {
      return req.reject(409, "Reserve or assign the request to a processor before making changes");
    }

    const oReservationUser = await this._currentReservationUser(req, Users);

    if (!await this._canActForRequestProcessor(req, request, oReservationUser)) {
      return req.reject(403, `Request is assigned to ${request.processor || request.reservedBy} and can only be modified by that processor`);
    }
  }

  async _filterByVisibleRequests(req, Users, requestFieldName) {
    if (this._isAdministrator(req)) {
      return;
    }
    const oReservationUser = await this._currentReservationUser(req, Users);
    const aDelegatorIds = await this._activeDelegatorIds(req, oReservationUser.user.ID);
    const aTeamIds = await this._activeTeamIdsForUser(oReservationUser.user.ID);
    const qVisibleRequests = SELECT.from(this.entities.ProcessRequests).columns("ID");

    this._applyVisibleRequestsWhere(qVisibleRequests, oReservationUser, aDelegatorIds, aTeamIds);
    req.query.where([
      { ref: [requestFieldName] },
      "in",
      qVisibleRequests
    ]);
  }

  async _filterAttachmentReads(req, Users = this.masterEntities.Users) {
    if (this._isAdministrator(req)) return;

    if (this._canProvisionRequests(req)) {
      const qCreatedRequests = SELECT.from(this.entities.ProcessRequests)
        .columns("ID")
        .where({ createdBy: req.user.id });
      req.query.where({ request_ID: { in: qCreatedRequests } });
      return;
    }

    await this._filterByVisibleRequests(req, Users, "request_ID");
  }

  async _filterByVisibleEmails(req, Users, ProcessEmailMessages = this.entities.ProcessEmailMessages) {
    const oReservationUser = await this._currentReservationUser(req, Users);
    const aDelegatorIds = await this._activeDelegatorIds(req, oReservationUser.user.ID);
    const aTeamIds = await this._activeTeamIdsForUser(oReservationUser.user.ID);
    const qVisibleRequests = SELECT.from(this.entities.ProcessRequests).columns("ID");
    const qVisibleEmails = SELECT.from(ProcessEmailMessages).columns("ID");

    this._applyVisibleRequestsWhere(qVisibleRequests, oReservationUser, aDelegatorIds, aTeamIds);
    qVisibleEmails.where([
      { ref: ["request_ID"] },
      "in",
      qVisibleRequests
    ]);
    req.query.where([
      { ref: ["emailMessage_ID"] },
      "in",
      qVisibleEmails
    ]);
  }

  async _filterByAssignedTasks(req, Users, forceUserScope = false) {
    if (this._isAdministrator(req) && !forceUserScope) {
      return;
    }
    const oReservationUser = await this._currentReservationUser(req, Users);
    const aDelegatorIds = await this._activeDelegatorIds(req, oReservationUser.user.ID);
    const aPredicates = this._taskAssignmentPredicates(oReservationUser, aDelegatorIds);

    if (!aPredicates.length) {
      req.query.where(this._alwaysFalsePredicate());
      return;
    }

    req.query.where({ xpr: aPredicates });
  }

  async _filterByTeamTasks(req, Users, TeamMembers = this.masterEntities.TeamMembers, forceUserScope = false) {
    if (this._isAdministrator(req) && !forceUserScope) {
      return;
    }
    const oReservationUser = await this._currentReservationUser(req, Users);
    const aMemberships = await this.master.run(
      SELECT.from(TeamMembers)
        .columns("team_ID")
        .where({ user_ID: oReservationUser.user.ID, isActive: true })
    );
    const aTeamIds = [...new Set(aMemberships.map((oMembership) => oMembership.team_ID).filter(Boolean))];

    if (!aTeamIds.length) {
      req.query.where(this._alwaysFalsePredicate());
      return;
    }

    req.query
      .where({ isTeamTask: true })
      .where([
        { ref: ["processorUser_ID"] }, "is", "null",
        "and", { ref: ["processorEmail"] }, "is", "null",
        "and", { ref: ["processorTeam_ID"] }, "in", { list: aTeamIds.map((sTeamId) => ({ val: sTeamId })) }
      ]);
  }

  async _filterByVisibleTaskMembers(req, Users, ProcessTaskTeamMembers = this.entities.ProcessTaskTeamMembers) {
    const qVisibleTasks = SELECT.from(this.entities.RequestDetailTasks).columns("ID");

    await this._filterByVisibleRequests({ query: qVisibleTasks }, Users, "request_ID");

    req.query.where([
      { ref: ["task_ID"] },
      "in",
      qVisibleTasks
    ]);

    // Team-member row visibility follows the parent task/request visibility.
    // The My Team Tasks queue is filtered separately by explicit user membership.
  }

  async _isTeamTaskVisibleForUser(req, taskId, reservationUser, TeamMembers = this.masterEntities.TeamMembers) {
    if (!reservationUser.user?.ID) {
      return false;
    }

    const oTask = await cds.tx(req).run(
      SELECT.one.from(this.entities.ProcessTasks)
        .columns("processorTeam_ID")
        .where({ ID: taskId })
    );
    if (!oTask?.processorTeam_ID) {
      return false;
    }

    const oMembership = await this.master.run(
      SELECT.one.from(TeamMembers).columns("ID").where({
        team_ID: oTask.processorTeam_ID,
        user_ID: reservationUser.user.ID,
        isActive: true
      })
    );

    return Boolean(oMembership);
  }

  _isRequestReserved(request) {
    return Boolean(request?.reservedBy || request?.reservedByUser_ID);
  }
  _setTeamTaskAssignmentEligibility(data, options = {}) {
    const aTasks = Array.isArray(data) ? data : (data ? [data] : []);
    const oTeamIds = new Set(options.teamIds || []);

    for (const oTask of aTasks) {
      const bTeamMember = options.membershipPrevalidated || oTeamIds.has(oTask.processorTeam_ID);
      const bUnassigned = !oTask.processorUser_ID
        && !oTask.processorEmail
        && !oTask.assignedUser_ID
        && !oTask.assignedTo;
      const sRequestStatus = String(oTask.request?.status_code || "").toUpperCase();
      const bRequestOpen = !LOCKED_REQUEST_STATUSES.has(sRequestStatus);

      oTask.canAssignToMe = Boolean(
        bTeamMember
        && oTask.processorTeam_ID
        && bUnassigned
        && this._isOpenLikeTask(oTask)
        && bRequestOpen
      );
    }
  }

  _taskAssignmentPredicates(reservationUser, delegatedUserIds = []) {
    return this._taskRecordVisibilityPredicates(reservationUser, delegatedUserIds);
  }

  _toQueryString(value) {
    if (value === undefined || value === null || value === "") {
      return "";
    }

    return String(value);
  }

  _addStringEqualsPredicate(predicates, fieldName, value) {
    const sValue = this._toQueryString(value);

    if (!sValue) {
      return;
    }

    if (predicates.length) {
      predicates.push("or");
    }

    predicates.push({ ref: [fieldName] }, "=", { val: sValue });
  }

  _alwaysFalsePredicate() {
    return [
      { val: "1" },
      "=",
      { val: "0" }
    ];
  }

  _filterExpandedTasksByAssignment(data, reservationUser, delegatedUserIds = []) {
    const aRequests = Array.isArray(data) ? data : [data];

    aRequests.filter(Boolean).forEach((request) => {
      if (!request.tasks) {
        return;
      }

      if (Array.isArray(request.tasks)) {
        request.tasks = request.tasks.filter((task) => this._isTaskVisibleForRequest(task, request, reservationUser, delegatedUserIds));
        this._clearUnassignedTeamTaskProcessor(request.tasks);
        return;
      }

      if (Array.isArray(request.tasks.results)) {
        request.tasks.results = request.tasks.results.filter((task) => this._isTaskVisibleForRequest(task, request, reservationUser, delegatedUserIds));
        this._clearUnassignedTeamTaskProcessor(request.tasks.results);
      }
    });
  }

  _clearUnassignedTeamTaskProcessor(data) {
    const aTasks = Array.isArray(data) ? data : [data];

    aTasks.filter(Boolean).forEach((task) => {
      if (task.processorTeam_ID && !task.processorUser_ID) {
        task.processor = null;
        task.processorEmail = null;
      }
    });
  }

  async _rejectIfTaskAssignedToAnotherUser(req, task, Users = this.masterEntities.Users) {
    const oReservationUser = await this._currentReservationUser(req, Users);
    const aDelegatorIds = await this._activeDelegatorIds(req, oReservationUser.user.ID);
    if (!task || this._isTaskAssignedToCurrentUser(task, oReservationUser, aDelegatorIds)) {
      return;
    }

    return req.reject(403, "Task is not assigned to you and is not covered by an active delegation");
  }

  async _currentReservationUser(req, Users = this.masterEntities.Users) {
    const sAuthenticatedPrincipal = req.user?.id || "anonymous";
    const sPrincipal = process.env.NODE_ENV !== "production" && sAuthenticatedPrincipal === "anonymous"
      ? process.env.FLOWMATE_LOCAL_USER || "ca.admin@flowmate.demo"
      : sAuthenticatedPrincipal;
    const sEmail = this._emailFromAuthenticatedUser(req.user);
    const sNormalizedPrincipal = String(sPrincipal).trim().toLowerCase();
    const sNormalizedEmail = String(sEmail || sPrincipal).trim().toLowerCase();
    const aActiveUsers = await this.master.run(
      SELECT.from(Users)
        .columns("ID", "email", "userPrincipalName", "azureObjectId", "displayName", "department", "userType")
        .where({ isActive: true })
    );
    const aMatchedUsers = aActiveUsers.filter((oCandidate) => {
      const sCandidateEmail = String(oCandidate.email || "").trim().toLowerCase();
      const sCandidatePrincipal = String(oCandidate.userPrincipalName || "").trim().toLowerCase();
      const sCandidateObjectId = String(oCandidate.azureObjectId || "").trim().toLowerCase();

      return sCandidateEmail === sNormalizedEmail
        || sCandidatePrincipal === sNormalizedPrincipal
        || sCandidateObjectId === sNormalizedPrincipal;
    });
    if (aMatchedUsers.length > 1) {
      return req.reject(409, "Multiple active user records match your login. Contact an administrator to correct the duplicate identities.");
    }
    let oUser = aMatchedUsers[0];
    if (!oUser && cds.env.profiles?.includes("development")) {
      const sLocalUser = String(process.env.FLOWMATE_LOCAL_USER || "ca.admin@flowmate.demo").trim().toLowerCase();
      oUser = aActiveUsers.find((oCandidate) =>
        [oCandidate.email, oCandidate.userPrincipalName]
          .some((sCandidate) => String(sCandidate || "").trim().toLowerCase() === sLocalUser)
      );
    }
    if (!oUser) {
      return req.reject(403, "Your user is not provisioned in the shared Flowmate master data service");
    }
    const sCanonicalEmail = this._recordEmail(oUser.email);
    if (sCanonicalEmail && aActiveUsers.filter(candidate => this._recordEmail(candidate.email) === sCanonicalEmail).length > 1) {
      return req.reject(409, "Multiple active users share this email. Contact an administrator before accessing personal records.");
    }
    const sResolvedEmail = sEmail || oUser?.email || oUser?.userPrincipalName || (this._looksLikeEmail(sPrincipal) ? sPrincipal : "");

    return {
      user: oUser,
      principal: sPrincipal,
      email: sResolvedEmail,
      displayName: oUser ? this._userDisplayName(oUser) : sPrincipal
    };
  }

  async _activeDelegatorIds(req, delegateUserId, Delegations = this.masterEntities.Delegations) {
    if (!delegateUserId) return [];

    const sToday = new Date().toISOString().slice(0, 10);
    const aDelegations = await this.master.run(
      SELECT.from(Delegations)
        .columns("delegator_ID")
        .where({
          delegate_ID: delegateUserId,
          enabled: true,
          startDate: { "<=": sToday },
          endDate: { ">=": sToday }
        })
    );

    return [...new Set(aDelegations.map((delegation) => delegation.delegator_ID).filter(Boolean))];
  }

  async _canActForReservedRequest(req, request, reservationUser) {
    if (this._isReservedByCurrentUser(request, reservationUser)) return true;
    if (!request?.reservedByUser_ID || !reservationUser.user?.ID) return false;

    const aDelegatorIds = await this._activeDelegatorIds(req, reservationUser.user.ID);
    return aDelegatorIds.includes(request.reservedByUser_ID);
  }

  async _canActForRequestProcessor(req, request, reservationUser) {
    if (!request?.processorUser_ID || !reservationUser.user?.ID) return false;
    if (request.processorUser_ID === reservationUser.user.ID) return true;

    const aDelegatorIds = await this._activeDelegatorIds(req, reservationUser.user.ID);
    return aDelegatorIds.includes(request.processorUser_ID);
  }

  _applyVisibleRequestsWhere(query, reservationUser, delegatedUserIds = [], teamIds = []) {
    const qAssignedRequests = SELECT.from(this.entities.ProcessTasks)
      .columns("request_ID")
      .where({ xpr: this._taskAssignmentPredicates(reservationUser, delegatedUserIds) });
    const qAssignedLoaRequests = SELECT.from(this.entities.ProcessTasks)
      .columns("request_ID")
      .where({ isLoaApproval: true, status_code: TASK_STATUS.OPEN })
      .where({ xpr: this._taskAssignmentPredicates(reservationUser, delegatedUserIds) });
    const aVisibility = [
      this._recordOwnerPredicate(reservationUser, "requesterUser_ID", "requesterEmail"),
      "or", "(", { ref: ["reservedBy"] }, "is not", "null", "and", "(",
      this._reservedRecordPredicate(reservationUser),
      "or", this._recordOwnerPredicate(reservationUser, "processorUser_ID", "processorEmail"),
      "or", { ref: ["ID"] }, "in", qAssignedRequests,
      ")", ")",
      "or", "(", { ref: ["status_code"] }, "=", { val: PROCESS_STATUS.PENDING_APPROVAL },
      "and", { ref: ["ID"] }, "in", qAssignedLoaRequests, ")"
    ];
    query.where(aVisibility);
  }

  async _activeTeamIdsForUser(userId, TeamMembers = this.masterEntities.TeamMembers) {
    if (!userId) return [];
    const aMemberships = await this.master.run(
      SELECT.from(TeamMembers).columns("team_ID").where({ user_ID: userId, isActive: true })
    );
    return [...new Set(aMemberships.map((membership) => membership.team_ID).filter(Boolean))];
  }

  async _getPrimaryTeamForUser(
    req,
    userId,
    TeamMembers = this.masterEntities.TeamMembers,
    Teams = this.masterEntities.Teams
  ) {
    const aPrimaryMemberships = await this.master.run(
      SELECT.from(TeamMembers)
        .columns("ID", "team_ID")
        .where({ user_ID: userId, isActive: true, isPrimary: true })
    );

    if (!aPrimaryMemberships.length) {
      return req.reject(
        409,
        "The selected user has no active primary team. Maintain a primary team in User Administration before assigning the request"
      );
    }

    if (aPrimaryMemberships.length > 1) {
      return req.reject(
        409,
        "The selected user has multiple active primary teams. Correct the team memberships before assigning the request"
      );
    }

    const oPrimaryTeam = await this._getTeam(req, aPrimaryMemberships[0].team_ID, Teams);
    if (!oPrimaryTeam) {
      return req.reject(
        409,
        "The selected user's primary team is inactive or no longer exists. Correct the team membership before assigning the request"
      );
    }

    return oPrimaryTeam;
  }

  async _filterTasksByRequestTeams(req, Users, TeamMembers = this.masterEntities.TeamMembers) {
    if (this._isAdministrator(req)) return;
    const oReservationUser = await this._currentReservationUser(req, Users);
    const aTeamIds = await this._activeTeamIdsForUser(oReservationUser.user.ID, TeamMembers);
    if (!aTeamIds.length) {
      const qApprovalRequests = SELECT.from(this.entities.ProcessRequests)
        .columns("ID")
        .where({ status_code: PROCESS_STATUS.PENDING_APPROVAL });
      req.query.where([
        { ref: ["request_ID"] }, "in", qApprovalRequests
      ]);
      return;
    }
    const qTeamRequests = SELECT.from(this.entities.ProcessRequests)
      .columns("ID")
      .where([
        { ref: ["processorTeam_ID"] }, "in", { list: aTeamIds.map((sTeamId) => ({ val: sTeamId })) },
        "or", { ref: ["status_code"] }, "=", { val: PROCESS_STATUS.PENDING_APPROVAL }
      ]);
    req.query.where({ request_ID: { in: qTeamRequests } });
  }

  _isReservedByCurrentUser(request, reservationUser) {
    if (!request?.reservedBy) {
      return false;
    }

    if (request.reservedByUser_ID && reservationUser.user?.ID) {
      return request.reservedByUser_ID === reservationUser.user.ID;
    }

    return request.reservedBy === reservationUser.displayName || request.reservedBy === reservationUser.principal;
  }

  _isTaskAssignedToCurrentUser(task, reservationUser, delegatedUserIds = []) {
    const sCurrentUserId = reservationUser.user?.ID;
    const oPermittedUserIds = new Set([sCurrentUserId, ...delegatedUserIds].filter(Boolean));

    // Persisted user IDs are the authoritative assignment identity. Email and
    // display-name snapshots can become stale or differ in case from JWT claims.
    if (task.processorUser_ID || task.assignedUser_ID) {
      return Boolean(
        oPermittedUserIds.has(task.processorUser_ID)
        || oPermittedUserIds.has(task.assignedUser_ID)
      );
    }

    const fnNormalizeIdentity = (value) => String(value || "").trim().toLowerCase();
    const sTaskEmail = fnNormalizeIdentity(task.processorEmail);
    const sCurrentEmail = fnNormalizeIdentity(reservationUser.email);

    if (sTaskEmail) {
      return Boolean(sCurrentEmail && sTaskEmail === sCurrentEmail);
    }

    const oCurrentIdentities = new Set([
      reservationUser.email,
      reservationUser.displayName,
      reservationUser.principal
    ].map(fnNormalizeIdentity).filter(Boolean));

    return [task.processor, task.assignedTo]
      .map(fnNormalizeIdentity)
      .some((sOwner) => sOwner && oCurrentIdentities.has(sOwner));
  }

  _isTaskVisibleForRequest(task, request, reservationUser, delegatedUserIds = []) {
    if (this._taskRecordVisible(task, reservationUser, delegatedUserIds)) {
      return true;
    }

    const bLegacyRequesterTask = !task.processorUser_ID
      && !task.assignedUser_ID
      && !task.processor
      && /requester/i.test(task.assignedTo || task.role || "");

    if (!bLegacyRequesterTask) {
      return false;
    }

    if (request.requesterEmail) {
      const email = this._recordEmail(request.requesterEmail);
      return Boolean(email && email === this._recordVisibilityEmail(reservationUser));
    }
    if (request.requesterUser_ID && reservationUser.user?.ID) {
      return request.requesterUser_ID === reservationUser.user.ID;
    }

    return request.requester === reservationUser.displayName || request.requester === reservationUser.principal;
  }

  async _rejectIfRequestLocked(req, requestId) {
    if (!requestId) {
      return;
    }

    const request = await cds.tx(req).run(SELECT.one.from(this.entities.ProcessRequests).where({ ID: requestId }).forUpdate());

    if (this._isLockedRequest(request)) {
      return this._rejectLockedRequest(req);
    }

    await this._rejectIfRequestReservedByAnotherUser(req, request);
  }

  async _isRequesterDeletingOwnOpenRequest(req, sRequestId) {
  const request = await cds.tx(req).run(
    SELECT.one.from(this.entities.ProcessRequests)
      .columns("ID", "status_code", "reservedBy", "requesterUser_ID")
      .where({ ID: sRequestId })
  );
  if (!request || this._isLockedRequest(request)) return false;
  if (request.status_code !== PROCESS_STATUS.PENDING_APPROVAL && request.reservedBy) return false;

  const oUser = await this._currentReservationUser(req, this.masterEntities.Users);
  return Boolean(request.requesterUser_ID) && request.requesterUser_ID === oUser.user.ID;
}
  async _rejectIfParentRequestTerminal(req, requestId) {
    if (!requestId) return;

    const request = await cds.tx(req).run(SELECT.one.from(this.entities.ProcessRequests).where({ ID: requestId }).forUpdate());
    if (!request) {
      return req.reject(404, "The request for this task was not found");
    }
    if (this._isLockedRequest(request)) {
      return this._rejectLockedRequest(req);
    }
    if (request.status_code === PROCESS_STATUS.PENDING_APPROVAL) {
      return req.reject(409, "Tasks cannot be changed while the request is awaiting LoA approval");
    }
  }

  async _rejectIfInvolvedPartyRequestLocked(req) {
    const partyId = this._requestIdFromReq(req);
    const party = partyId
      ? await cds.tx(req).run(SELECT.one.from(this.entities.ProcessInvolvedParties).where({ ID: partyId }))
      : null;

    await this._rejectIfRequestLocked(req, party?.request_ID || req.data?.request_ID);
  }

  async _rejectIfCommentRequestLocked(req) {
    const commentId = this._requestIdFromReq(req);
    const comment = commentId
      ? await cds.tx(req).run(SELECT.one.from(this.entities.ProcessComments).where({ ID: commentId }))
      : null;

    await this._rejectIfRequestLocked(req, comment?.request_ID || req.data?.request_ID);
  }

  _isAttachmentContentUpload(req) {
    const aFields = Object.keys(req.data || {});
    return req.event === "UPDATE"
      && aFields.includes("content")
      && req.data.content != null
      && aFields.every((field) => field === "ID" || field === "content");
  }

  async _rejectIfAttachmentRequestLocked(req, { upload = false } = {}) {
    const attachmentId = req.event === "CREATE" ? null : this._requestIdFromReq(req);
    const attachment = attachmentId
      ? await cds.tx(req).run(SELECT.one.from(this.entities.ProcessAttachments)
        .columns("ID", "request_ID", "createdBy").where({ ID: attachmentId }))
      : null;

    const requestId = attachment?.request_ID || req.data?.request_ID;
    if (!requestId) return;

    const request = await this._getRequest(req, requestId);
    if (!request) {
      return req.reject(404, "The request for this attachment was not found");
    }
    if (this._isLockedRequest(request)) {
      return this._rejectLockedRequest(req);
    }
    if (this._isAdministrator(req)) return;

    // An integration may only mutate attachments of requests created by the
    // same OAuth client. This keeps RequestProvisioning narrower than Admin.
    if (this._canProvisionRequests(req)) {
      if (request.createdBy === req.user?.id) return;
      return req.reject(403, "The integration client can only change attachments for requests it created");
    }

    // Every non-Admin user must have the I2PRequester role.
    if (!req.user?.is("I2PRequester")) {
      return req.reject(403, "I2PRequester role is required");
    }
    const oReservationUser = await this._currentReservationUser(req);
    const sCurrentUserId = oReservationUser.user?.ID;
    // const oActiveTask = sCurrentUserId
    //   ? await cds.tx(req).run(
    //     SELECT.one.from(this._dbProcessTasksEntity())
    //       .columns("ID")
    //       .where({
    //         request_ID: requestId,
    //         processorUser_ID: sCurrentUserId,
    //         status_code: { in: [TASK_STATUS.OPEN, TASK_STATUS.SENT_BACK] }
    //       })
    //   )
    //   : null;

    // if (!oActiveTask) {
    //   return req.reject(403, "An open or sent back task assigned to you is required to change attachments");
    // }

    if (upload) {
      // A user who can see the request may add an attachment.  The second
      // upload step may only fill metadata created by that same user.
      if (attachmentId && (!attachment || attachment.createdBy !== req.user?.id)) {
        return req.reject(403, "You can only upload content for an attachment you created");
      }
      const aDelegatorIds = await this._activeDelegatorIds(req, oReservationUser.user.ID);
      const qVisibleRequest = SELECT.one.from(this.entities.ProcessRequests).columns("ID").where({ ID: requestId });
      this._applyVisibleRequestsWhere(qVisibleRequest, oReservationUser, aDelegatorIds);
      if (!await cds.tx(req).run(qVisibleRequest)) {
        return req.reject(403, "You cannot upload attachments to a request you cannot access");
      }
      return;
    }

    // The requester must be able to finish the metadata + binary upload while
    // a newly created request is still unreserved.
    if (request.requesterUser_ID === oReservationUser.user.ID) return;

    await this._rejectIfRequestReservedByAnotherUser(req, request);
  }

  async _getUser(req, userId, Users) {
    return this.master.run(SELECT.one.from(Users).where({ ID: userId, isActive: true }));
  }

  async _validateMaintainedUser(req, user, Users = this.masterEntities.Users) {
    if (!user.displayName || !user.email || !user.userPrincipalName) {
      return req.reject(400, "Name, email, and user principal name are required");
    }

    if (user.manager_ID && user.manager_ID === user.ID) {
      return req.reject(400, "A user cannot be assigned as their own manager");
    }

    if (user.manager_ID) {
      const oManager = await this.master.run(
        SELECT.one.from(Users).columns("ID").where({ ID: user.manager_ID, isActive: true })
      );

      if (!oManager) {
        return req.reject(400, "Select an active user as the manager");
      }
    }

    const aUsers = await this.master.run(SELECT.from(Users));
    const sEmail = user.email.toLowerCase();
    const sPrincipal = user.userPrincipalName.toLowerCase();
    const bDuplicate = aUsers.some((oOther) =>
      oOther.ID !== user.ID &&
      (oOther.email?.toLowerCase() === sEmail ||
        oOther.userPrincipalName?.toLowerCase() === sPrincipal ||
        user.azureObjectId && oOther.azureObjectId === user.azureObjectId)
    );

    if (bDuplicate) {
      return req.reject(409, "A user already exists with the same email, principal name, or Azure object ID");
    }
  }

  async _getTeam(req, teamId, Teams = this.masterEntities.Teams) {
    return this.master.run(SELECT.one.from(Teams).where({ ID: teamId, isActive: true }));
  }

  async _syncTaskTeamMembersFromTeam(req, taskId, teamId, ProcessTaskTeamMembers = this.entities.ProcessTaskTeamMembers, TeamMembers = this.masterEntities.TeamMembers) {
    const aTeamMembers = await this.master.run(
      SELECT.from(TeamMembers).where({ team_ID: teamId, isActive: true })
    );

    if (!aTeamMembers.length) {
      return;
    }

    for (const oMember of aTeamMembers) {
      const oExisting = await cds.tx(req).run(
        SELECT.one.from(ProcessTaskTeamMembers).where({
          task_ID: taskId,
          user_ID: oMember.user_ID
        })
      );

      if (oExisting) {
        continue;
      }

      await cds.tx(req).run(
        INSERT.into(ProcessTaskTeamMembers).entries({
          ID: cds.utils.uuid(),
          referenceNumber: await this._nextReferenceNumber(req, ProcessTaskTeamMembers, "TMB"),
          task_ID: taskId,
          user_ID: oMember.user_ID,
          displayName: oMember.displayName,
          email: oMember.email
        })
      );
    }
  }

  async _nextReferenceNumber(req, entity, prefix) {
    this._referenceNumberLocks ??= new Map();
    const oPrevious = this._referenceNumberLocks.get(prefix) || Promise.resolve();
    let fnRelease;
    const oCurrent = new Promise((resolve) => {
      fnRelease = resolve;
    });

    this._referenceNumberLocks.set(prefix, oPrevious.then(() => oCurrent));
    await oPrevious;

    try {
      const oLastReference = await cds.tx(req).run(
        SELECT.one.from(entity).columns("referenceNumber").where({
          referenceNumber: { like: `${prefix}-%` }
        }).orderBy("referenceNumber desc")
      );
      const iLastNumber = Number((oLastReference?.referenceNumber || "").slice(prefix.length + 1)) || 0;

      return `${prefix}-${String(iLastNumber + 1).padStart(6, "0")}`;
    } finally {
      fnRelease();
    }
  }

  async _findUserByPrincipal(req, principal, Users) {
    if (!principal) {
      return null;
    }

    const sPrincipal = String(principal).trim().toLowerCase();
    const aUsers = await this.master.run(
      SELECT.from(Users).where({ isActive: true })
    );
    return aUsers.find((oUser) =>
      ["email", "userPrincipalName", "azureObjectId"].some((sProperty) =>
        String(oUser[sProperty] || "").trim().toLowerCase() === sPrincipal
      )
    ) || null;
  }

  _queryOwner(req) {
    return this._emailFromAuthenticatedUser(req.user) || req.user?.id || "anonymous";
  }

  _parseEmailRecipients(value) {
    return [...new Set(String(value || "")
      .split(/[;,\n]+/)
      .map((sRecipient) => sRecipient.trim())
      .filter(Boolean))];
  }

  _rejectInvalidEmailRecipients(req, recipients, label) {
    const sInvalidRecipient = recipients.find((sRecipient) => !this._looksLikeEmail(sRecipient));

    if (sInvalidRecipient) {
      return req.reject(400, `${label} contains an invalid email address: ${sInvalidRecipient}`);
    }
  }

  _parseAttachmentIds(value) {
    if (value == null || value === "") {
      return null;
    }

    try {
      const vParsed = JSON.parse(value);

      if (Array.isArray(vParsed)) {
        return [...new Set(vParsed.map((sId) => String(sId || "").trim()).filter(Boolean))];
      }
    } catch (oError) {
      // Fall back to comma-separated IDs.
    }

    return [...new Set(String(value)
      .split(/[;,\n]+/)
      .map((sId) => sId.trim())
      .filter(Boolean))];
  }

  async _getEmailAttachmentRows(req, requestId, attachmentIds, ProcessAttachments = this.entities.ProcessAttachments) {
    const aAttachments = await cds.tx(req).run(
      SELECT.from(ProcessAttachments)
        .columns("ID", "referenceNumber", "filename", "mimeType", "status")
        .where({ request_ID: requestId })
    );

    if (attachmentIds === null) {
      return aAttachments;
    }

    const mAttachments = new Map(aAttachments.map((oAttachment) => [oAttachment.ID, oAttachment]));
    const sMissingAttachmentId = attachmentIds.find((sAttachmentId) => !mAttachments.has(sAttachmentId));

    if (sMissingAttachmentId) {
      return req.reject(400, `Attachment ${sMissingAttachmentId} does not belong to this request`);
    }

    return attachmentIds.map((sAttachmentId) => mAttachments.get(sAttachmentId));
  }

  async _rejectIfRequestFilterQueryOwnedByAnotherUser(req, RequestFilterQueries = this.entities.RequestFilterQueries) {
    const sQueryId = req.params?.[0]?.ID || req.data?.ID;

    if (!sQueryId) {
      return req.reject(400, "Filter query ID is required");
    }

    const oQuery = await cds.tx(req).run(SELECT.one.from(RequestFilterQueries).where({ ID: sQueryId }));

    if (!oQuery) {
      return req.reject(404, "Filter query not found");
    }

    if (oQuery.owner !== this._queryOwner(req)) {
      return req.reject(403, "You can only maintain your own filter queries");
    }
  }

  _emailFromAuthenticatedUser(user) {
    const vEmail = user?.attr?.email || user?.attr?.mail || user?.attr?.user_name;
    const sEmail = Array.isArray(vEmail) ? vEmail[0] : vEmail;

    if (this._looksLikeEmail(sEmail)) {
      return sEmail;
    }

    return this._looksLikeEmail(user?.id) ? user.id : "";
  }

  _isTechnicalApiIdentity(req) {
    const oAuthInfo = req?.user?.authInfo;
    const oTokenPayload = oAuthInfo?.token?.getPayload?.()
      || oAuthInfo?.token?.payload
      || {};
    const sGrantType = oAuthInfo?.getGrantType?.()
      || oAuthInfo?.token?.grantType
      || oTokenPayload.grant_type
      || req?.user?.attr?.grant_type
      || "";
    const sNormalizedGrantType = String(sGrantType).trim().toLowerCase();

    return Boolean(
      sNormalizedGrantType === "client_credentials"
      || sNormalizedGrantType === "client_x509"
      || (
        String(req?.user?.id || "").trim().toLowerCase() === "system"
        && req?.user?.is?.("system-user")
      )
    );
  }

  async _deriveTrustedRequestOrigin(req, Users = this.masterEntities.Users) {
    if (this._isTechnicalApiIdentity(req)) {
      return REQUEST_ORIGIN.EXTERNAL_API;
    }

    const oReservationUser = await this._currentReservationUser(req, Users);
    const sUserType = String(oReservationUser?.user?.userType || "INTERNAL").trim().toUpperCase();

    if (sUserType === "VENDOR") {
      return REQUEST_ORIGIN.VENDOR;
    }
    if (sUserType === "TECHNICAL_API") {
      return REQUEST_ORIGIN.EXTERNAL_API;
    }
    return REQUEST_ORIGIN.INTERNAL_USER;
  }

  async _applyTrustedRequestOrigin(req, Users = this.masterEntities.Users) {
    req.data.requestOrigin = await this._deriveTrustedRequestOrigin(req, Users);
    return req.data.requestOrigin;
  }

  _looksLikeEmail(value) {
    return typeof value === "string" && value.includes("@");
  }

  async _currentUserAddress(req, Users) {
    const sPrincipal = req.user?.id || "anonymous";
    const oUser = await this._findUserByPrincipal(req, sPrincipal, Users);

    return oUser ? this._userAddress(oUser) : sPrincipal;
  }

  _userAddress(user) {
    return user.email || user.userPrincipalName || user.displayName;
  }

  _userDisplayName(user) {
    return user.displayName || user.email || user.userPrincipalName;
  }

  _userEmail(user) {
    return user.email || user.userPrincipalName || "";
  }

  _setProcessorSnapshot(target, user) {
    target.processor = this._userDisplayName(user);
    target.processorEmail = this._recordEmail(user.email) || null;
  }

  _setProcessorTeamSnapshot(target, team) {
    target.processorTeamName = team.name || team.teamCode;
    target.processorUser_ID = null;
    target.processor = null;
    target.processorEmail = null;
  }

  _setVendorSnapshot(target, vendor) {
    target.vendorCode = vendor.vendorCode;
    target.vendorName = vendor.vendorName;
  }

  _setCustomerSnapshot(target, customer) {
    target.customerCode = customer.customerCode;
    target.customerName = customer.customerName;
  }

  _setTaskProcessorTeamSnapshot(target, team) {
    target.processorTeamName = team.name || team.teamCode;
    target.processor = null;
    target.processorEmail = null;
    target.processorUser_ID = null;
    target.assignedUser_ID = null;
    target.assignedTo = null;
    target.isTeamTask = true;
  }

  _setTeamMemberSnapshot(target, user) {
    target.displayName = this._userDisplayName(user);
    target.email = this._userEmail(user);
  }

  _getConfigCacheTtlMs() {
    const iConfiguredTtl = Number(process.env.FLOWMATE_CONFIG_CACHE_TTL_MS);

    if (Number.isFinite(iConfiguredTtl) && iConfiguredTtl >= 0) {
      return iConfiguredTtl;
    }

    return DEFAULT_CONFIG_CACHE_TTL_MS;
  }

  _configCacheKey(...aParts) {
    return aParts.map((vPart) => String(vPart || "")).join("::");
  }

  _entityCacheName(entity) {
    return entity?.name || entity?.["@cds.persistence.name"] || String(entity);
  }

  _getConfigCache(sKey) {
    if (!this._configCacheTtlMs || !this._configCache?.has(sKey)) {
      return undefined;
    }

    const oEntry = this._configCache.get(sKey);

    if (oEntry.expiresAt <= Date.now()) {
      this._configCache.delete(sKey);
      return undefined;
    }

    return oEntry.value;
  }

  _setConfigCache(sKey, vValue) {
    if (!this._configCacheTtlMs) {
      return;
    }

    this._configCache.set(sKey, {
      value: vValue,
      expiresAt: Date.now() + this._configCacheTtlMs
    });
  }

  _clearConfigCache() {
    this._configCache?.clear();
  }

  async _isConfiguredStatus(req, StatusEntity, statusCode) {
    if (!statusCode) {
      return false;
    }

    const sCacheKey = this._configCacheKey("status", this._entityCacheName(StatusEntity), statusCode);
    const vCached = this._getConfigCache(sCacheKey);

    if (vCached !== undefined) {
      return vCached;
    }

    const bExists = Boolean(await cds.tx(req).run(
      SELECT.one.from(StatusEntity).where({ code: statusCode })
    ));

    this._setConfigCache(sCacheKey, bExists);

    return bExists;
  }

  async _resolveDelegatedRecipient(req, originalRecipient, Delegations) {
    const sToday = new Date().toISOString().slice(0, 10);
    const oDelegator = await this._findUserByPrincipal(
      req,
      originalRecipient,
      this.masterEntities.Users
    );
    if (!oDelegator) {
      return {
        originalRecipient,
        recipient: originalRecipient,
        delegated: false,
        delegationId: null
      };
    }
    const oDelegation = await this.master.run(
      SELECT.one.from(Delegations).where({
        delegator_ID: oDelegator.ID,
        enabled: true,
        forwardNotifications: true,
        startDate: { "<=": sToday },
        endDate: { ">=": sToday }
      })
    );
    const oDelegate = oDelegation?.delegate_ID
      ? await this._getUser(req, oDelegation.delegate_ID, this.masterEntities.Users)
      : null;

    return {
      originalRecipient,
      recipient: oDelegate?.email || originalRecipient,
      delegated: Boolean(oDelegation),
      delegationId: oDelegation?.ID || null
    };
  }
  _isVendorNotificationStep(step) {
    const v = step?.isVendorNotification;
    return v === true || v === 1 || v === "true" || v === "1";
  }

  _registerAdminFeatureAuthorization() {
    const rejectExcludedFeature = (req) => {
      if (!this._isAdministrator(req)) {
        return req.reject(403, "Only an administrator can access reports or delegation management");
      }
    };
    this.before(["READ", "CREATE", "UPDATE", "DELETE"], "Delegations", rejectExcludedFeature);
    this.before([
      "getReportDashboard", "getReportDrilldown", "exportReportDashboardPdf",
      "getI2pReport", "exportI2pReport", "getI2pReportActivities",
      "getI2pTaskFlows", "notifyI2pReportProcessor"
    ], rejectExcludedFeature);
  }

  _isAdministrator(req) {
    return Boolean(req.user?.is("Admin") || req.user?.is("admin"));
  }

  _canProvisionUsers(req) {
    return Boolean(this._isAdministrator(req) || req.user?.is("UserProvisioning"));
  }

  _canProvisionVendors(req) {
    return Boolean(this._isAdministrator(req) || req.user?.is("VendorProvisioning"));
  }

  _canProvisionCustomers(req) {
    return Boolean(this._isAdministrator(req) || req.user?.is("CustomerProvisioning"));
  }

  _canProvisionTeams(req) {
    return Boolean(this._isAdministrator(req) || req.user?.is("TeamProvisioning"));
  }

  _canProvisionRequests(req) {
    return Boolean(this._isAdministrator(req) || req.user?.is("RequestProvisioning"));
  }

  _canProvisionPaymentCategories(req){
    return Boolean(this._isAdministrator(req) || req.user?.is("PaymentCategoryProvisioning"));
  }

  async _getTaskCompletionContext(req, taskId, Users = this.masterEntities.Users) {
    const task = await this._getTask(req, taskId);

    if (!task) {
      return req.reject(404, `Task ${taskId} was not found`);
    }

    await this._rejectIfTaskAssignedToAnotherUser(req, task, Users);
    await this._rejectIfParentRequestTerminal(req, task.request_ID);

    const request = await this._getRequest(req, task.request_ID);

    if (this._isLockedRequest(request)) {
      return this._rejectLockedRequest(req);
    }

    const steps = await this._getSteps(req, request.subProcessType_code);
    const currentStep = this._findStepByNo(steps, task.stepNo);

    return {
      task,
      request,
      steps,
      currentStep
    };
  }

  async _approveTaskOnly(req, taskId, remarks, Users = this.masterEntities.Users) {
    const { task, request } = await this._getTaskCompletionContext(req, taskId, Users);
    const oBlockingError = this._getTaskProgressionError(task);

    if (oBlockingError) {
      return req.reject(400, oBlockingError);
    }

    const oldStatus = request.status_code || PROCESS_STATUS.IN_PROGRESS;

    await cds.tx(req).run(
      UPDATE(this.entities.ProcessTasks, taskId).set({
        status_code: TASK_STATUS.APPROVED,
        decision: "APPROVED",
        remarks,
        completedAt: this._now()
      })
    );

    await this._writeHistory(req, {
      requestId: task.request_ID,
      stepNo: task.stepNo,
      action: "APPROVED",
      actor: req.user?.id,
      oldStatus,
      newStatus: oldStatus,
      remarks
    });

    return true;
  }

  async _getStepCompletionContext(req, requestId, stepNo, Users = this.masterEntities.Users) {
    const request = await cds.tx(req).run(SELECT.one.from(this.entities.ProcessRequests).where({ ID: requestId }).forUpdate());

    if (!request) {
      return req.reject(404, `Request ${requestId} was not found`);
    }

    if (!request.reservedBy) {
      return req.reject(400, "Reserve the request before completing a guided step");
    }

    //await this._rejectIfRequestReservedByAnotherUser(req, request, Users);

    if (this._isLockedRequest(request)) {
      return this._rejectLockedRequest(req);
    }

    const steps = await this._getSteps(req, request.subProcessType_code);
    const currentStep = this._findStepByNo(steps, stepNo);

    if (!currentStep) {
      return req.reject(400, `Guided step ${stepNo} is not configured for this request type`);
    }
    if (this._isLoaStep(currentStep)) return req.reject(409, "LoA steps are completed through approval decisions only");

    if (Number(request.currentStep || 0) !== Number(currentStep.stepNo || 0)) {
      return req.reject(400, `Complete the current guided step ${request.currentStep} before processing step ${currentStep.stepNo}`);
    }

    return {
      request,
      steps,
      currentStep
    };
  }

  async _analyzeGuidedStepCompletion(req, requestId, stepNo, Users = this.masterEntities.Users) {
    const { steps, currentStep } = await this._getStepCompletionContext(req, requestId, stepNo, Users);
    await this._rejectUnlessGuidedStepCanComplete(req, requestId, steps, currentStep);

    return this._guidedCompletionChoice(req, requestId, steps, currentStep);
  }

  async _completeGuidedStep(req, requestId, stepNo, remarks, progressionMode = "continue", Users = this.masterEntities.Users) {
    const { request, steps, currentStep } = await this._getStepCompletionContext(req, requestId, stepNo, Users);
    if (
      request.subProcessType_code === "NON_PO_CC_PAYMENT" &&
      Number(currentStep.stepNo) === 3
    ) {
      return req.reject(409, "Complete this Credit Card Payment through a settlement request");
    }
    await this._rejectUnlessGuidedStepCanComplete(req, requestId, steps, currentStep);

    return this._advanceGuidedStep(req, requestId, request, steps, currentStep, remarks, progressionMode, {
      action: "STEP_COMPLETED",
      jumpedAction: "STEP_COMPLETED_JUMPED"
    });
  }

  async _resolveGuidedNextStep(req, requestId, request, steps, currentStep, progressionMode) {
    const nextStep = this._getNextStep(steps, currentStep);
    const mandatoryStep = await this._findIncompleteMandatoryTaskStep(req, requestId, steps, {
      afterStepNo: currentStep.stepNo,
      beforeStepNo: nextStep?.stepNo
    });
    const choice = await this._guidedCompletionChoice(req, requestId, steps, currentStep);
    let guidedNextStep = mandatoryStep
      || this._guidedNextStepForProgression(steps, nextStep, choice, progressionMode);

    if (request.loaWorkflowMode === "GUIDED" && request.loaApprovalState !== "APPROVED") {
      const approvalStep = this._findStepByNo(steps, request.loaStepNo);
      if (!approvalStep || !this._isLoaStep(approvalStep)) {
        return req.reject(409, "The configured LoA step is missing");
      }
      if (!guidedNextStep || Number(guidedNextStep.stepNo) >= Number(approvalStep.stepNo)) {
        guidedNextStep = approvalStep;
      }
    }

    return guidedNextStep;
  }

  async _previewGuidedLoa(req, requestId, stepNo, progressionMode = "continue", Users = this.masterEntities.Users) {
    const { request, steps, currentStep } = await this._getStepCompletionContext(
      req, requestId, stepNo, Users
    );
    await this._rejectUnlessGuidedStepCanComplete(req, requestId, steps, currentStep);
    const guidedNextStep = await this._resolveGuidedNextStep(
      req, requestId, request, steps, currentStep, progressionMode
    );

    if (!guidedNextStep || !this._isLoaStep(guidedNextStep)) {
      return {
        requiresConfirmation: false,
        stepNo: null,
        stepName: "",
        amount: null,
        currencyCode: request.currency_code || "",
        ruleCode: "",
        ruleDescription: "",
        requireAllApprovers: false,
        approvers: []
      };
    }

    return this._buildConfiguredLoaPreview(req, request, guidedNextStep);
  }

  async _advanceGuidedStep(req, requestId, request, steps, currentStep, remarks, progressionMode, actionNames) {
    const oldStatus = request.status_code || PROCESS_STATUS.IN_PROGRESS;
    const guidedNextStep = await this._resolveGuidedNextStep(
      req, requestId, request, steps, currentStep, progressionMode
    );
    let sNewRequestStatus = PROCESS_STATUS.COMPLETED;

    if (guidedNextStep) {
      if (request.loaWorkflowMode === "GUIDED" && this._isLoaStep(guidedNextStep)) {
        await this._startConfiguredLoa(req, requestId, guidedNextStep);
        await this._writeHistory(req, { requestId, stepNo: currentStep.stepNo, action: actionNames.action,
          actor: req.user?.id, oldStatus, newStatus: PROCESS_STATUS.PENDING_APPROVAL, remarks });
        return true;
      }
      await this._createTask(req, requestId, guidedNextStep);
      sNewRequestStatus = PROCESS_STATUS.IN_PROGRESS;
      const oDeadline = await this._calculateSlaDeadline(req, request.subProcessType_code, guidedNextStep.slaDays);
      await cds.tx(req).run(
        UPDATE(this.entities.ProcessRequests, requestId).set({
          status_code: sNewRequestStatus,
          currentStep: guidedNextStep.stepNo,
          ...oDeadline,
          completedAt: null
        })
      );
    } else {
      const incompleteStep = await this._findIncompleteGuidedStep(req, requestId, steps, {
        includeClosingSteps: true,
        allowTerminalTasks: true
      });

      if (incompleteStep) {
        return req.reject(400, `Complete step ${incompleteStep.stepNo} - ${incompleteStep.stepName} and approve all its tasks before completing this request`);
      }

      await cds.tx(req).run(
        UPDATE(this.entities.ProcessRequests, requestId).set({
          status_code: sNewRequestStatus,
          currentStep: this._completionStepNo(steps, currentStep),
          completedAt: this._now()
        })
      );
      await this._completePredecessorOnSettlement(req, request);
    }

    await this._writeHistory(req, {
      requestId,
      stepNo: currentStep.stepNo,
      action: progressionMode === "jumpIncomplete" ? actionNames.jumpedAction : actionNames.action,
      actor: req.user?.id,
      oldStatus,
      newStatus: sNewRequestStatus,
      remarks
    });
    await this._notifyRequestFinalStatus(req, requestId, remarks);
    return true;
  }

  async _getTask(req, taskId) {
    return cds.tx(req).run(SELECT.one.from(this.entities.ProcessTasks).where({ ID: taskId }));
  }

  async _getSteps(req, subProcessTypeCode) {
    if (!subProcessTypeCode) {
      return [];
    }

    const sCacheKey = this._configCacheKey("steps", subProcessTypeCode);
    const aCachedSteps = this._getConfigCache(sCacheKey);

    if (aCachedSteps) {
      return aCachedSteps.map((step) => ({ ...step }));
    }

    const aSteps = await cds.tx(req).run(
      SELECT.from(this.entities.ProcessStepConfig)
        .where({ subProcessType_code: subProcessTypeCode })
        .orderBy("stepNo")
    );

    this._setConfigCache(sCacheKey, aSteps.map((step) => ({ ...step })));

    return aSteps;
  }

  // async _resolveLoaRule(req, LoaApproval, amount, request = {}) {
  //   const aRules = await cds.tx(req).run(
  //     SELECT.from(LoaApproval).columns(
  //       "ruleCode", "description", "minimumAmount", "maximumAmount", "minimumInclusive", "maximumInclusive",
  //       "approvalMode", "approverRoleCodes", "requireAllApprovers", "directUserAssignment", "approverUserIds",
  //       "subProcessType_code", "conditionCode", "priority", "isActive",
  //       "amount", "operator_code", "roleCode"
  //     )
  //   );
  //   let oWinner = null;

  //   for (const oRule of aRules) {
  //     if (oRule.isActive === false
  //       || (oRule.subProcessType_code && oRule.subProcessType_code !== request.subProcessType_code)
  //       || !this._matchesLoaCondition(oRule.conditionCode, request)) {
  //       continue;
  //     }

  //     const bStructuredRule = Boolean(oRule.ruleCode);
  //     let bMatches = false;

  //     if (bStructuredRule) {
  //       const bAboveMinimum = oRule.minimumAmount === null || oRule.minimumAmount === undefined
  //         || (oRule.minimumInclusive === false ? amount > Number(oRule.minimumAmount) : amount >= Number(oRule.minimumAmount));
  //       const bBelowMaximum = oRule.maximumAmount === null || oRule.maximumAmount === undefined
  //         || (oRule.maximumInclusive === false ? amount < Number(oRule.maximumAmount) : amount <= Number(oRule.maximumAmount));
  //       bMatches = bAboveMinimum && bBelowMaximum;
  //     } else {
  //       const fThreshold = Number(oRule.amount);
  //       bMatches = Number.isFinite(fThreshold) && this._evaluateLoaOperator(amount, oRule.operator_code, fThreshold);
  //     }

  //     if (!bMatches) {
  //       continue;
  //     }

  //     if (!oWinner || this._loaRuleRank(oRule) > this._loaRuleRank(oWinner)) {
  //       oWinner = oRule;
  //     }
  //   }

  //   return oWinner;
  // }

  async _resolveLoaRule(req, LoaApproval, amount, request = {}) {
    const aRules = await cds.tx(req).run(
      SELECT.from(LoaApproval).columns(
        "ruleCode", "description", "minimumAmount", "maximumAmount", "minimumInclusive", "maximumInclusive",
        "approvalMode", "approverRoleCodes", "requireAllApprovers", "directUserAssignment", "approverUserIds",
        "subProcessType_code", "requestingDivision_code", "conditionCode", "priority", "isActive",
        "amount", "operator_code", "roleCode"
      )
    );

    const sRequestingDivisionCode = String(request.requestingDivision_code || "").trim();
    const bTaxRequest = sRequestingDivisionCode === "Tax";
    let oWinner = null;

    for (const oRule of aRules) {
      const sRuleDivisionCode = String(oRule.requestingDivision_code || "").trim();
      if (
        oRule.isActive === false ||
        (oRule.subProcessType_code && oRule.subProcessType_code !== request.subProcessType_code) ||
        // Non-Tax / blank requests must use only normal rules.
        (!bTaxRequest && sRuleDivisionCode) ||
        // Tax can use a Tax-specific rule or fall back to a normal blank rule.
        (bTaxRequest && sRuleDivisionCode && sRuleDivisionCode !== "Tax") ||
        !this._matchesLoaCondition(oRule.conditionCode, request)
      ) {
        continue;
      }

      const bStructuredRule = Boolean(oRule.ruleCode);
      let bMatches = false;

      if (bStructuredRule) {
        const bAboveMinimum = oRule.minimumAmount === null || oRule.minimumAmount === undefined
          || (oRule.minimumInclusive === false ? amount > Number(oRule.minimumAmount) : amount >= Number(oRule.minimumAmount));
        const bBelowMaximum = oRule.maximumAmount === null || oRule.maximumAmount === undefined
          || (oRule.maximumInclusive === false ? amount < Number(oRule.maximumAmount) : amount <= Number(oRule.maximumAmount));
        bMatches = bAboveMinimum && bBelowMaximum;
      } else {
        const fThreshold = Number(oRule.amount);
        bMatches = Number.isFinite(fThreshold) && this._evaluateLoaOperator(amount, oRule.operator_code, fThreshold);
      }

      if (!bMatches) {
        continue;
      }

      if (!oWinner || this._loaRuleRank(oRule, sRequestingDivisionCode) > this._loaRuleRank(oWinner, sRequestingDivisionCode) ) {
        oWinner = oRule;
      }
    }

    return oWinner;
  }

  async _resolveLoaRole(req, LoaApproval, amount, request = {}) {
    const oWinner = await this._resolveLoaRule(req, LoaApproval, amount, request);
    if (!oWinner) {
      return "";
    }
    return oWinner.directUserAssignment
      ? "DIRECT_USER"
      : (oWinner.approverRoleCodes || oWinner.roleCode || "");
  }

  async _validateLoaSelectedApprovers(req, value, rule, Users = this.masterEntities.Users) {
    if (typeof value !== "string" || value.length > 2000) {
      return req.reject(400, "Select at least one eligible LoA approver");
    }
    const ids = [...new Set(value.split(";").map((id) => id.trim()).filter(Boolean))];
    if (!ids.length || ids.some((id) => !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id))) {
      return req.reject(400, "Select at least one valid LoA approver");
    }
    const users = await this.master.run(SELECT.from(Users).columns("ID", "role_code")
      .where({ isActive: true, ID: { in: ids } }));
    const byId = new Map(users.map((user) => [String(user.ID).toLowerCase(), user]));
    const allowedUsers = new Set(String(rule.approverUserIds || "").split(";").map((id) => id.trim().toLowerCase()).filter(Boolean));
    const allowedRoles = new Set(String(rule.approverRoleCodes || rule.roleCode || "").split(";").map((role) => role.trim()).filter(Boolean));
    const direct = this._booleanValue(rule.directUserAssignment);
    if (ids.some((id) => {
      const user = byId.get(id.toLowerCase());
      return !user || (direct ? !allowedUsers.has(id.toLowerCase()) : !allowedRoles.has(user.role_code));
    })) {
      return req.reject(409, "One or more selected LoA approvers are inactive or no longer eligible for the matching approval rule");
    }
    return [...new Set(ids.map((id) => byId.get(id.toLowerCase()).ID))].join(";");
  }

  _matchesLoaCondition(conditionCode, request) {
    if (!conditionCode) return true;

    if (conditionCode === "NOTE_36") {
      return ["NON_PO_IMPORT_TRC", "NON_PO_IMPORT_ICL", "NON_PO_IMPORT_DGC_ADV", "NON_PO_IMPORT_DGC_DIRECT", "PO_IMPORT_TRC", "PO_IMPORT_ICL", "PO_IMPORT_DGC_ADV", "PO_IMPORT_DGC_DIRECT"]
        .includes(request.subProcessType_code);
    }

    // Notes 34 and 35 require a precise business discriminator that is not
    // currently captured by the request. Their matrix rows remain inactive.
    return false;
  }

  _loaRuleRank(rule, requestingDivisionCode = "") {
    const priority = Number(rule.priority || 0);
    const structured = rule.ruleCode ? 1 : 0;
    const subtypeSpecific = rule.subProcessType_code ? 1 : 0;
    const taxSpecific =
    requestingDivisionCode === "Tax" &&
    String(rule.requestingDivision_code || "").trim() === "Tax"
      ? 1
      : 0;
    const upper = rule.maximumAmount === null || rule.maximumAmount === undefined
      ? Number.MAX_SAFE_INTEGER
      : Number(rule.maximumAmount);
    return taxSpecific * 1e21 + subtypeSpecific * 1e20 + priority * 1e18 + structured * 1e17 - upper;
  }

  _booleanValue(value) {
    return value === true || value === 1 || String(value || "").trim().toLowerCase() === "true";
  }

  _evaluateLoaOperator(amount, operator, threshold) {
    return {
      "=": amount === threshold,
      "!=": amount !== threshold,
      "<": amount < threshold,
      "<=": amount <= threshold,
      ">": amount > threshold,
      ">=": amount >= threshold
    }[operator] || false;
  }

  _getInitialGuidedStep(steps) {
    if (!steps.length) {
      return null;
    }

    return steps.find((step) => !this._isClosingStep(step)) || null;
  }

  _getNextStep(steps, currentStep) {
    if (!currentStep) {
      return null;
    }

    return this._findStepByNo(steps, this._getNextStepNo(steps, currentStep.stepNo));
  }

  _getNextStepNo(steps, currentStepNo) {
    return steps.find((step) => Number(step.stepNo || 0) > Number(currentStepNo || 0))?.stepNo;
  }

  _getPreviousStep(steps, currentStepNo) {
    const previousSteps = steps.filter((step) => step.stepNo < currentStepNo);
    return previousSteps[previousSteps.length - 1] || null;
  }

  _isFinalGuidedStep(steps, currentStep) {
    if (!currentStep) {
      return false;
    }

    const nextStep = this._getNextStep(steps, currentStep);

    return !nextStep;
  }

  _completionStepNo(steps, currentStep) {
    return steps[steps.length - 1]?.stepNo || currentStep.stepNo;
  }

async _completePredecessorOnSettlement(req, request) {
  const sSubType = request?.subProcessType_code;

  if (sSubType === "NON_PO_CC_SETTLEMENT") {
    return this._completeCcPaymentsOnSettlement(req, request);
  }
  if (ADV_SETTLEMENT_SUBTYPES.has(sSubType)) {
    return this._completeAdvancePaymentOnSettlement(req, request);
  }
}

async _completeAdvancePaymentOnSettlement(req, request) {
  if (!request.predecessor_ID) {
    return;
  }

  const oPredecessor = await cds.tx(req).run(
    SELECT.one.from(this.entities.ProcessRequests)
      .where({ ID: request.predecessor_ID })
      .forUpdate()
  );

  // Only an advance payment request is closed by its settlement
  if (!oPredecessor || !ADVANCE_PAYMENT_SUBTYPES.has(oPredecessor.subProcessType_code)) {
    return;
  }

  await this._completePaymentsViaSettlement(req, request, [oPredecessor]);
}

async _completeCcPaymentsOnSettlement(req, request) {
  const tx = cds.tx(req);
  const { SettlementEntries } = cds.entities("flowmate.db");

  const aEntries = await tx.run(
    SELECT.from(SettlementEntries)
      .columns("paymentRequestRef_ID")
      .where({ request_ID: request.ID })
  );
  const aPaymentIds = [...new Set(
    aEntries.map((oEntry) => oEntry.paymentRequestRef_ID).filter(Boolean)
  )];

  if (!aPaymentIds.length) {
    return;
  }

  const aPayments = await tx.run(
    SELECT.from(this.entities.ProcessRequests)
      .where({
        ID: { in: aPaymentIds },
        subProcessType_code: "NON_PO_CC_PAYMENT"
      })
      .forUpdate()
  );

  await this._completePaymentsViaSettlement(req, request, aPayments);
}
async _completePaymentsViaSettlement(req, settlement, payments) {
  const tx = cds.tx(req);
  const { ProcessRequests, ProcessTasks } = this.entities;
  const sSettlementRef = settlement.referenceNumber || settlement.ID;

  // Completed / rejected payments need no action
  const aPayments = payments.filter((oPayment) => oPayment && !this._isLockedRequest(oPayment));

  if (!aPayments.length) {
    return;
  }

  // ---- 1. Validate every payment first ----
  const aProblems = [];
  const mLastStepNo = new Map();

  for (const oPayment of aPayments) {
    const sRef = oPayment.referenceNumber || oPayment.ID;
    const aSteps = await this._getSteps(req, oPayment.subProcessType_code);
    const oLastStep = aSteps[aSteps.length - 1];
    const iLastStepNo = Number(oLastStep?.stepNo || 0);
    mLastStepNo.set(oPayment.ID, iLastStepNo);

    if (oPayment.status_code === PROCESS_STATUS.PENDING_APPROVAL) {
      aProblems.push(`${sRef} is still awaiting LoA approval`);
      continue;
    }

    // Must be at the final step
    if (iLastStepNo && Number(oPayment.currentStep || 0) < iLastStepNo) {
      aProblems.push(
        `${sRef} is at step ${oPayment.currentStep || 0}; it must reach the final step ${iLastStepNo}${oLastStep.stepName ? ` (${oLastStep.stepName})` : ""}`
      );
    }

    // No pending work before the final step
    const aPendingTasks = await tx.run(
      SELECT.from(ProcessTasks)
        .columns("taskName", "stepNo", "status_code")
        .where({
          request_ID: oPayment.ID,
          status_code: { in: [TASK_STATUS.OPEN, TASK_STATUS.SENT_BACK] }
        })
    );

    if (aPendingTasks.length) {
      const sTasks = aPendingTasks
        .map((oTask) => `${oTask.taskName || "Task"} (step ${oTask.stepNo})`)
        .join(", ");
      aProblems.push(`${sRef} has ${aPendingTasks.length} pending task(s): ${sTasks}`);
    }
  }

  if (aProblems.length) {
    return req.reject(
      409,
      `Settlement request ${sSettlementRef} cannot be completed yet. ` +
      `Please complete the following payment request(s) first: ${aProblems.join("; ")}.`
    );
  }

  // ---- 2. All payments are ready: complete them ----
  for (const oPayment of aPayments) {
    // await tx.run(
    //   UPDATE(ProcessTasks).set({
    //     status_code: TASK_STATUS.APPROVED,
    //     decision: "APPROVED",
    //     remarks: `Completed with settlement request ${sSettlementRef}`,
    //     completedAt: this._now()
    //   }).where({
    //     request_ID: oPayment.ID,
    //     stepNo: mLastStepNo.get(oPayment.ID),
    //     status_code: { in: [TASK_STATUS.OPEN] }
    //   })
    // );

    await tx.run(
      UPDATE(ProcessRequests, oPayment.ID).set({
        status_code: PROCESS_STATUS.COMPLETED,
        completedAt: this._now()
      })
    );

    await this._writeHistory(req, {
      requestId: oPayment.ID,
      stepNo: oPayment.currentStep || 0,
      action: "COMPLETED_VIA_SETTLEMENT",
      actor: req.user?.id,
      oldStatus: oPayment.status_code,
      newStatus: PROCESS_STATUS.COMPLETED,
      remarks: `Completed automatically because settlement request ${sSettlementRef} was completed`
    });
    await this._notifyRequestFinalStatus(req, oPayment.ID, `Completed with settlement request ${sSettlementRef}`);
  }
}

  _getTaskProgressionError(task, request, currentStep) {
    const sTaskStatus = this._taskStatusCode(task);

    if (![TASK_STATUS.OPEN, TASK_STATUS.SENT_BACK].includes(sTaskStatus)) {
      return "Only open or sent back tasks can be completed";
    }

    return null;
  }

  async _findIncompleteMandatoryTaskStep(req, requestId, steps, options = {}) {
    const aRelevantSteps = steps
      .filter((step) => !this._isClosingStep(step))
      .filter((step) => options.afterStepNo == null || step.stepNo > options.afterStepNo)
      .filter((step) => options.beforeStepNo == null || step.stepNo < options.beforeStepNo)
      .filter((step) => options.assumeCompletedStepNo == null || Number(step.stepNo || 0) !== Number(options.assumeCompletedStepNo || 0));

    if (!aRelevantSteps.length) {
      return null;
    }

    const aTasks = await cds.tx(req).run(
      SELECT.from(this._dbProcessTasksEntity()).where({ request_ID: requestId })
    );
    const mTasksByStep = aTasks.reduce((mResult, task) => {
      const sStepNo = String(Number(task.stepNo || 0));
      const aStepTasks = mResult.get(sStepNo) || [];

      aStepTasks.push(task);
      mResult.set(sStepNo, aStepTasks);
      return mResult;
    }, new Map());

    return aRelevantSteps.find((step) => {
      const aStepTasks = mTasksByStep.get(String(Number(step.stepNo || 0))) || [];

      return aStepTasks.some((task) => this._isMandatoryTask(task) && this._taskStatusCode(task) !== TASK_STATUS.APPROVED);
    }) || null;
  }

  async _findIncompleteGuidedStep(req, requestId, steps, options = {}) {
    const aTasks = await cds.tx(req).run(
      SELECT.from(this._dbProcessTasksEntity()).where({ request_ID: requestId })
    );

    return this._findIncompleteStep(steps, this._tasksByStep(aTasks), options)
      || this._findIncompleteUnconfiguredTaskStep(aTasks, steps, options);
  }

  async _guidedCompletionChoice(req, requestId, steps, currentStep) {
    const nextStep = this._getNextStep(steps, currentStep);
    const oEmptyChoice = {
      requiresDecision: false,
      nextStepNo: nextStep?.stepNo || null,
      nextStepName: nextStep?.stepName || "",
      incompleteStepNo: null,
      incompleteStepName: "",
      nextStepCompleted: false
    };

    if (!nextStep) {
      return oEmptyChoice;
    }

    const aTasks = await cds.tx(req).run(
      SELECT.from(this._dbProcessTasksEntity()).where({ request_ID: requestId })
    );
    const mTasksByStep = this._tasksByStep(aTasks);
    const aNextStepTasks = mTasksByStep.get(String(Number(nextStep.stepNo || 0))) || [];

    if (!this._areStepTasksComplete(aNextStepTasks)) {
      return oEmptyChoice;
    }

    const incompleteStep = this._findIncompleteStep(steps, mTasksByStep, {
      afterStepNo: nextStep.stepNo,
      includeClosingSteps: true
    });

    if (!incompleteStep) {
      return {
        ...oEmptyChoice,
        nextStepCompleted: true
      };
    }

    return {
      requiresDecision: true,
      nextStepNo: nextStep.stepNo,
      nextStepName: nextStep.stepName || "",
      incompleteStepNo: incompleteStep.stepNo,
      incompleteStepName: incompleteStep.stepName || "",
      nextStepCompleted: true
    };
  }

  _guidedNextStepForProgression(steps, nextStep, choice, progressionMode) {
    if (!nextStep) {
      return null;
    }

    if (progressionMode === "retriggerNext") {
      return nextStep;
    }

    if ((progressionMode === "jumpIncomplete" || progressionMode === "continue") && choice.requiresDecision) {
      return this._findStepByNo(steps, choice.incompleteStepNo);
    }

    if (progressionMode === "continue" && choice.nextStepCompleted) {
      return nextStep;
    }

    return nextStep;
  }

  _findIncompleteStep(steps, tasksByStep, options = {}) {
    return steps
      .filter((step) => options.includeClosingSteps || !this._isClosingStep(step))
      .filter((step) => options.afterStepNo == null || step.stepNo > options.afterStepNo)
      .filter((step) => options.beforeStepNo == null || step.stepNo < options.beforeStepNo)
      .filter((step) => options.assumeCompletedStepNo == null || Number(step.stepNo || 0) !== Number(options.assumeCompletedStepNo || 0))
      .find((step) => {
        const aStepTasks = tasksByStep.get(String(Number(step.stepNo || 0))) || [];

        return !(options.allowTerminalTasks
          ? this._areStepTasksFinalized(aStepTasks)
          : this._areStepTasksComplete(aStepTasks));
      }) || null;
  }

  _findIncompleteUnconfiguredTaskStep(tasks, steps, options = {}) {
    const task = tasks
      .filter((oTask) => options.afterStepNo == null || Number(oTask.stepNo || 0) > Number(options.afterStepNo || 0))
      .filter((oTask) => options.beforeStepNo == null || Number(oTask.stepNo || 0) < Number(options.beforeStepNo || 0))
      .filter((oTask) => options.assumeCompletedStepNo == null || Number(oTask.stepNo || 0) !== Number(options.assumeCompletedStepNo || 0))
      .find((oTask) =>
        !(options.allowTerminalTasks
          ? this._isTaskFinalized(oTask)
          : this._taskStatusCode(oTask) === TASK_STATUS.APPROVED) &&
        !this._findStepByNo(steps, oTask.stepNo)
      );

    return task
      ? {
        stepNo: task.stepNo || 0,
        stepName: task.taskName || `Task ${task.referenceNumber || task.ID || ""}`
      }
      : null;
  }

  _tasksByStep(tasks) {
    return tasks.reduce((mResult, task) => {
      const sStepNo = String(Number(task.stepNo || 0));
      const aStepTasks = mResult.get(sStepNo) || [];

      aStepTasks.push(task);
      mResult.set(sStepNo, aStepTasks);
      return mResult;
    }, new Map());
  }

  _areStepTasksComplete(tasks) {
    return tasks.some((task) => this._taskStatusCode(task) === TASK_STATUS.APPROVED)
      && tasks.every((task) => this._taskStatusCode(task) === TASK_STATUS.APPROVED
      || (task.decision === "SUPERSEDED" && task.isLoaApproval));
  }

  _areStepTasksFinalized(tasks) {
    return Boolean(tasks.length) && tasks.every((task) => this._isTaskFinalized(task));
  }

  _isTaskFinalized(task) {
    const sStatus = this._taskStatusCode(task);
    const sDecision = String(task?.decision || "").toUpperCase();

    return [TASK_STATUS.APPROVED, TASK_STATUS.CANCELLED, "SUSPENDED", "SUPERSEDED"].includes(sStatus)
      || sDecision === "SUPERSEDED";
  }

  _isOpenLikeTask(task) {
    return [TASK_STATUS.OPEN, TASK_STATUS.SENT_BACK].includes(this._taskStatusCode(task));
  }

  _isMandatoryTask(task) {
    return task?.isMandatory === true || task?.isMandatory === "true" || task?.isMandatory === 1;
  }

  _taskStatusCode(task) {
    return String(task?.status_code?.code || task?.status_code || "").toUpperCase();
  }

  _dbProcessTasksEntity() {
    return cds.entities("flowmate.db").ProcessTasks;
  }

  async _hasIncompleteTasksForStep(req, requestId, stepNo) {
    const aTasks = await cds.tx(req).run(
      SELECT.from(this._dbProcessTasksEntity())
        .columns("status_code")
        .where({ request_ID: requestId, stepNo })
    );

    return Boolean(aTasks.length) && !this._areStepTasksComplete(aTasks);
  }

  async _rejectUnlessGuidedStepCanComplete(req, requestId, steps, currentStep) {
    if (this._isFinalGuidedStep(steps, currentStep)) {
      const incompleteStep = await this._findIncompleteGuidedStep(req, requestId, steps, {
        includeClosingSteps: true,
        allowTerminalTasks: true
      });

      if (incompleteStep) {
        return req.reject(400, `Complete step ${incompleteStep.stepNo} - ${incompleteStep.stepName} and approve all its tasks before completing this request`);
      }

      return;
    }

    const aTasks = await cds.tx(req).run(
      SELECT.from(this._dbProcessTasksEntity())
        .columns("status_code", "isMandatory")
        .where({ request_ID: requestId, stepNo: currentStep.stepNo })
    );
    const aMandatoryTasks = aTasks.filter((task) => this._isMandatoryTask(task));

    if (aMandatoryTasks.length && !aMandatoryTasks.every((task) => this._taskStatusCode(task) === TASK_STATUS.APPROVED)) {
      return req.reject(400, `Approve all mandatory tasks for step ${currentStep.stepNo} before completing the guided step`);
    }
  }

  async _rejectUnlessStepTasksApproved(req, requestId, stepNo) {
    const aTasks = await cds.tx(req).run(
      SELECT.from(this._dbProcessTasksEntity())
        .columns("status_code")
        .where({ request_ID: requestId, stepNo })
    );

    if (!this._areStepTasksComplete(aTasks)) {
      return req.reject(400, `Approve all tasks for step ${stepNo} before completing the guided step`);
    }
  }

  async _rejectUnlessStepHasSentBackTask(req, requestId, stepNo) {
    const aTasks = await cds.tx(req).run(
      SELECT.from(this._dbProcessTasksEntity())
        .columns("status_code")
        .where({ request_ID: requestId, stepNo })
    );
    const bHasSentBackTask = aTasks.some((task) => this._taskStatusCode(task) === TASK_STATUS.SENT_BACK);

    if (!bHasSentBackTask) {
      return req.reject(400, `At least one task for step ${stepNo} must be sent back before sending back the guided step`);
    }
  }

  _isClosingStep(step) {
    return /closed|complete|completed/i.test(step.stepName || "");
  }

  _findStepByNo(steps, stepNo) {
    return steps.find((step) => Number(step.stepNo || 0) === Number(stepNo || 0)) || null;
  }

  async _createLoaApprovalTasks(req, request, Users = this.masterEntities.Users, previousStatus = PROCESS_STATUS.DRAFT) {
    const existing = await cds.tx(req).run(SELECT.one.from(this.entities.ProcessTasks).columns("ID")
      .where({ request_ID: request.ID, isLoaApproval: true, status_code: TASK_STATUS.OPEN }));
    if (existing) return;
    const bDirectUsers = request.loaApproverSource === "USER";
    const aRoleCodes = [...new Set(String(request.role || "")
      .split(";")
      .map((value) => value.trim())
      .filter(Boolean))];
    const aDirectUserIds = [...new Set(String(request.loaApproverUserIds || "")
      .split(";")
      .map((value) => value.trim())
      .filter(Boolean))];

    if ((!bDirectUsers && !aRoleCodes.length) || (bDirectUsers && !aDirectUserIds.length)) {
      return req.reject(400, bDirectUsers
        ? "The matching LoA rule does not contain a direct approver"
        : "The matching LoA rule does not contain an approver role");
    }

    let aApprovers;
    if (bDirectUsers) {
      aApprovers = await this.master.run(
        SELECT.from(Users)
          .columns("ID", "displayName", "email", "userPrincipalName", "role_code")
          .where({ isActive: true, ID: { in: aDirectUserIds } })
      );
      const oApproversById = new Map(aApprovers.map((approver) => [String(approver.ID), approver]));
      const aMissingUsers = aDirectUserIds.filter((userId) => !oApproversById.has(String(userId)));
      if (aMissingUsers.length) {
        return req.reject(409, `Direct approver user(s) are no longer active: ${aMissingUsers.join(", ")}`);
      }
      aApprovers = aDirectUserIds.map((userId) => oApproversById.get(String(userId)));
    } else {
      aApprovers = await this.master.run(
        SELECT.from(Users)
          .columns("ID", "displayName", "email", "userPrincipalName", "role_code")
          .where({ isActive: true, role_code: { in: aRoleCodes } })
      );
    }

    if (!aApprovers.length) {
      return req.reject(409, bDirectUsers
        ? "No active direct LoA approver is maintained"
        : `No active user is assigned to the required LoA role(s): ${aRoleCodes.join(", ")}`);
    }
    if (request.loaWorkflowMode === "GUIDED" && request.loaBeforeProcessing && !bDirectUsers) {
      const memberships = await Promise.all(aApprovers.map((user) => this._activeTeamIdsForUser(user.ID)));
      aApprovers = aApprovers.filter((user, index) => memberships[index].includes(request.processorTeam_ID));
      if (!aApprovers.length) {
        return req.reject(409, "No eligible LoA approver belongs to the request's processor team. Maintain the approver's role and active team membership first");
      }
    }

    for (const approver of aApprovers) {
      const sTaskId = cds.utils.uuid();
      const sReferenceNumber = await this._nextReferenceNumber(req, this.entities.ProcessTasks, "TSK");
      const sDisplayName = this._userDisplayName(approver);
      const sEmail = this._userEmail(approver);
      const task = {
        ID: sTaskId,
        assignedAt: this._now(),
        slaStartedAt: request.slaStartedAt || null,
        slaDueAt: request.slaDueAt || null,
        slaDaysSnapshot: request.reportingSlaDays ?? null,
        referenceNumber: sReferenceNumber,
        request_ID: request.ID,
        assignedUser_ID: approver.ID,
        assignedUserEmail: this._recordEmail(approver.email) || null,
        processorUser_ID: approver.ID,
        processor: sDisplayName,
        processorEmail: sEmail,
        stepNo: request.loaWorkflowMode === "GUIDED" ? request.loaStepNo : 0,
        taskName: "LoA Approval",
        assignedTo: sDisplayName,
        role: bDirectUsers ? "DIRECT_USER" : approver.role_code,
        isMandatory: true,
        isTeamTask: false,
        isLoaApproval: true,
        status_code: TASK_STATUS.OPEN
      };
      await cds.tx(req).run(INSERT.into(this.entities.ProcessTasks).entries(task));
      await this._notifyTaskAssignment(req, { task });
    }

    await this._writeHistory(req, {
      requestId: request.ID,
      stepNo: request.loaWorkflowMode === "GUIDED" ? request.loaStepNo : 0,
      action: "LOA_APPROVAL_REQUESTED",
      actor: req.user?.id,
      oldStatus: previousStatus,
      newStatus: PROCESS_STATUS.PENDING_APPROVAL,
      remarks: bDirectUsers
        ? `Approval requested from ${aApprovers.length} selected direct user(s)`
        : `Approval requested from ${aApprovers.length} eligible user(s) for role(s) ${aRoleCodes.join(", ")}`
    });
  }

  async _decideLoaApproval(req, task, decision, remarks, Users = this.masterEntities.Users) {
    if (!task) return req.reject(404, "LoA approval task was not found");
    if (!task.isLoaApproval) return req.reject(400, "The selected task is not an LoA approval task");
    await this._rejectIfTaskAssignedToAnotherUser(req, task, Users);

    const request = await cds.tx(req).run(SELECT.one.from(this.entities.ProcessRequests).where({ ID: task.request_ID }).forUpdate());
    if (!request) return req.reject(404, "The request for this approval was not found");
    task = await this._getTask(req, task.ID);
    if (!task || task.status_code !== TASK_STATUS.OPEN) return req.reject(409, "This approval task has already been decided");
    if (request.loaWorkflowMode === "GUIDED" && Number(task.stepNo) !== Number(request.loaStepNo)) {
      return req.reject(409, "This task does not belong to the request's active LoA step");
    }
    if (!this._isAdministrator(req) && request.loaWorkflowMode !== "GUIDED") {
      const oReservationUser = await this._currentReservationUser(req, Users);
      const bDirectApprover = request.loaApproverSource === "USER";
      const aTeamIds = bDirectApprover ? [] : await this._activeTeamIdsForUser(oReservationUser.user.ID);
      if (!bDirectApprover && (!request.processorTeam_ID || !aTeamIds.includes(request.processorTeam_ID))) {
        return req.reject(403, "Only an active member of the request's processor team can decide this LoA approval");
      }
    }
    if (request.status_code !== PROCESS_STATUS.PENDING_APPROVAL) {
      return req.reject(409, "This request is no longer pending LoA approval");
    }

    const bApproved = decision === "APPROVED";
    const tx = cds.tx(req);
    await tx.run(UPDATE(this.entities.ProcessTasks, task.ID).set({
      status_code: bApproved ? TASK_STATUS.APPROVED : TASK_STATUS.REJECTED,
      decision,
      remarks,
      completedAt: this._now()
    }));

    // A multi-level rule keeps the request pending until every generated approval task
    // has approved. Rejection still terminates the approval immediately.
    const bRequiresAll = this._booleanValue(request.loaRequiresAll);
    if (bApproved && bRequiresAll) {
      const aPendingApprovals = await tx.run(SELECT.from(this.entities.ProcessTasks).columns("ID")
        .where({ request_ID: task.request_ID, isLoaApproval: true, status_code: TASK_STATUS.OPEN }));
      if (aPendingApprovals.length) {
        await this._writeHistory(req, {
          requestId: task.request_ID,
          stepNo: request.loaWorkflowMode === "GUIDED" ? request.loaStepNo : 0,
          action: "LOA_APPROVAL_PARTIALLY_APPROVED",
          actor: req.user?.id,
          oldStatus: PROCESS_STATUS.PENDING_APPROVAL,
          newStatus: PROCESS_STATUS.PENDING_APPROVAL,
          remarks: `${aPendingApprovals.length} approval(s) still required`
        });
        return true;
      }
    } else if (!bApproved || !bRequiresAll) {
      await tx.run(UPDATE(this.entities.ProcessTasks).set({
        status_code: TASK_STATUS.CANCELLED,
        decision: "SUPERSEDED",
        completedAt: this._now()
      }).where({
        request_ID: task.request_ID,
        isLoaApproval: true,
        status_code: TASK_STATUS.OPEN,
        ID: { "!=": task.ID }
      }));
    }

    await tx.run(UPDATE(this.entities.ProcessRequests, task.request_ID).set({
      status_code: bApproved ? PROCESS_STATUS.DRAFT : PROCESS_STATUS.REJECTED,
      loaApprovalState: bApproved ? "APPROVED" : "REJECTED",
      completedAt: bApproved ? null : this._now()
    }));

    const oReservationUser = await this._currentReservationUser(req, Users);
    const oApprover = oReservationUser.user;

    let configuredStatus;
    if (request.loaWorkflowMode === "GUIDED") {
      configuredStatus = await this._resumeConfiguredLoa(req, request, task, bApproved);
    } else if (bApproved) {
      await this._ensureInitialGuidedTask(req, task.request_ID, {
        ...request,
        status_code: PROCESS_STATUS.DRAFT
      }, {
        updateRequest: true,
        autoCompleteSteps: 2,
        autoCompleteReason: "Auto-completed after LoA approval",
        autoCompleteOwner: oApprover
      });
    }else {
      await this._closeLeadingStepsOnLoaRejection(req, task.request_ID, {
        ...request,
        status_code: PROCESS_STATUS.REJECTED
      }, remarks, oApprover);
    }

    await this._writeHistory(req, {
      requestId: task.request_ID,
      stepNo: request.loaWorkflowMode === "GUIDED" ? request.loaStepNo : 0,
      action: bApproved ? "LOA_APPROVED" : "LOA_REJECTED",
      actor: req.user?.id,
      oldStatus: PROCESS_STATUS.PENDING_APPROVAL,
      newStatus: configuredStatus || (bApproved ? PROCESS_STATUS.IN_PROGRESS : PROCESS_STATUS.REJECTED),
      remarks
    });
    await this._notifyRequestFinalStatus(req, task.request_ID, remarks);
    return true;
  }
  async _afterProcessRequestCreate(req, request, Users = this.masterEntities.Users) {
    if (!request) {
      return;
    }

    if (request.status_code === PROCESS_STATUS.PENDING_APPROVAL) {
      if (request.loaWorkflowMode === "GUIDED") {
        const steps = await this._getSteps(req, request.subProcessType_code);
        for (const step of steps.filter((entry) => entry.stepNo < request.loaStepNo)) {
          await this._createTask(req, request.ID, step, {
            request,
            autoComplete: true,
            autoCompleteRemarks: "Request raised by requester",
            skipIfExistingStep: true
          });
        }
        await this._startConfiguredLoa(req, request.ID, this._findStepByNo(steps, request.loaStepNo));
        return;
      }
      await this._createLoaApprovalTasks(req, request, Users);
      return;
    }

    const bPendingUac = request.subProcessType_code === "FTK_FACTORING_PENDING_UAC";
    if (bPendingUac && request.requesterUser_ID) {
    const oRequester = await this._getUser(req, request.requesterUser_ID, Users);
    if (oRequester) {
      await this._reserveRequestFor(req, request, {
        user: oRequester,
        displayName: this._userDisplayName(oRequester),
        email: this._userEmail(oRequester),
        principal: oRequester.email
      });
    }
  }

    // if (request.processorTeam_ID && !bPendingUac) {
    //   await this._notifyTeamAssignment(req, {
    //     assignmentType: "PROCESS",
    //     request,
    //     teamId: request.processorTeam_ID,
    //     teamName: request.processorTeamName
    //   });
    // }

    await this._ensureInitialGuidedTask(req, request.ID, request, {
      updateRequest: true,
      autoCompleteSteps: bPendingUac ? 0 : 1,
      autoCompleteReason: "Request raised by requester"
    });
  }

  async _applyLoaApprovalRule(req, subtype, LoaApproval) {
    const data = req.data;
    if (!subtype?.loaApprovalApplicable) {
      data.amount = null;
      data.role = null;
      data.loaRequiresAll = false;
      data.loaApproverSource = null;
      data.loaApproverUserIds = null;
      data.loaApprovalRuleCode = null;
      return;
    }

    const sourceField = LOA_AMOUNT_SOURCE_FIELD[data.subProcessType_code];
    let value = data.amount;
    if (Array.isArray(sourceField)) {
      const values = sourceField
        .map((field) => data[field])
        .filter((entry) => entry !== null && entry !== undefined && entry !== "" && Number.isFinite(Number(entry)))
        .map(Number);
      value = values.length ? Math.max(...values) : null;
    } else if (sourceField) {
      value = data[sourceField];
    }

    const amount = Number(value);
    if (value === null || value === undefined || value === "" || !Number.isFinite(amount)) {
      return req.reject(400, "Amount is required when LoA approval is applicable");
    }

    const rule = await this._resolveLoaRule(req, LoaApproval, amount, {
      ...data,
      subProcessType_code: data.subProcessType_code
    });
    if (!rule) {
      return req.reject(400, `No LoA approval rule is configured for amount ${amount}`);
    }

    const directUsers = this._booleanValue(rule.directUserAssignment);
    data.amount = amount;
    data.role = directUsers ? "DIRECT_USER" : (rule.approverRoleCodes || rule.roleCode || "");
    data.loaRequiresAll = this._booleanValue(rule.requireAllApprovers);
    data.loaApproverSource = directUsers ? "USER" : "ROLE";
    data.loaApproverUserIds = directUsers ? rule.approverUserIds : null;
    data.loaApprovalRuleCode = rule.ruleCode || null;
    if (data.loaBeforeProcessing) {
      data.status_code = PROCESS_STATUS.PENDING_APPROVAL;
      data.currentStep = data.loaStepNo || 0;
    }
  }

 async _reserveRequestFor(req, request, oReservationUser) {
  const oCurrentUser = oReservationUser.user;

  if (!this._isAdministrator(req)) {
    const aTeamIds = await this._activeTeamIdsForUser(oCurrentUser?.ID);
    if (!request.processorTeam_ID || !aTeamIds.includes(request.processorTeam_ID)) {
      return req.reject(403, "Only an active member of the request's processor team can reserve this request");
    }
  }

  const sReservedBy = oReservationUser.displayName;
  const sProcessorEmail = oReservationUser.email || null;

  await cds.tx(req).run(
    UPDATE(this.entities.ProcessRequests, request.ID).set({
      reservedByUser_ID: oCurrentUser?.ID || null,
      reservedByEmail: this._recordEmail(oCurrentUser?.email) || null,
      reservedBy: sReservedBy,
      reservedAt: this._now(),
      processorUser_ID: oCurrentUser?.ID || null,
      processor: sReservedBy,
      processorEmail: sProcessorEmail
    })
  );

  await this._writeHistory(req, {
    requestId: request.ID,
    stepNo: request.currentStep || 0,
    action: "RESERVED",
    actor: req.user?.id,
    oldStatus: request.status_code,
    newStatus: request.status_code,
    remarks: `Request reserved by ${sReservedBy}`
  });

}
  async _ensureInitialGuidedTask(req, requestId, request, options = {}) {
    const oRequest = request?.processType_code ? request : await this._getRequest(req, requestId);
    const steps = await this._getSteps(req, oRequest?.subProcessType_code);
    const firstTaskStep = this._getInitialGuidedStep(steps);

    const bGuided = oRequest?.loaWorkflowMode === "GUIDED";
    const iAutoCompleteSteps = bGuided
      ? (options.autoCompleteSteps === 0
          ? 0   // caller opted out, e.g. Pending UAC
          : (this._isRequesterSubmissionStep(firstTaskStep, oRequest?.requestOrigin)
            && !this._isLoaStep(firstTaskStep) ? 1 : 0))
      : Number(options.autoCompleteSteps || 0);
    if (iAutoCompleteSteps > 0) {
      const vResult = await this._autoCompleteLeadingSteps(
        req,
        requestId,
        oRequest,
        steps,
        iAutoCompleteSteps,
        options.autoCompleteReason || "Auto-completed on request submission",
        options.autoCompleteOwner
      );
      if (vResult !== null) {
        return { steps, firstTaskStep, autoCompleted: vResult };
      }
    }

    if (firstTaskStep) {
      await this._createTask(req, requestId, firstTaskStep, { skipIfExistingStep: true, request: oRequest });

      if (options.updateRequest && (
        Number(oRequest?.currentStep || 0) !== Number(firstTaskStep.stepNo || 0)
        || oRequest?.status_code !== PROCESS_STATUS.IN_PROGRESS
      )) {
        const oDeadline = await this._calculateSlaDeadline(req, oRequest.subProcessType_code, firstTaskStep.slaDays);
        await cds.tx(req).run(
          UPDATE(this.entities.ProcessRequests, requestId).set({
            status_code: PROCESS_STATUS.IN_PROGRESS,
            currentStep: firstTaskStep.stepNo,
            ...oDeadline
          })
        );
      }
    }

    return {
      steps,
      firstTaskStep
    };
  }
    async _autoCompleteLeadingSteps(req, requestId, request, steps, iCount, sReason, oOwner = null) {
    const tx = cds.tx(req);
    const aAutoSteps = steps.filter((step) => !this._isClosingStep(step)).slice(0, iCount);
    if (aAutoSteps.some((step) => this._isLoaStep(step))) return req.reject(409, "An LoA approval step cannot be auto-completed");

    if (!aAutoSteps.length) {
      return null; // nothing configured – caller falls back to normal behaviour
    }

    // Idempotency: if any of these steps already has a task, don't redo it
    const aExisting = await tx.run(
      SELECT.from(this.entities.ProcessTasks)
        .columns("stepNo")
        .where({ request_ID: requestId, isLoaApproval: false })
    );
    const oExistingSteps = new Set(aExisting.map((task) => Number(task.stepNo || 0)));
    if (aAutoSteps.some((step) => oExistingSteps.has(Number(step.stepNo || 0)))) {
      return false;
    }

    const oldStatus = request.status_code || PROCESS_STATUS.DRAFT;

    // 1. Create auto-approved tasks for the leading steps (no notifications)
    for (const step of aAutoSteps) {
      await this._createTask(req, requestId, step, {
        request,
        autoComplete: true,
        autoCompleteRemarks: sReason,
        ownerUser: Number(step.stepNo) === 2 ? oOwner : null
      });
    }

    const oLastAutoStep = aAutoSteps[aAutoSteps.length - 1];
    const oLandingStep = this._getNextStep(steps, oLastAutoStep);
    const sStepList = aAutoSteps.map((step) => step.stepNo).join(", ");

    // 2a. No further step -> request complete
    if (!oLandingStep) {
      await tx.run(
        UPDATE(this.entities.ProcessRequests, requestId).set({
          status_code: PROCESS_STATUS.COMPLETED,
          currentStep: oLastAutoStep.stepNo,
          completedAt: this._now()
        })
      );
      await this._completePredecessorOnSettlement(req, request);
      await this._writeHistory(req, {
        requestId,
        stepNo: oLastAutoStep.stepNo,
        action: "STEP_AUTO_COMPLETED",
        actor: req.user?.id,
        oldStatus,
        newStatus: PROCESS_STATUS.COMPLETED,
        remarks: `Step(s) ${sStepList} auto-completed. ${sReason}`
      });
      return true;
    }

    // 2b. Create the landing step task (sends assignment notification)
    if (request.loaWorkflowMode === "GUIDED" && this._isLoaStep(oLandingStep)) {
      await this._startConfiguredLoa(req, requestId, oLandingStep);
      return true;
    }
    await this._createTask(req, requestId, oLandingStep, { request });

    // 3. Move request to the landing step with its SLA
    const oDeadline = await this._calculateSlaDeadline(
      req, request.subProcessType_code, oLandingStep.slaDays
    );
    await tx.run(
      UPDATE(this.entities.ProcessRequests, requestId).set({
        status_code: PROCESS_STATUS.IN_PROGRESS,
        currentStep: oLandingStep.stepNo,
        ...oDeadline,
        completedAt: null
      })
    );

    // 4. Audit
    await this._writeHistory(req, {
      requestId,
      stepNo: oLastAutoStep.stepNo,
      action: "STEP_AUTO_COMPLETED",
      actor: req.user?.id,
      oldStatus,
      newStatus: PROCESS_STATUS.IN_PROGRESS,
      remarks: `Step(s) ${sStepList} auto-completed; moved to step ${oLandingStep.stepNo}. ${sReason}`
    });
    await this._notifyRequestFinalStatus(req, requestId, sReason);
    return true;
  }
    async _closeLeadingStepsOnLoaRejection(req, requestId, request, remarks, oOwner = null) {
    const tx = cds.tx(req);
    const steps = await this._getSteps(req, request.subProcessType_code);
    const [oFirstStep, oSecondStep] = steps.filter((step) => !this._isClosingStep(step));

    if (!oFirstStep) {
      return false;
    }

    // Idempotency: don't recreate if guided tasks already exist
    const aExisting = await tx.run(
      SELECT.from(this.entities.ProcessTasks)
        .columns("ID")
        .where({ request_ID: requestId, isLoaApproval: false })
    );
    if (aExisting.length) {
      return false;
    }

    // Step 1: requester submission – approved
    await this._createTask(req, requestId, oFirstStep, {
      request,
      autoComplete: true,
      autoDecision: "APPROVED",
      autoCompleteRemarks: "Auto-completed: request raised by requester"
    });

    // Step 2: rejected because LoA was rejected
    if (oSecondStep) {
      await this._createTask(req, requestId, oSecondStep, {
        request,
        autoComplete: true,
        autoDecision: "REJECTED",
        autoCompleteRemarks: `Rejected via LoA approval${remarks ? `: ${remarks}` : ""}`,
        ownerUser: Number(oSecondStep.stepNo) === 2 ? oOwner : null
      });
    }

    const oLastStep = oSecondStep || oFirstStep;

    // Status is already REJECTED; only record where the flow stopped
    await tx.run(
      UPDATE(this.entities.ProcessRequests, requestId).set({
        currentStep: oLastStep.stepNo
      })
    );

    await this._writeHistory(req, {
      requestId,
      stepNo: oLastStep.stepNo,
      action: "STEP_AUTO_REJECTED",
      actor: req.user?.id,
      oldStatus: PROCESS_STATUS.REJECTED,
      newStatus: PROCESS_STATUS.REJECTED,
      remarks: oSecondStep
        ? `Step ${oFirstStep.stepNo} auto-completed; step ${oSecondStep.stepNo} rejected after LoA rejection`
        : `Step ${oFirstStep.stepNo} auto-completed after LoA rejection`
    });

    return true;
  }

  async _createTask(req, requestId, step, options = {}) {
    const request = options.request || await this._getRequest(req, requestId);
    if (this._isLoaStep(step)) {
      if (options.autoComplete) return req.reject(409, "An LoA approval step cannot be auto-completed");
      return this._startConfiguredLoa(req, requestId, step);
    }
    const oPredecessor = this._isVendorNotificationStep(step)
      && request?.subProcessType_code === "FTK_FACTORING_PENDING_UAC"
      && request?.predecessor_ID
      ? await this._getRequest(req, request.predecessor_ID)
      : null;
    const oTaskOwnership = this._taskOwnershipForStep(
      request,
      step,
      oPredecessor,
      options.assignToUser || (options.autoComplete ? options.ownerUser : null)
    );
    const aExistingTasks = await cds.tx(req).run(
      SELECT.from(this.entities.ProcessTasks).where({ request_ID: requestId, stepNo: step.stepNo })
    );
    const oExistingTask = options.skipIfExistingStep
      ? aExistingTasks[0]
      : aExistingTasks.find((task) => this._isOpenLikeTask(task));

    if (oExistingTask) {
      await this._ensureExistingTaskOwnership(req, oExistingTask, oTaskOwnership);
      if (oTaskOwnership.processorTeam_ID) {
        await this._syncTaskTeamMembersFromTeam(req, oExistingTask.ID, oTaskOwnership.processorTeam_ID);
      }
      return;
    }

    const sTaskId = cds.utils.uuid();
    const sReferenceNumber = await this._nextReferenceNumber(req, this.entities.ProcessTasks, "TSK");
    //  const sTaskStatus = options.autoComplete ? TASK_STATUS.APPROVED : TASK_STATUS.OPEN;
      const sAutoDecision = options.autoDecision === "REJECTED" ? "REJECTED" : "APPROVED";
    const sTaskStatus = options.autoComplete
      ? (sAutoDecision === "REJECTED" ? TASK_STATUS.REJECTED : TASK_STATUS.APPROVED)
      : TASK_STATUS.OPEN;

    const reportingTiming = await this._i2pTaskTiming(req, request, step);
    const recordEmails = await this._captureTaskRecordEmails(req, oTaskOwnership, request);


    await cds.tx(req).run(
      INSERT.into(this.entities.ProcessTasks).entries({
        ID: sTaskId,
        ...reportingTiming,
        referenceNumber: sReferenceNumber,
        request_ID: requestId,
        assignedUser_ID: oTaskOwnership.assignedUser_ID,
        processorUser_ID: oTaskOwnership.processorUser_ID,
        processorTeam_ID: oTaskOwnership.processorTeam_ID,
        processorTeamName: oTaskOwnership.processorTeamName,
        processorEmail: oTaskOwnership.processorEmail,
        ...recordEmails,
        stepNo: step.stepNo,
        taskName: step.stepName,
        // Kept for workflow compatibility; assignee details are no longer presented by the UI.
        assignedTo: oTaskOwnership.assignedTo,
        processor: oTaskOwnership.processor,
        role: step.role,
        isMandatory: true,
        isTeamTask: Boolean(oTaskOwnership.processorTeam_ID),
        // status_code: TASK_STATUS.OPEN
         status_code: sTaskStatus,                                   
        // NEW: completion metadata, only for auto-completed tasks
        // ...(options.autoComplete ? {
        //   decision: "APPROVED",
        //   remarks: "Auto-completed: request raised by requester",
        //   completedAt: this._now()
        // } : {})
      //     ...(options.autoComplete ? {
      //   decision: "APPROVED",
      //   remarks: options.autoCompleteRemarks || "Auto-completed: request raised by requester",
      //   completedAt: this._now()
      // } : {})
       ...(options.autoComplete ? {
          decision: sAutoDecision,
          remarks: options.autoCompleteRemarks || "Auto-completed: request raised by requester",
          completedAt: this._now()
        } : {})
      })
    );
    if (options.autoComplete) {
      return;
    }

    if (oTaskOwnership.processorTeam_ID) {
      await this._syncTaskTeamMembersFromTeam(req, sTaskId, oTaskOwnership.processorTeam_ID);
      await this._notifyTeamAssignment(req, {
        assignmentType: "TASK",
        notificationType: options.notificationType,
        request,
        task: {
          ID: sTaskId,
          referenceNumber: sReferenceNumber,
          request_ID: requestId,
          taskName: step.stepName,
          processorTeam_ID: oTaskOwnership.processorTeam_ID,
          processorTeamName: oTaskOwnership.processorTeamName
        },
        teamId: oTaskOwnership.processorTeam_ID,
        teamName: oTaskOwnership.processorTeamName
      });
    } else if (oTaskOwnership.processorEmail || oTaskOwnership.processorUser_ID || oTaskOwnership.assignedUser_ID) {
      await this._notifyTaskAssignment(req, {
        notificationType: options.notificationType,
        task: {
          ID: sTaskId,
          referenceNumber: sReferenceNumber,
          request_ID: requestId,
          taskName: step.stepName,
          ...oTaskOwnership
        }
      });
    }
  }

  _taskOwnershipForStep(request, step, predecessor = null, ownerUser = null) {
    const bRequesterStep = /requester/i.test(step?.role || "") || Number(step?.stepNo || 0) === 1;
    const sRequesterName = request?.requester || null;
    const sProcessorName = request?.processor || null;
    const sProcessorEmail = request?.processorEmail || null;

    if (ownerUser?.ID) {
      const sOwnerName = this._userDisplayName(ownerUser);
      return {
        assignedUser_ID: ownerUser.ID,
        processorUser_ID: ownerUser.ID,
        processorTeam_ID: null,
        processorTeamName: null,
        assignedTo: sOwnerName,
        processor: sOwnerName,
        processorEmail: this._userEmail(ownerUser)
      };
    }

    // Pending-UAC vendor steps continue with the requester of the predecessor
    // request, rather than inheriting the successor request's processor.
    if (this._isVendorNotificationStep(step) && predecessor?.requesterUser_ID) {
      const sPredecessorRequester = predecessor.requester || null;
      return {
        assignedUser_ID: predecessor.requesterUser_ID,
        processorUser_ID: predecessor.requesterUser_ID,
        processorTeam_ID: null,
        processorTeamName: null,
        assignedTo: sPredecessorRequester || step?.role || null,
        processor: sPredecessorRequester,
        processorEmail: null
      };
    }

    if (this._isVendorNotificationStep(step) && request?.requesterUser_ID) {
      return {
        assignedUser_ID: request.requesterUser_ID,
        processorUser_ID: request.requesterUser_ID,
        processorTeam_ID: null,
        processorTeamName: null,
        assignedTo: sRequesterName || step?.role || null,
        processor: sRequesterName,
        processorEmail: null
      };
    }

    // A processor configured on the step receives the task directly.
    // The team is intentionally left null so no team queue / team notification is created.
    if (step?.processorUser_ID) {
      return {
        assignedUser_ID: step.processorUser_ID,
        processorUser_ID: step.processorUser_ID,
        processorTeam_ID: null,
        processorTeamName: null,
        assignedTo: step.processorUserName || step.role || null,
        processor: step.processorUserName || null,
        processorEmail: null
      };
    }
    if (step?.processorTeam_ID) {
      return {
        assignedUser_ID: null,
        processorUser_ID: null,
        processorTeam_ID: step.processorTeam_ID,
        processorTeamName: step.processorTeamName || null,
        assignedTo: step?.role || null,
        processor: null,
        processorEmail: null
      };
    }

     if (bRequesterStep && (request?.requesterUser_ID || sRequesterName)) {
      return {
        assignedUser_ID: request?.requesterUser_ID || null,
        processorUser_ID: request?.requesterUser_ID || null,
        processorTeam_ID: null,
        processorTeamName: null,
        assignedTo: sRequesterName || step?.role || null,
        processor: sRequesterName,
        processorEmail: null
      };
    }
    if (request?.processorTeam_ID) {
      return {
        assignedUser_ID: null,
        processorUser_ID: null,
        processorTeam_ID: request.processorTeam_ID,
        processorTeamName: request.processorTeamName || null,
        assignedTo: step?.role || null,
        processor: null,
        processorEmail: null
      };
    }

    // if (bRequesterStep && (request?.requesterUser_ID || sRequesterName)) {
    //   return {
    //     assignedUser_ID: request?.requesterUser_ID || null,
    //     // processorUser_ID: null,
    //     processorUser_ID: request?.requesterUser_ID,
    //     processorTeam_ID: null,
    //     processorTeamName: null,
    //     assignedTo: sRequesterName || step?.role || null,
    //     // processor: null,
    //     processor: sRequesterName,
    //     processorEmail: null
    //   };
    // }

    if (request?.processorUser_ID || sProcessorName) {
      return {
        assignedUser_ID: null,
        processorUser_ID: request?.processorUser_ID || null,
        processorTeam_ID: request?.processorTeam_ID || null,
        processorTeamName: request?.processorTeamName || null,
        assignedTo: step?.role || null,
        processor: sProcessorName || null,
        processorEmail: sProcessorEmail
      };
    }

    return {
      assignedUser_ID: request?.requesterUser_ID || null,
      processorUser_ID: null,
      processorTeam_ID: null,
      processorTeamName: null,
      assignedTo: sRequesterName || step?.role || null,
      processor: null,
      processorEmail: null
    };
  }

  async _ensureExistingTaskOwnership(req, task, ownership) {
    if (task.processorTeam_ID && !task.processorUser_ID) {
      await cds.tx(req).run(
        UPDATE(this.entities.ProcessTasks, task.ID).set({
          processor: null,
          processorEmail: null,
          assignedUser_ID: null,
          assignedUserEmail: null,
          isTeamTask: true
        })
      );
      return;
    }

    if (task.assignedUser_ID || task.processorUser_ID || task.processorTeam_ID || task.processorEmail || task.processor) {
      return;
    }

    await cds.tx(req).run(
      UPDATE(this.entities.ProcessTasks, task.ID).set({
        assignedUser_ID: ownership.assignedUser_ID,
        assignedAt: this._now(),
        processorUser_ID: ownership.processorUser_ID,
        processorTeam_ID: ownership.processorTeam_ID,
        processorTeamName: ownership.processorTeamName,
        assignedTo: ownership.assignedTo,
        processor: ownership.processor,
        processorEmail: ownership.processorEmail,
        ...await this._captureTaskRecordEmails(req, ownership),
        isTeamTask: Boolean(ownership.processorTeam_ID)
      })
    );
  }

  async _runSlaBreachScan(req) {
    const sToday = new Date().toISOString().slice(0, 10);
    const ProcessRequests = this.entities.ProcessRequests;
    const ProcessTasks = this.entities.ProcessTasks;
    const aOpenRequests = await cds.tx(req).run(
      SELECT.from(ProcessRequests)
        .columns(
          "ID", "referenceNumber", "requester", "department", "amount", "dueDate", "slaDueAt",
          "processorUser_ID", "processorTeam_ID", "processorTeamName", "status_code"
        )
        .where([
          { ref: ["status_code"] }, "not in", {
            list: [PROCESS_STATUS.COMPLETED, PROCESS_STATUS.REJECTED].map((status) => ({ val: status }))
          }
        ])
    );
    const aRequests = aOpenRequests.filter((request) => this._isSlaDeadlineBreached(request, sToday));
    const aRequestIds = aRequests.map((oRequest) => oRequest.ID);
    const aTasks = aRequestIds.length
      ? await cds.tx(req).run(
        SELECT.from(ProcessTasks)
          .columns(
            "ID", "referenceNumber", "request_ID", "taskName", "status_code",
            "assignedUser_ID", "processorUser_ID", "processorTeam_ID", "processorTeamName",
            "processor", "processorEmail"
          )
          .where({
            request_ID: { in: aRequestIds },
            status_code: { in: [TASK_STATUS.OPEN, TASK_STATUS.SENT_BACK] }
          })
      )
      : [];
    const mRequests = new Map(aRequests.map((oRequest) => [oRequest.ID, oRequest]));
    const oResult = {
      overdueRequests: aRequests.length,
      overdueTasks: aTasks.length,
      notificationsSent: 0,
      notificationsFailed: 0,
      notificationsSkipped: 0
    };
     // Request-level SLA breach notifications are not required; only task breaches are notified.
    // for (const oRequest of aRequests) {
    //   await this._processSlaTarget(req, {
    //     targetType: "PROCESS",
    //     target: oRequest,
    //     request: oRequest,
    //     dueDate: oRequest.slaDueAt || oRequest.dueDate
    //   }, oResult);
    // }

    for (const oTask of aTasks) {
      await this._processSlaTarget(req, {
        targetType: "TASK",
        target: oTask,
        request: mRequests.get(oTask.request_ID),
        dueDate: mRequests.get(oTask.request_ID)?.slaDueAt || mRequests.get(oTask.request_ID)?.dueDate
      }, oResult);
    }

    cds.log("sla-scheduler").info("SLA breach scan completed", oResult);
    return oResult;
  }

  async _processSlaTarget(req, slaTarget, result) {
    const aRecipients = await this._slaRecipients(req, slaTarget.target);

    if (!aRecipients.length) {
      result.notificationsSkipped += 1;
      cds.log("sla-scheduler").warn(
        `No active recipient is configured for ${slaTarget.targetType} ${slaTarget.target.ID}`
      );
      return;
    }

    for (const oRecipient of aRecipients) {
      const sNotificationKey = [
        "SLA_BREACH",
        slaTarget.targetType,
        slaTarget.target.ID,
        slaTarget.dueDate,
        oRecipient.email
      ].join(":").toLowerCase();
      const bClaimed = await this._claimSlaNotification(req, {
        notificationKey: sNotificationKey,
        requestId: slaTarget.request.ID,
        taskId: slaTarget.targetType === "TASK" ? slaTarget.target.ID : null,
        targetType: slaTarget.targetType,
        recipient: oRecipient.email,
        dueDate: slaTarget.dueDate
      });

      if (!bClaimed) {
        result.notificationsSkipped += 1;
        continue;
      }

      // try {
      //   await this._startBpaEmailWorkflow(req, {
      //     assignment: {
      //       assignmentType: slaTarget.targetType,
      //       task: slaTarget.targetType === "TASK" ? slaTarget.target : null,
      //       teamName: slaTarget.target.processorTeamName || null
      //     },
      //     request: slaTarget.request,
      //     recipient: oRecipient
      //   });
      //   await this._completeSlaNotification(req, sNotificationKey, "SENT");
      //   result.notificationsSent += 1;
      // } catch (error) {
      //   await this._completeSlaNotification(req, sNotificationKey, "FAILED", error.message);
      //   result.notificationsFailed += 1;
      // }
      try {
        await this._startBpaSlaBreachWorkflow(req, {
          slaTarget,
          recipients: [oRecipient]
        });
        await this._completeSlaNotification(req, sNotificationKey, "SENT");
        result.notificationsSent += 1;
      } catch (error) {
        await this._completeSlaNotification(req, sNotificationKey, "FAILED", error.message);
        result.notificationsFailed += 1;
      }
    }
  }

  async _slaRecipients(req, target) {
    let aCandidates = [];
    const sUserId = target.processorUser_ID || target.assignedUser_ID;

    if (sUserId) {
      const oUser = await this._getUser(req, sUserId, this.masterEntities.Users);
      if (oUser) {
        aCandidates.push({
          email: this._userEmail(oUser),
          displayName: this._userDisplayName(oUser)
        });
      }
    } else if (target.processorTeam_ID) {
      const aMembers = await this.master.run(
        SELECT.from(this.masterEntities.TeamMembers).where({
          team_ID: target.processorTeam_ID,
          isActive: true
        })
      );
      aCandidates = aMembers.map((oMember) => ({
        email: oMember.email,
        displayName: oMember.displayName
      }));
    } else if (target.processorEmail) {
      aCandidates.push({
        email: target.processorEmail,
        displayName: target.processor || target.processorEmail
      });
    }

    const aRecipients = [];
    for (const oCandidate of aCandidates) {
      const sEmail = String(oCandidate.email || "").trim().toLowerCase();
      if (!sEmail) {
        continue;
      }
      const oResolved = await this._resolveDelegatedRecipient(
        req,
        sEmail,
        this.masterEntities.Delegations
      );
      const sRecipient = String(oResolved.recipient || "").trim().toLowerCase();
      if (sRecipient && !aRecipients.some((oEntry) => oEntry.email === sRecipient)) {
        aRecipients.push({
          email: sRecipient,
          displayName: oCandidate.displayName || sRecipient
        });
      }
    }

    return aRecipients;
  }

  async _claimSlaNotification(req, notification) {
    const SlaNotificationStates = cds.entities("flowmate.db").SlaNotificationStates;
    const oExisting = await cds.tx(req).run(
      SELECT.one.from(SlaNotificationStates).where({ notificationKey: notification.notificationKey })
    );
    const iMaxAttempts = Math.max(1, Number(process.env.FLOWMATE_SLA_MAX_RETRIES || 5));
    const iAttempts = Number(oExisting?.attempts || 0);
    const iStaleBefore = Date.now() - 15 * 60 * 1000;
    const bProcessing = oExisting?.status === "PROCESSING"
      && Date.parse(oExisting.lastAttemptAt || 0) > iStaleBefore;

    if (oExisting?.status === "SENT" || iAttempts >= iMaxAttempts || bProcessing) {
      return false;
    }

    if (oExisting) {
      await cds.tx(req).run(
        UPDATE(SlaNotificationStates, notification.notificationKey).set({
          status: "PROCESSING",
          attempts: iAttempts + 1,
          lastAttemptAt: this._now(),
          lastError: null
        })
      );
      return true;
    }

    try {
      await cds.tx(req).run(
        INSERT.into(SlaNotificationStates).entries({
          notificationKey: notification.notificationKey,
          request_ID: notification.requestId,
          task_ID: notification.taskId,
          targetType: notification.targetType,
          recipient: notification.recipient,
          dueDate: notification.dueDate ? String(notification.dueDate).slice(0, 10) : null,
          status: "PROCESSING",
          attempts: 1,
          lastAttemptAt: this._now()
        })
      );
      return true;
    } catch (error) {
      if (/unique|duplicate/i.test(error.message || "")) {
        return false;
      }
      throw error;
    }
  }

  async _completeSlaNotification(req, notificationKey, status, errorMessage = null) {
    const SlaNotificationStates = cds.entities("flowmate.db").SlaNotificationStates;
    await cds.tx(req).run(
      UPDATE(SlaNotificationStates, notificationKey).set({
        status,
        notifiedAt: status === "SENT" ? this._now() : null,
        lastError: errorMessage
      })
    );
  }

  async _notifyTeamAssignment(req, assignment) {
    if (assignment.assignmentType === "TASK") {
      return this._notifyTaskAssignment(req, { task: assignment.task, notificationType: assignment.notificationType});
    }

    const oLog = cds.log("team-notifications");

    try {
      const oRequest = assignment.request || await this._getRequest(
        req,
        assignment.task?.request_ID
      );
      const aMembers = await this.master.run(
        SELECT.from(this.masterEntities.TeamMembers).where({
          team_ID: assignment.teamId,
          isActive: true
        })
      );
      const aRecipients = [];

      for (const oMember of aMembers) {
        const sMemberEmail = String(oMember.email || "").trim().toLowerCase();

        if (!sMemberEmail) {
          continue;
        }

        const oResolved = await this._resolveDelegatedRecipient(
          req,
          sMemberEmail,
          this.masterEntities.Delegations
        );
        const sRecipient = String(oResolved.recipient || "").trim().toLowerCase();

        if (sRecipient && !aRecipients.some((oRecipient) => oRecipient.email === sRecipient)) {
          aRecipients.push({
            email: sRecipient,
            displayName: oMember.displayName || sRecipient
          });
        }
      }

      if (!aRecipients.length) {
        oLog.warn(`No active team-member email is maintained for team ${assignment.teamId}`);
        return;
      }

      for (const oRecipient of aRecipients) {
        try {
          await this._startBpaEmailWorkflow(req, {
            assignment,
            request: oRequest,
            recipient: oRecipient
          });
        } catch (error) {
          oLog.error(`Team-assignment notification failed for ${oRecipient.email}`, error);
        }
      }
    } catch (error) {
      // Assignment remains successful if the external notification endpoint is unavailable.
      oLog.error("Team-assignment notification failed", error);
    }
  }

  async _notifyTaskAssignment(req, { task, failWhenUnassigned = false, recipientScope = "AUTO", notificationType = TASK_NOTIFICATION_TYPE.ASSIGNED }) {
    const oLog = cds.log("task-assignment-notifications");

    try {
      const oRequest = await this._getRequest(req, task.request_ID);
      const aRecipients = [];
      const bNotifyProcessor = recipientScope === "PROCESSOR"
        || recipientScope === "AUTO" && Boolean(task.processorUser_ID || task.assignedUser_ID || task.processorEmail);
      const bNotifyTeam = recipientScope === "TEAM"
        || recipientScope === "AUTO" && !bNotifyProcessor && Boolean(task.processorTeam_ID);

      if (bNotifyProcessor && (task.processorUser_ID || task.assignedUser_ID)) {
        const oUser = await this.master.run(
          SELECT.one.from(this.masterEntities.Users).where({
            ID: task.processorUser_ID || task.assignedUser_ID,
            isActive: true
          })
        );
        if (oUser && this._userEmail(oUser)) {
          aRecipients.push({
            email: this._userEmail(oUser).trim().toLowerCase(),
            displayName: this._userDisplayName(oUser)
          });
        }
      }

      if (bNotifyProcessor && !aRecipients.length && task.processorEmail) {
        aRecipients.push({
          email: String(task.processorEmail).trim().toLowerCase(),
          displayName: task.processor || task.assignedTo || task.processorEmail
        });
      }

      if (bNotifyTeam && task.processorTeam_ID) {
        let aMembers = await cds.tx(req).run(
          SELECT.from(this.entities.ProcessTaskTeamMembers).where({ task_ID: task.ID })
        );

        if (!aMembers.length) {
          aMembers = await this.master.run(
            SELECT.from(this.masterEntities.TeamMembers).where({
              team_ID: task.processorTeam_ID,
              isActive: true
            })
          );
        }

        for (const oMember of aMembers) {
          const sEmail = String(oMember.email || "").trim().toLowerCase();
          if (sEmail) {
            aRecipients.push({ email: sEmail, displayName: oMember.displayName || sEmail });
          }
        }
      }

      const aResolvedRecipients = [];
      for (const oRecipient of aRecipients) {
        const oResolved = await this._resolveDelegatedRecipient(
          req,
          oRecipient.email,
          this.masterEntities.Delegations
        );
        const sEmail = String(oResolved.recipient || "").trim().toLowerCase();
        if (sEmail && !aResolvedRecipients.some((oItem) => oItem.email === sEmail)) {
          aResolvedRecipients.push({
            email: sEmail,
            displayName: oResolved.delegated ? sEmail : oRecipient.displayName
          });
        }
      }

      if (!aResolvedRecipients.length) {
        if (failWhenUnassigned) {
          const sMessage = recipientScope === "TEAM"
            ? "Please assign a team with at least one maintained member email address first."
            : "Please assign a processor with a maintained email address first.";
          return req.reject(400, sMessage);
        }
        oLog.warn(`No notification recipient is maintained for task ${task.ID}`);
        return 0;
      }

      // await this._startBpaTaskAssignmentWorkflow(req, {
      //   task,
      //   request: oRequest,
      //   recipients: aResolvedRecipients
      // });
      const oWorkflowInput = { task, request: oRequest, recipients: aResolvedRecipients, notificationType };

      if (task.isLoaApproval) {
        await this._startBpaApprovalWorkflow(req, oWorkflowInput);
      } else {
        await this._startBpaTaskAssignmentWorkflow(req, oWorkflowInput);
      }

      if (bNotifyTeam) {
        await cds.tx(req).run(
          UPDATE(this.entities.ProcessTaskTeamMembers)
            .set({ notifiedAt: this._now() })
            .where({ task_ID: task.ID })
        );
      }

      return aResolvedRecipients.length;
    } catch (error) {
      if (failWhenUnassigned) {
        throw error;
      }
      // Task assignment remains successful if BPA is unavailable.
      oLog.error(`Task-assignment notification failed for task ${task.ID}`, error);
      return 0;
    }
  }

  async _startBpaTaskAssignmentWorkflow(req, { task, request, recipients, notificationType }) {
    const sJwt = this._requestJwt(req);
    const bUseUserDestination = this._hasBusinessUserJwt(req, sJwt);
    const sDestinationName = bUseUserDestination ? BPA_USER_DESTINATION : BPA_TECHNICAL_DESTINATION;
    const aEmails = recipients.map((oRecipient) => oRecipient.email);
    const sAssigneeName = recipients.length === 1
      ? recipients[0].displayName
      : task.processorTeamName || recipients.map((oRecipient) => oRecipient.displayName).join(", ");
    const sNotificationPrefix = TASK_NOTIFICATION_SUBJECT_PREFIX[notificationType]
      || TASK_NOTIFICATION_SUBJECT_PREFIX.ASSIGNED;
    const oPayload = {
      definitionId: BPA_TASK_ASSIGNMENT_DEFINITION_ID,
      context: {
        notificationType: sNotificationPrefix,
        taskId: task.referenceNumber || task.ID || "",
        taskTitle: task.taskName || "",
        assigneeEmail: aEmails,
        assigneeName: sAssigneeName || "",
        taskUrl: this._assignmentUrl(req, request?.ID || task.request_ID, task.ID),
        assignedDate: this._formatNotificationDateTime(this._now()),
        requesterName: request?.requester || "",
        requestId: request?.referenceNumber || request?.ID || task.request_ID || "",
        processorTeam: task.processorTeamName || "",
        processType: request?.processType_code || "",
        subProcessType: request?.subProcessType_code || ""
      }
    };
    const sSubject = `Flowmate - ${sNotificationPrefix}${task.taskName || task.referenceNumber || task.ID}`;

    try {
      await executeHttpRequest(
        {
          destinationName: sDestinationName,
          ...(bUseUserDestination ? { jwt: sJwt } : {})
        },
        {
          method: "POST",
          url: BPA_WORKFLOW_PATH,
          data: oPayload,
          headers: { "content-type": "application/json" }
        }
      );

      for (const sEmail of aEmails) {
        await this._recordTeamNotification(req, {
          requestId: request?.ID || task.request_ID,
          recipient: sEmail,
          subject: sSubject,
          status: "SENT",
          interfaceSystem: "BPA_TASK_ASSIGNMENT_WORKFLOW"
        });
      }
    } catch (error) {
      for (const sEmail of aEmails) {
        await this._recordTeamNotification(req, {
          requestId: request?.ID || task.request_ID,
          recipient: sEmail,
          subject: sSubject,
          status: "FAILED",
          errorMessage: error.message,
          interfaceSystem: "BPA_TASK_ASSIGNMENT_WORKFLOW"
        });
      }
      throw error;
    }
  }
   async _startBpaApprovalWorkflow(req, { task, request, recipients}) {
    const sJwt = this._requestJwt(req);
    const bUseUserDestination = this._hasBusinessUserJwt(req, sJwt);
    const sDestinationName = bUseUserDestination ? BPA_USER_DESTINATION : BPA_TECHNICAL_DESTINATION;
    const aEmails = recipients.map((oRecipient) => oRecipient.email);
    const sApproverName = recipients.length === 1
      ? recipients[0].displayName
      : recipients.map((oRecipient) => oRecipient.displayName).join(", ");
    const sRequestId = request?.ID || task.request_ID || null;
    const oPayload = {
      definitionId: BPA_APPROVAL_DEFINITION_ID,
      context: {
        email: aEmails,
        taskUrl: this._assignmentUrl(req, sRequestId, task.ID),
        asigneeName: sApproverName || "",
        taskId: task.referenceNumber || task.ID || "",
        taskTitle: task.taskName || "LoA Approval",
        requestId: request?.referenceNumber || sRequestId || "",
        processType: request?.processType_code || "",
        subprocessType: request?.subProcessType_code || "",
        requester: request?.requester || ""
      }
    };
    const sSubject = `Flowmate approval requested: ${request?.referenceNumber || sRequestId || task.ID}`;

    try {
      await executeHttpRequest(
        {
          destinationName: sDestinationName,
          ...(bUseUserDestination ? { jwt: sJwt } : {})
        },
        {
          method: "POST",
          url: BPA_WORKFLOW_PATH,
          data: oPayload,
          headers: { "content-type": "application/json" }
        }
      );

      for (const sEmail of aEmails) {
        await this._recordTeamNotification(req, {
          requestId: sRequestId,
          recipient: sEmail,
          subject: sSubject,
          status: "SENT",
          interfaceSystem: "BPA_APPROVAL_WORKFLOW"
        });
      }
    } catch (error) {
      for (const sEmail of aEmails) {
        await this._recordTeamNotification(req, {
          requestId: sRequestId,
          recipient: sEmail,
          subject: sSubject,
          status: "FAILED",
          errorMessage: error.message,
          interfaceSystem: "BPA_APPROVAL_WORKFLOW"
        });
      }
      throw error;
    }
  }
  async _startBpaSlaBreachWorkflow(req, { slaTarget, recipients }) {
    const { target: task, request, dueDate } = slaTarget;
    const sRequestId = request?.ID || task.request_ID || null;
    const sTaskTitle = task.taskName || task.referenceNumber || task.ID;
    const aEmails = recipients.map((oRecipient) => oRecipient.email);
    const sAssigneeName = recipients.length === 1
      ? recipients[0].displayName
      : task.processorTeamName || recipients.map((oRecipient) => oRecipient.displayName).join(", ");
    const sJwt = this._requestJwt(req);
    const bUseUserDestination = this._hasBusinessUserJwt(req, sJwt);
    const sDestinationName = bUseUserDestination ? BPA_USER_DESTINATION : BPA_TECHNICAL_DESTINATION;
    const oPayload = {
      definitionId: BPA_SLA_BREACH_DEFINITION_ID,
      context: {
        taskId: task.referenceNumber || task.ID || "",
        taskTitle: sTaskTitle || "",
        assigneeEmail: aEmails,
        assigneeName: sAssigneeName || "",
        taskUrl: this._assignmentUrl(req, sRequestId, task.ID),
        slaDueDate: this._formatSlaDueDate(dueDate),
        breachDuration: this._formatBreachDuration(dueDate)
      }
    };
    const sSubject = `Flowmate SLA breached: ${sTaskTitle}`;

    try {
      await executeHttpRequest(
        {
          destinationName: sDestinationName,
          ...(bUseUserDestination ? { jwt: sJwt } : {})
        },
        {
          method: "POST",
          url: BPA_WORKFLOW_PATH,
          data: oPayload,
          headers: { "content-type": "application/json" }
        }
      );

      for (const sEmail of aEmails) {
        await this._recordTeamNotification(req, {
          requestId: sRequestId,
          recipient: sEmail,
          subject: sSubject,
          status: "SENT",
          interfaceSystem: "BPA_SLA_BREACH_WORKFLOW"
        });
      }
    } catch (error) {
      for (const sEmail of aEmails) {
        await this._recordTeamNotification(req, {
          requestId: sRequestId,
          recipient: sEmail,
          subject: sSubject,
          status: "FAILED",
          errorMessage: error.message,
          interfaceSystem: "BPA_SLA_BREACH_WORKFLOW"
        });
      }
      throw error;
    }
  }
  _formatSlaDueDate(dueDate) {
    if (!dueDate) {
      return "";
    }
    const sValue = String(dueDate);
    if (/^\d{4}-\d{2}-\d{2}$/.test(sValue)) {
      return sValue;
    }
    return this._formatNotificationDateTime(sValue);
  }

  _formatNotificationDateTime(value) {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) {
      return value ? String(value) : "";
    }
    return new Intl.DateTimeFormat("en-US", {
      dateStyle: "medium",
      timeStyle: "medium",
      timeZone: "Asia/Colombo"
    }).format(date);
  }

  _formatBreachDuration(dueDate, iNow = Date.now()) {
    const iDue = Date.parse(dueDate);
    if (!Number.isFinite(iDue)) {
      return "";
    }
    const iMinutes = Math.max(0, Math.floor((iNow - iDue) / 60000));
    const iDays = Math.floor(iMinutes / 1440);
    const iHours = Math.floor((iMinutes % 1440) / 60);
    const iMins = iMinutes % 60;
    const fnPlural = (iCount, sUnit) => `${iCount} ${sUnit}${iCount === 1 ? "" : "s"}`;

    if (iDays > 0) {
      return iHours ? `${fnPlural(iDays, "day")} ${fnPlural(iHours, "hour")}` : fnPlural(iDays, "day");
    }
    if (iHours > 0) {
      return iMins ? `${fnPlural(iHours, "hour")} ${fnPlural(iMins, "minute")}` : fnPlural(iHours, "hour");
    }
    return iMins > 0 ? fnPlural(iMins, "minute") : "less than a minute";
  }
    async _notifyRequestFinalStatus(req, requestId, remarks = "") {
    const oLog = cds.log("request-status-notifications");

    try {
      const oRequest = await this._getRequest(req, requestId);
      const sStatusLabel = REQUEST_FINAL_STATUS_LABELS[oRequest?.status_code];

      if (!sStatusLabel) {
        return; // not completed or rejected
      }

      // Recipients: the requester and the person holding the reservation
      const aRecipients = [];
      const fnAddRecipient = async (sUserId) => {
        if (!sUserId) return;
        const oUser = await this._getUser(req, sUserId, this.masterEntities.Users);
        const sEmail = String(oUser ? this._userEmail(oUser) : "").trim().toLowerCase();

        if (sEmail && !aRecipients.some((oItem) => oItem.email === sEmail)) {
          aRecipients.push({ email: sEmail, displayName: this._userDisplayName(oUser) || sEmail });
        }
      };

      await fnAddRecipient(oRequest.requesterUser_ID);
      await fnAddRecipient(oRequest.reservedByUser_ID || oRequest.processorUser_ID);

      if (!aRecipients.length) {
        oLog.warn(`No requester or reserver email is maintained for request ${requestId}`);
        return;
      }

      const [oProcessType, oSubType] = await Promise.all([
        oRequest.processType_code
          ? cds.tx(req).run(SELECT.one.from(this.entities.ProcessTypes).columns("name").where({ code: oRequest.processType_code }))
          : null,
        oRequest.subProcessType_code
          ? cds.tx(req).run(SELECT.one.from(this.entities.ProcessSubTypes).columns("name").where({ code: oRequest.subProcessType_code }))
          : null
      ]);
      const sSubject = `Flowmate request ${oRequest.referenceNumber || requestId} ${sStatusLabel.toLowerCase()}`;

      for (const oRecipient of aRecipients) {
        try {
          // Never send the same final-status mail to the same person twice
          const aSentMails = await cds.tx(req).run(
            SELECT.from(this.entities.ProcessEmailMessages)
              .columns("ID", "toRecipients")
              .where({
                request_ID: requestId,
                interfaceSystem: "BPA_REQUEST_STATUS_WORKFLOW",
                subject: sSubject,
                status: "SENT"
              })
          );
          const bAlreadySent = aSentMails.some((oMail) =>
            String(oMail.toRecipients || "").trim().toLowerCase() === oRecipient.email
          );
          if (bAlreadySent) continue;

          await this._startBpaRequestStatusWorkflow(req, {
            request: oRequest,
            recipient: oRecipient,
            statusLabel: sStatusLabel,
            remarks,
            processTypeName: oProcessType?.name || oRequest.processType_code || "",
            subProcessTypeName: oSubType?.name || oRequest.subProcessType_code || "",
            subject: sSubject
          });
        } catch (error) {
          oLog.error(`Request status notification to ${oRecipient.email} failed for request ${requestId}`, error);
        }
      }
    } catch (error) {
      // The request transition has already succeeded; a BPA outage must not undo it
      oLog.error(`Request status notification failed for request ${requestId}`, error);
    }
  }

  async _startBpaRequestStatusWorkflow(req, { request, recipient, statusLabel, remarks, processTypeName, subProcessTypeName, subject }) {
    const sJwt = this._requestJwt(req);
    const bUseUserDestination = this._hasBusinessUserJwt(req, sJwt);
    const sDestinationName = bUseUserDestination ? BPA_USER_DESTINATION : BPA_TECHNICAL_DESTINATION;
    const oPayload = {
      definitionId: BPA_REQUEST_STATUS_DEFINITION_ID,
      context: {
        requestermail: recipient.email,
        requesttitle: request.title || "",
        requestid: request.referenceNumber || request.ID || "",
        status: statusLabel,
        remarks: remarks || "",
        requestername: recipient.displayName,
        processtype: processTypeName,
        subprocesstype: subProcessTypeName,
        requesturl: this._requestUrl(req, request.ID)
      }
    };

    try {
      await executeHttpRequest(
        {
          destinationName: sDestinationName,
          ...(bUseUserDestination ? { jwt: sJwt } : {})
        },
        {
          method: "POST",
          url: BPA_WORKFLOW_PATH,
          data: oPayload,
          headers: { "content-type": "application/json" }
        }
      );
      await this._recordTeamNotification(req, {
        requestId: request.ID,
        recipient: recipient.email,
        subject,
        status: "SENT",
        interfaceSystem: "BPA_REQUEST_STATUS_WORKFLOW"
      });
    } catch (error) {
      await this._recordTeamNotification(req, {
        requestId: request.ID,
        recipient: recipient.email,
        subject,
        status: "FAILED",
        errorMessage: error.message,
        interfaceSystem: "BPA_REQUEST_STATUS_WORKFLOW"
      });
      throw error;
    }
  }

  // Request-page link, same format the app already uses: #/requests?requestId=<id>
  _requestUrl(req, requestId) {
    return this._assignmentUrl(req, requestId);
  }

  async _startBpaEmailWorkflow(req, notification) {
    const { assignment, request, recipient } = notification;
    const sRequestId = request?.ID || assignment.task?.request_ID || null;
    const sSubject = assignment.assignmentType === "TASK"
      ? `Flowmate task assigned to ${assignment.teamName || "your team"}`
      : `Flowmate process assigned to ${assignment.teamName || "your team"}`;
    const sJwt = this._requestJwt(req);
    const bUseUserDestination = this._hasBusinessUserJwt(req, sJwt);
    const sDestinationName = bUseUserDestination
      ? BPA_USER_DESTINATION
      : BPA_TECHNICAL_DESTINATION;
    const oPayload = {
      definitionId: BPA_EMAIL_DEFINITION_ID,
      context: {
        requesterName: request?.requester || "",
        requestID: request?.referenceNumber || sRequestId || "",
        department: request?.department || "",
        displayName: recipient.displayName,
        uRL: this._assignmentUrl(req, sRequestId, assignment.task?.ID),
        amount: Number(request?.amount || 0),
        email: recipient.email
      }
    };

    try {
      await executeHttpRequest(
        {
          destinationName: sDestinationName,
          ...(bUseUserDestination ? { jwt: sJwt } : {})
        },
        {
          method: "POST",
          url: BPA_WORKFLOW_PATH,
          data: oPayload,
          headers: { "content-type": "application/json" }
        }
      );
      await this._recordTeamNotification(req, {
        requestId: sRequestId,
        recipient: recipient.email,
        subject: sSubject,
        status: "SENT"
      });
    } catch (error) {
      await this._recordTeamNotification(req, {
        requestId: sRequestId,
        recipient: recipient.email,
        subject: sSubject,
        status: "FAILED",
        errorMessage: error.message
      });
      throw error;
    }
  }

  async _recordTeamNotification(req, notification) {
    if (!notification.requestId) {
      return;
    }

    await cds.tx(req).run(
      INSERT.into(this.entities.ProcessEmailMessages).entries({
        ID: cds.utils.uuid(),
        referenceNumber: await this._nextReferenceNumber(req, this.entities.ProcessEmailMessages, "EML"),
        request_ID: notification.requestId,
        toRecipients: notification.recipient,
        subject: notification.subject,
        body: notification.subject,
        status: notification.status,
        interfaceSystem: notification.interfaceSystem || "BPA_EMAIL_WORKFLOW",
        queuedAt: this._now(),
        sentAt: notification.status === "SENT" ? this._now() : null,
        errorMessage: notification.errorMessage || null
      })
    );
  }

  _requestJwt(req) {
    const sAuthorization = req?.headers?.authorization || "";
    const sBearerToken = /^Bearer\s+(.+)$/i.exec(sAuthorization)?.[1];

    return req?.user?.authInfo?.token?.jwt || sBearerToken || undefined;
  }

  _hasBusinessUserJwt(req, jwt) {
    if (!jwt) {
      return false;
    }

    const sGrantType = req?.user?.authInfo?.getGrantType?.()
      || req?.user?.authInfo?.token?.grantType
      || "";

    return String(sGrantType).toLowerCase() !== "client_credentials";
  }

  _assignmentUrl(req, requestId, taskId) {
    const sConfiguredUrl = String(process.env.FLOWMATE_APP_URL || "").replace(/\/$/, "");
    const sForwardedHost = req?.headers?.["x-forwarded-host"];
    const sProtocol = req?.headers?.["x-forwarded-proto"] || "https";
    const sOrigin = sConfiguredUrl || req?.headers?.origin || (sForwardedHost ? `${sProtocol}://${sForwardedHost}` : "");
    const sRoute = taskId ? `tasks/${taskId}` : `requests/${requestId}`;

    return sOrigin ? `${sOrigin}/index.html#/${sRoute}` : `#/${sRoute}`;
  }

  async _writeHistory(req, entry) {
    const sReferenceNumber = await this._nextReferenceNumber(req, this.entities.ProcessHistory, "HIS");

    await cds.tx(req).run(
      INSERT.into(this.entities.ProcessHistory).entries({
        referenceNumber: sReferenceNumber,
        request_ID: entry.requestId,
        stepNo: entry.stepNo,
        action: entry.action,
        actor: entry.actor || "anonymous",
        oldStatus: entry.oldStatus,
        newStatus: entry.newStatus,
        remarks: entry.remarks
      })
    );
  }
};
Object.assign(module.exports.prototype, require("./lib/loa-workflow")(LOA_AMOUNT_SOURCE_FIELD));
Object.assign(module.exports.prototype, require("./lib/i2p-reporting"));
Object.assign(module.exports.prototype, require("./lib/activity-reporting"));
Object.assign(module.exports.prototype, require("./lib/record-identity"));
