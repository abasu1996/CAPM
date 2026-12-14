namespace flowmate.common.db;

using { cuid, managed, sap.common.CodeList } from '@sap/cds/common';

type UserType : String(20) enum {
  INTERNAL      = 'INTERNAL';
  VENDOR        = 'VENDOR';
  TECHNICAL_API = 'TECHNICAL_API';
}

entity Roles : CodeList {
  key code : String(40);
  isActive : Boolean default true;
}

@assert.unique.userEmail: [email]
@assert.unique.userPrincipalName: [userPrincipalName]
entity Users : cuid, managed {
  referenceNumber   : String(30);
  userPrincipalName : String(255);
  displayName       : String(160) not null;
  email             : String(255); // empty for people loaded by name only
  azureObjectId     : String(100);
  department        : String(100);
  @title: 'Role'
  @Common.Text: (role.name)
  @Common.TextArrangement: #TextOnly
  role              : Association to one Roles @assert.target;
  @title: 'User Type'
  userType          : UserType default #INTERNAL;
  @title: 'Manager'
  @Common.Text: (manager.displayName)
  @Common.TextArrangement: #TextOnly
  manager           : Association to one Users @assert.target;
  isActive          : Boolean default true;
}

@assert.unique.teamCode: [teamCode]
entity Teams : cuid, managed {
  referenceNumber : String(30);
  teamCode    : String(40) not null;
  name        : String(160) not null;
  description : String(500);
  isActive    : Boolean default true;
  members     : Composition of many TeamMembers
                  on members.team = $self;
}

@assert.unique.teamUser: [team, user]
entity TeamMembers : cuid, managed {
  referenceNumber : String(30);
  team            : Association to Teams not null;
  user            : Association to Users not null;
  displayName     : String(160);
  email           : String(255);
  isActive        : Boolean default true;
  isPrimary       : Boolean default false;
}

// Requester Teams: teams of requesters, maintained in the Admin console like Teams.
@assert.unique.requesterTeamCode: [teamCode]
entity RequesterTeams : cuid, managed {
  teamCode    : String(40) not null;
  name        : String(160) not null;
  description : String(500);
  isActive    : Boolean default true;
  members     : Composition of many RequesterTeamMembers
                  on members.team = $self;
}

@assert.unique.requesterTeamUser: [team, user]
entity RequesterTeamMembers : cuid, managed {
  team        : Association to RequesterTeams not null;
  user        : Association to Users not null;
  displayName : String(160);
  email       : String(255);
  isActive    : Boolean default true;
}

@assert.unique.vendorCode: [vendorCode]
entity Vendors : cuid, managed {
  vendorCode   : String(40) not null;
  vendorName   : String(180) not null;
  vendorEmail  : String(255);
  AccountGroup : String(80);
  isActive     : Boolean default true;
}
@assert.unique.customerCode: [customerCode]
entity Customers : cuid, managed {
    customerCode  : String(30) not null;
    customerName  : String(150) not null;
    customerEmail : String(255);
    isActive    : Boolean default true;
}


entity Delegations : cuid, managed {
  delegator            : Association to Users not null;
  delegate             : Association to Users not null;
  startDate            : Date not null;
  endDate              : Date not null;
  forwardNotifications : Boolean default true;
  enabled              : Boolean default true;
  createdOnBehalf      : Boolean default false;
}

entity Sites : cuid, managed {
  siteId   : String(40) not null;
  siteName : String(180) not null;
  isActive : Boolean default true;
}

entity Materials: cuid, managed {
  materialCode : String(40) not null;
  materialDescription : String(180) not null;
  isActive     : Boolean default true;
}

entity ServiceCodes : cuid, managed {
  serviceCode        : String(40) not null;
  serviceDescription : String(180);
  isActive           : Boolean default true;
}

entity PoNumbers : cuid, managed {
  poNumber : String(40) not null;
  isActive : Boolean default true;
}

entity Wbs: cuid, managed {
  wbsCode        : String(40) not null;
  wbsDescription : String(180) not null;
  Plant          : String(40);
  ProjectID      : String(40);
  WBSID          : String(40);
  CompanyCode    : String(40);
  isActive       : Boolean default true;
}

