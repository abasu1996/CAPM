using { flowmate.common.db as db } from '../db/schema';

@path: '/odata/v4/flowmate-common'
@requires: 'authenticated-user'
@impl: './master-data.js'
service CommonMasterDataService {
  @restrict: [
    { grant: 'READ', to: ['MasterDataRead', 'MasterDataAdmin', 'UserProvisioning'] },
    { grant: '*', to: 'MasterDataAdmin' }
  ]
  entity Roles as projection on db.Roles;

  @restrict: [
    { grant: 'READ', to: ['MasterDataRead', 'MasterDataAdmin', 'UserProvisioning'] },
    { grant: '*', to: 'MasterDataAdmin' },
    { grant: ['CREATE', 'UPDATE', 'DELETE'], to: 'UserProvisioning' }
  ]
  entity Users as projection on db.Users {
    *,
    role : redirected to Roles,
    manager : redirected to Users
  };

  @restrict: [
    { grant: 'READ', to: ['MasterDataRead', 'MasterDataAdmin', 'UserProvisioning'] },
    { grant: '*', to: 'MasterDataAdmin' }
  ]
  entity Teams as projection on db.Teams {
    *,
    members : redirected to TeamMembers
  };

  @restrict: [
    { grant: 'READ', to: ['MasterDataRead', 'MasterDataAdmin', 'UserProvisioning'] },
    { grant: '*', to: 'MasterDataAdmin' }
  ]
  entity TeamMembers as projection on db.TeamMembers {
    *,
    team : redirected to Teams,
    user : redirected to Users
  };

  @restrict: [
    { grant: 'READ', to: ['MasterDataRead', 'MasterDataAdmin', 'UserProvisioning'] },
    { grant: '*', to: 'MasterDataAdmin' }
  ]
  entity RequesterTeams as projection on db.RequesterTeams {
    *,
    members : redirected to RequesterTeamMembers
  };

  @restrict: [
    { grant: 'READ', to: ['MasterDataRead', 'MasterDataAdmin', 'UserProvisioning'] },
    { grant: '*', to: 'MasterDataAdmin' }
  ]
  entity RequesterTeamMembers as projection on db.RequesterTeamMembers {
    *,
    team : redirected to RequesterTeams,
    user : redirected to Users
  };

  @restrict: [
    { grant: 'READ', to: ['MasterDataRead', 'MasterDataAdmin', 'VendorProvisioning'] },
    { grant: '*', to: 'MasterDataAdmin' },
    { grant: ['CREATE', 'UPDATE', 'DELETE'], to: 'VendorProvisioning' }
  ]
  entity Vendors as projection on db.Vendors;
  @restrict: [
  { grant: 'READ', to: ['MasterDataRead', 'MasterDataAdmin', 'CustomerProvisioning'] },
  { grant: '*', to: 'MasterDataAdmin' },
  { grant: ['CREATE', 'UPDATE', 'DELETE'], to: 'CustomerProvisioning' }
]
entity Customers as projection on db.Customers;

  @restrict: [
    { grant: 'READ', to: ['MasterDataRead', 'MasterDataAdmin', 'UserProvisioning'] },
    { grant: '*', to: 'MasterDataAdmin' }
  ]
  entity Delegations as projection on db.Delegations {
    *,
    delegator : redirected to Users,
    delegate  : redirected to Users
  };


   @restrict: [
    { grant: 'READ', to: ['MasterDataRead', 'MasterDataAdmin', 'UserProvisioning'] },
    { grant: '*', to: 'MasterDataAdmin' }
  ]
  entity Sites as projection on db.Sites;

   @restrict: [
    { grant: 'READ', to: ['MasterDataRead', 'MasterDataAdmin', 'UserProvisioning'] },
    { grant: '*', to: 'MasterDataAdmin' }
  ]
  entity Materials as projection on db.Materials;

   @restrict: [
    { grant: 'READ', to: ['MasterDataRead', 'MasterDataAdmin', 'UserProvisioning'] },
    { grant: '*', to: 'MasterDataAdmin' }
  ]
  entity ServiceCodes as projection on db.ServiceCodes;

   @restrict: [
    { grant: 'READ', to: ['MasterDataRead', 'MasterDataAdmin', 'UserProvisioning'] },
    { grant: '*', to: 'MasterDataAdmin' }
  ]
  entity PoNumbers as projection on db.PoNumbers;

   @restrict: [
    { grant: 'READ', to: ['MasterDataRead', 'MasterDataAdmin', 'UserProvisioning'] },
    { grant: '*', to: 'MasterDataAdmin' }
  ]
  entity Wbs as projection on db.Wbs;



   @restrict: [
    { grant: 'READ', to: ['MasterDataRead', 'MasterDataAdmin', 'UserProvisioning'] },
    { grant: '*', to: 'MasterDataAdmin' }
  ]
  entity DocumentTypes as projection on db.DocumentTypes;

   @restrict: [
    { grant: 'READ', to: ['MasterDataRead', 'MasterDataAdmin', 'UserProvisioning'] },
    { grant: '*', to: 'MasterDataAdmin' }
  ]
  entity CompanyCodes as projection on db.CompanyCodes;

   @restrict: [
    { grant: 'READ', to: ['MasterDataRead', 'MasterDataAdmin', 'UserProvisioning'] },
    { grant: '*', to: 'MasterDataAdmin' }
  ]
  entity PurchasingGroups as projection on db.PurchasingGroups;

  @restrict: [
    { grant: 'READ', to: ['MasterDataRead', 'MasterDataAdmin', 'UserProvisioning'] },
    { grant: '*', to: 'MasterDataAdmin' }
  ]
  entity PIRApprovers as projection on db.PIRApprovers {
    *,
    ccL1Approver : redirected to Users,
    scmBuyer     : redirected to Users
  };

     @restrict: [
    { grant: 'READ', to: ['MasterDataRead', 'MasterDataAdmin', 'UserProvisioning'] },
    { grant: '*', to: 'MasterDataAdmin' }
  ]
  entity Divisions as projection on db.Divisions;

   @restrict: [
    { grant: 'READ', to: ['MasterDataRead', 'MasterDataAdmin', 'UserProvisioning'] },
    { grant: '*', to: 'MasterDataAdmin' }
  ]
  entity PurchasingOrganizations as projection on db.PurchasingOrganizations;

  @restrict: [
    { grant: 'READ', to: ['MasterDataRead', 'MasterDataAdmin', 'UserProvisioning'] },
    { grant: '*', to: 'MasterDataAdmin' }
  ]
  entity Currencies as projection on db.Currencies;

    @restrict: [
    { grant: 'READ', to: ['MasterDataRead', 'MasterDataAdmin', 'UserProvisioning'] },
    { grant: '*', to: 'MasterDataAdmin' }
  ]
  entity ApplicableTaxes as projection on db.ApplicableTaxes;

     @restrict: [
    { grant: 'READ', to: ['MasterDataRead', 'MasterDataAdmin', 'UserProvisioning'] },
    { grant: '*', to: 'MasterDataAdmin' }
  ]
  entity Plant as projection on db.Plant;

    @restrict: [
    { grant: 'READ', to: ['MasterDataRead', 'MasterDataAdmin', 'UserProvisioning'] },
    { grant: '*', to: 'MasterDataAdmin' }
  ]
  entity ServiceGroups as projection on db.ServiceGroups;

    @restrict: [
    { grant: 'READ', to: ['MasterDataRead', 'MasterDataAdmin', 'UserProvisioning'] },
    { grant: '*', to: 'MasterDataAdmin' }
  ]
  entity ValuationClass as projection on db.ValuationClass;

  @restrict: [
    { grant: 'READ', to: ['MasterDataRead', 'MasterDataAdmin', 'UserProvisioning'] },
    { grant: '*', to: 'MasterDataAdmin' }
  ]
  entity ValuationClassScc as projection on db.ValuationClassScc;

  @restrict: [
    { grant: 'READ', to: ['MasterDataRead', 'MasterDataAdmin', 'UserProvisioning'] },
    { grant: '*', to: 'MasterDataAdmin' }
  ]
  entity StorageLocation as projection on db.StorageLocation;

  @restrict: [
    { grant: 'READ', to: ['MasterDataRead', 'MasterDataAdmin', 'UserProvisioning'] },
    { grant: '*', to: 'MasterDataAdmin' }
  ]
  entity SalesOrg as projection on db.SalesOrg;

   @restrict: [
    { grant: 'READ', to: ['MasterDataRead', 'MasterDataAdmin', 'UserProvisioning'] },
    { grant: '*', to: 'MasterDataAdmin' }
  ]
  entity Incoterms as projection on db.Incoterms;

    @restrict: [
    { grant: 'READ', to: ['MasterDataRead', 'MasterDataAdmin', 'UserProvisioning'] },
    { grant: '*', to: 'MasterDataAdmin' }
  ]
  entity CostCenter as projection on db.CostCenter;

  @restrict: [
    { grant: 'READ', to: ['MasterDataRead', 'MasterDataAdmin', 'UserProvisioning'] },
    { grant: '*', to: 'MasterDataAdmin' }
  ]
  entity MatGroup as projection on db.MatGroup;

  @restrict: [
    { grant: 'READ', to: ['MasterDataRead', 'MasterDataAdmin', 'UserProvisioning'] },
    { grant: '*', to: 'MasterDataAdmin' }
  ]
  entity ProfitCenter as projection on db.ProfitCenter;

  @restrict: [
    { grant: 'READ', to: ['MasterDataRead', 'MasterDataAdmin', 'UserProvisioning'] },
    { grant: '*', to: 'MasterDataAdmin' }
  ]
  entity MRPType as projection on db.MRPType;

  @restrict: [
    { grant: 'READ', to: ['MasterDataRead', 'MasterDataAdmin', 'UserProvisioning'] },
    { grant: '*', to: 'MasterDataAdmin' }
  ]
  entity AvailabilityCheck as projection on db.AvailabilityCheck;

  @restrict: [
    { grant: 'READ', to: ['MasterDataRead', 'MasterDataAdmin', 'UserProvisioning'] },
    { grant: '*', to: 'MasterDataAdmin' }
  ]
  entity SerialNumberProfile as projection on db.SerialNumberProfile;

  @restrict: [
    { grant: 'READ', to: ['MasterDataRead', 'MasterDataAdmin', 'UserProvisioning'] },
    { grant: '*', to: 'MasterDataAdmin' }
  ]
  entity DistributionChannel as projection on db.DistributionChannel;

  @restrict: [
    { grant: 'READ', to: ['MasterDataRead', 'MasterDataAdmin', 'UserProvisioning'] },
    { grant: '*', to: 'MasterDataAdmin' }
  ]
  entity ArReferences as projection on db.ArReferences;

  @restrict: [
    { grant: 'READ', to: ['MasterDataRead', 'MasterDataAdmin', 'UserProvisioning'] },
    { grant: '*', to: 'MasterDataAdmin' }
  ]
  entity PaymentTerms as projection on db.PaymentTerms;

  @restrict: [
    { grant: 'READ', to: ['MasterDataRead', 'MasterDataAdmin', 'UserProvisioning'] },
    { grant: '*', to: 'MasterDataAdmin' }
  ]
  entity SystemContractBasePO as projection on db.SystemContractBasePO;

  @restrict: [
    { grant: 'READ', to: ['MasterDataRead', 'MasterDataAdmin', 'UserProvisioning'] },
    { grant: '*', to: 'MasterDataAdmin' }
  ]
  entity ProcurementCategories as projection on db.ProcurementCategories;

  @restrict: [
    { grant: 'READ', to: ['MasterDataRead', 'MasterDataAdmin', 'UserProvisioning'] },
    { grant: '*', to: 'MasterDataAdmin' }
  ]
  entity ItemCategories as projection on db.ItemCategories;

  @restrict: [
    { grant: 'READ', to: ['MasterDataRead', 'MasterDataAdmin', 'UserProvisioning'] },
    { grant: '*', to: 'MasterDataAdmin' }
  ]
  entity AccountAssignments as projection on db.AccountAssignments;

  @restrict: [
    { grant: 'READ', to: ['MasterDataRead', 'MasterDataAdmin', 'UserProvisioning'] },
    { grant: '*', to: 'MasterDataAdmin' }
  ]
  entity ServiceCategories as projection on db.ServiceCategories;

  @restrict: [
    { grant: 'READ', to: ['MasterDataRead', 'MasterDataAdmin', 'UserProvisioning'] },
    { grant: '*', to: 'MasterDataAdmin' }
  ]
  entity UnitsOfMeasure as projection on db.UnitsOfMeasure;

  @restrict: [
    { grant: 'READ', to: ['MasterDataRead', 'MasterDataAdmin', 'UserProvisioning'] },
    { grant: '*', to: 'MasterDataAdmin' }
  ]
  entity Entity as projection on db.Entity;

  @restrict: [
    { grant: 'READ', to: ['MasterDataRead', 'MasterDataAdmin', 'UserProvisioning'] },
    { grant: '*', to: 'MasterDataAdmin' }
  ]
  entity Projects as projection on db.Projects;

  @restrict: [
    { grant: 'READ', to: ['MasterDataRead', 'MasterDataAdmin', 'UserProvisioning'] },
    { grant: '*', to: 'MasterDataAdmin' }
  ]
  entity ExtensionMaterialGroup as projection on db.ExtensionMaterialGroup;

  @restrict: [
    { grant: 'READ', to: ['MasterDataRead', 'MasterDataAdmin', 'UserProvisioning'] },
    { grant: '*', to: 'MasterDataAdmin' }
  ]
  entity ContractType as projection on db.ContractType;

  @restrict: [
    { grant: 'READ', to: ['MasterDataRead', 'MasterDataAdmin', 'UserProvisioning'] },
    { grant: '*', to: 'MasterDataAdmin' }
  ]
  entity BudgetCode as projection on db.BudgetCode;

  @restrict: [
    { grant: 'READ', to: ['MasterDataRead', 'MasterDataAdmin', 'UserProvisioning'] },
    { grant: '*', to: 'MasterDataAdmin' }
  ]
  entity ProductHierarchy as projection on db.ProductHierarchy;

  @restrict: [
    { grant: 'READ', to: ['MasterDataRead', 'MasterDataAdmin', 'UserProvisioning'] },
    { grant: '*', to: 'MasterDataAdmin' }
  ]
  entity MaterialType as projection on db.MaterialType;

  @restrict: [
    { grant: 'READ', to: ['MasterDataRead', 'MasterDataAdmin', 'UserProvisioning'] },
    { grant: '*', to: 'MasterDataAdmin' }
  ]
  entity TaxClass as projection on db.TaxClass;

  @restrict: [
    { grant: 'READ', to: ['MasterDataRead', 'MasterDataAdmin', 'UserProvisioning'] },
    { grant: '*', to: 'MasterDataAdmin' }
  ]
  entity ArPcc as projection on db.ArPcc;

  @restrict: [
    { grant: 'READ', to: ['MasterDataRead', 'MasterDataAdmin', 'UserProvisioning'] },
    { grant: '*', to: 'MasterDataAdmin' }
  ]
  entity VendorsPcc as projection on db.VendorsPcc;

  @restrict: [
    { grant: 'READ', to: ['MasterDataRead', 'MasterDataAdmin', 'UserProvisioning'] },
    { grant: '*', to: 'MasterDataAdmin' }
  ]
  entity DivisionsPcc as projection on db.DivisionsPcc;

  @restrict: [
    { grant: 'READ', to: ['MasterDataRead', 'MasterDataAdmin', 'UserProvisioning'] },
    { grant: '*', to: 'MasterDataAdmin' }
  ]
  entity ScopePcc as projection on db.ScopePcc;

  @restrict: [
    { grant: 'READ', to: ['MasterDataRead', 'MasterDataAdmin', 'UserProvisioning'] },
    { grant: '*', to: 'MasterDataAdmin' }
  ]
  entity ProjectTypePcc as projection on db.ProjectTypePcc;

  @restrict: [
    { grant: '*', to: ['MasterDataAdmin', 'UserProvisioning'] }
  ]
  action createUserWithTeams(
    userId: UUID,
    azureObjectId: String(100),
    userPrincipalName: String(255),
    displayName: String(160),
    email: String(255),
    department: String(100),
    roleCode: String(40),
    userType: String(20),
    managerId: UUID,
    teamIds: many UUID,
    isActive: Boolean
  ) returns Users;

  function getUserAdministrationCapabilities() returns {
    canMaintainUsers : Boolean;
  };
}