entity DocumentTypes : cuid, managed {
  documentTypeCode : String(40) not null;
  documentTypeDescription : String(180) not null;
  isActive     : Boolean default true;
}

entity PurchasingOrganizations : cuid, managed {
  purchasingOrganizationCode : String (40) not null;
  purchasingOrganizationName : String (180) not null;
  isActive : Boolean default true;
}

entity Currencies {
  key code        : String(40);
      name        : String(160) not null;
      description : String(500);
      isActive    : Boolean default true;
      sortOrder   : Integer default 0;
}

entity CompanyCodes : cuid, managed {
  companyCode : String(40) not null;
  companyName : String(180) not null;
  isActive     : Boolean default true;
}

entity PurchasingGroups : cuid, managed {
  purchasingGroupCode : String(40) not null;
  purchasingGroupName : String(180) not null;
  isActive     : Boolean default true;
}

entity Divisions : cuid, managed {
  divisionCode : String(40) not null;
  divisionName : String(180) not null;
  isActive     : Boolean default true;
}

entity ApplicableTaxes : cuid, managed {
  taxCode : String(40) not null;
  taxDescription : String(180) not null;
  taxRate : Decimal(7,3) default 0; // effective %, used to calculate PO value with taxes
  isActive     : Boolean default true;
}

entity Plant : cuid, managed {
  plantCode : String(40) not null;
  plantName : String(180) not null;
  isActive     : Boolean default true;
}

entity ServiceGroups : cuid, managed {
  servicegroupCode : String(40) not null;
  servicegroupDescription : String(180) not null;
  isActive  : Boolean default true;
}

// Valuation Class for Material Code creation (MCC).
entity ValuationClass : cuid, managed{
  valuationclassCode : String(40) not null;
  valuationclassDescription : String(180) not null;
  isActive : Boolean default true;
}

// Valuation Class for Service Code creation (SCC).
entity ValuationClassScc : cuid, managed {
  valuationclassCode : String(40) not null;
  valuationclassDescription : String(180) not null;
  isActive : Boolean default true;
}

entity StorageLocation : cuid, managed {
  storageLocationCode : String(40) not null;
  storageLocationName : String(180) not null;
  isActive : Boolean default true;
}

entity SalesOrg : cuid, managed {
  salesOrgCode : String(40) not null;
  salesOrgName : String(180) not null;
  isActive : Boolean default true;
}

entity Incoterms : cuid, managed {
  incotermsCode : String(40) not null;
  incotermsDescription : String(180) not null;
  isActive : Boolean default true;
}

entity CostCenter : cuid, managed {
  costCenterCode : String(40) not null;
  costCenterName : String(180) not null;
  isActive : Boolean default true;
}

entity MatGroup : cuid, managed {
  matGroupCode : String(40) not null;
  matGroupDescription : String(180) not null;
  isActive : Boolean default true;
}

entity ProfitCenter : cuid, managed {
  profitCenterCode : String(40) not null;
  profitCenterDescription : String(180) not null;
  isActive : Boolean default true;
}

entity MRPType : cuid, managed {
  mrpTypeCode : String(40) not null;
  mrpTypeDescription : String(180) not null;
  isActive : Boolean default true;
}

entity AvailabilityCheck : cuid, managed {
  availabilityCheckCode : String(40) not null;
  availabilityCheckDescription : String(180) not null;
  isActive : Boolean default true;
}

entity SerialNumberProfile : cuid, managed {
  serialNumberProfileCode : String(40) not null;
  serialNumberProfileDescription : String(180) not null;
  isActive : Boolean default true;
}

entity DistributionChannel : cuid, managed {
  distributionChannelCode : String(40) not null;
  distributionChannelDescription : String(180) not null;
  isActive : Boolean default true;
}

entity ArReferences : cuid, managed {
  arReferenceCode : String(80) not null;
  arReferenceDescription : String(180) not null;
  isActive : Boolean default true;
}

entity PaymentTerms {
  key code        : String(40);
      name        : String(160) not null;
      description : String(500);
      isActive    : Boolean default true;
      sortOrder   : Integer default 0;
}

entity SystemContractBasePO {
  key code        : String(40);
      name        : String(160);
      description : String(500);
      isActive    : Boolean default true;
      sortOrder   : Integer default 0;
}

entity ProcurementCategories {
  key code        : String(40);
      name        : String(160) not null;
      description : String(500);
      isActive    : Boolean default true;
      sortOrder   : Integer default 0;
}

entity ItemCategories {
  key code        : String(40);
      name        : String(160) not null;
      description : String(500);
      isActive    : Boolean default true;
      sortOrder   : Integer default 0;
}

entity AccountAssignments {
  key code        : String(40);
      name        : String(160) not null;
      description : String(500);
      isActive    : Boolean default true;
      sortOrder   : Integer default 0;
}

entity ServiceCategories {
  key code        : String(40);
      name        : String(160) not null;
      description : String(500);
      isActive    : Boolean default true;
      sortOrder   : Integer default 0;
}

entity UnitsOfMeasure {
  key code        : String(40);
      name        : String(160) not null;
      description : String(500);
      isActive    : Boolean default true;
      sortOrder   : Integer default 0;
}

entity Entity : cuid, managed {
  code : String(40);
  description : String(160) not null;
  isActive : Boolean default true;
}

entity Projects : cuid, managed {
  projectID : String(40);
  projectCategory : String(160);
  projectDescription : LargeString;
  isActive : Boolean default true;
}

entity ExtensionMaterialGroup : cuid, managed {
  extensionMaterialGroupCode : String(40) not null;
  extensionMaterialGroupDescription : String(180) not null;
  isActive : Boolean default true;
}

entity ContractType : cuid, managed {
  contractTypeCode : String(40) not null;
  contractTypeDescription : String(180) not null;
  isActive : Boolean default true;
}

entity BudgetCode : cuid, managed {
  budgetCode : String(40) not null;
  budgetCodeDescription : String(180) not null;
  isActive : Boolean default true;
}

// Material Code (Trading): Product Hierarchy pick list, maintained in the CA Admin console.
entity ProductHierarchy : cuid, managed {
  productHierarchyCode        : String(40) not null;
  productHierarchyDescription : String(180);
  isActive                    : Boolean default true;
}

// Material Code: Material Type pick list, maintained in the CA Admin console.
entity MaterialType : cuid, managed {
  materialTypeCode        : String(40) not null;
  materialTypeDescription : String(180);
  isActive                : Boolean default true;
}

// Material Code: Tax Class pick list, maintained in the CA Admin console.
entity TaxClass : cuid, managed {
  taxClassCode        : String(40) not null;
  taxClassDescription : String(180);
  isActive            : Boolean default true;
}

// Project Code Creation (PCC) masters, maintained in the CA Admin console.
entity ArPcc : cuid, managed {
  srNo           : String(10);
  portfolio      : String(120);
  ar             : String(40) not null;
  division       : String(120);
  lastFourDigits : String(10);
  year           : String(10);
  highLevelPc    : String(40);
  isActive       : Boolean default true;
}

entity VendorsPcc : cuid, managed {
  srNo         : String(10);
  vendor       : String(120) not null;
  vendorLetter : String(5);
  isActive     : Boolean default true;
}

entity DivisionsPcc : cuid, managed {
  srNo           : String(10);
  division       : String(120) not null;
  divisionLetter : String(5);
  isActive       : Boolean default true;
}

entity ScopePcc : cuid, managed {
  scope    : String(20) not null;
  isActive : Boolean default true;
}

entity ProjectTypePcc : cuid, managed {
  projectType : String(20) not null;
  isActive    : Boolean default true;
}

entity PIRApprovers : cuid, managed {
  purchasingGroup : String(40) not null;
  description     : String(180);
  ccL1Approver    : Association to one Users @assert.target; // CC L1 Approver (UD) - CXO-1
  scmBuyer        : Association to one Users @assert.target;
  isActive        : Boolean default true;
}
