sap.ui.define([
    "flowmate/controller/BaseController",
    "sap/ui/model/Filter",
    "sap/ui/model/FilterOperator",
    "sap/ui/model/json/JSONModel",
    "sap/m/MessageBox",
    "sap/m/MessageToast"
], (BaseController, Filter, FilterOperator, JSONModel, MessageBox, MessageToast) => {
    "use strict";
//Code list for the different configuration entities with their corresponding table IDs and title keys for display purposes.
    const CODE_LISTS = {
        ProcessTypes: { tableId: "processTypesTable", titleKey: "processTypesConfigTitle" },
        PaymentCategories: { tableId: "paymentCategoriesTable", titleKey: "paymentCategoriesConfigTitle" },
        FtkEntities: { tableId: "ftkEntitiesTable", titleKey: "ftkEntitiesConfigTitle" },
        Priorities: { tableId: "prioritiesTable", titleKey: "prioritiesConfigTitle" },
        ProcessStatus: { tableId: "processStatusTable", titleKey: "processStatusesConfigTitle" },
        TaskStatus: { tableId: "taskStatusTable", titleKey: "taskStatusesConfigTitle" },
        RequestDropDown: { tableId: "requestDropDownTable", titleKey: "requestDropdownConfigTitle" },
        Roles: { tableId: "rolesTable", titleKey: "rolesConfigTitle" },
        Currencies: { tableId: "currencyTable", titleKey: "currencyConfigTitle" },
        Categories: { tableId: "categoryTable", titleKey: "categoryConfigTitle" },
        PaymentSubCategories: { tableId: "paymentSubCategoryTable", titleKey: "paymentSubCategoryConfigTitle" },
        PaymentMethod: { tableId: "paymentMethodTable", titleKey: "paymentMethodConfigTitle" },
        TypeOfPayment: { tableId: "typeOfPaymentTable", titleKey: "typeOfPaymentConfigTitle" },
        RequestDivision: { tableId: "requestDivisionTable", titleKey: "requestDivisionConfigTitle" },
        Departments: { tableId: "departmentsTable", titleKey: "departmentsConfigTitle" },
        GuaranteeTypes: { tableId: "guaranteeTypesTable", titleKey: "guaranteeTypesConfigTitle" },
        TelcoOperators: { tableId: "telcoOperatorsTable", titleKey: "telcoOperatorsConfigTitle" },
        OtherPaymentTypes: { tableId: "otherPaymentTypesTable", titleKey: "otherPaymentTypesConfigTitle" },
        UtilityPaymentTypes: { tableId: "utilityPaymentTypesTable", titleKey: "utilityPaymentTypesConfigTitle" }
    };

    return BaseController.extend("flowmate.controller.AdminProcessConfig", {
        onInit() {
            this.getView().setModel(new JSONModel(this._emptyCodeList()), "configEdit");
            this.getView().setModel(new JSONModel(this._emptyProcessStep()), "stepEdit");
            this.getView().setModel(new JSONModel(this._emptySubType()), "subTypeEdit");
            this.getView().setModel(new JSONModel(this._emptyVendor()), "vendorEdit");
            this.getView().setModel(new JSONModel(this._emptyVendor()), "customerEdit");
            this.getView().setModel(new JSONModel(this._emptyCcCustodian()), "ccCustodianEdit");
            this.getView().setModel(new JSONModel(this._emptyCostCentre()), "costCentreEdit");
            this.getView().setModel(new JSONModel(this._emptyLoaApproval()), "loaApprovalEdit");
            this.getView().setModel(new JSONModel(this._emptyWorkingCalendar()), "calendarEdit");
            this.getView().setModel(new JSONModel(this._emptyHoliday()), "holidayEdit");
            this.getRouter().getRoute("RouteAdminProcessConfig").attachPatternMatched(this.onRouteMatched, this);
        },

        async onRouteMatched() {
            if (!await this.requireAdministrator()) {
                return;
            }

            this.setOneColumnLayout();
        },

        onSearchProcessSteps(oEvent) {
            const sQuery = oEvent.getParameter("query") || oEvent.getParameter("newValue") || "";
            const oBinding = this.byId("configTable").getBinding("items");

            if (!sQuery) {
                oBinding.filter([]);
                return;
            }

            oBinding.filter([
                new Filter({
                    filters: [
                        new Filter("referenceNumber", FilterOperator.Contains, sQuery),
                        new Filter("subProcessType_code", FilterOperator.Contains, sQuery),
                        new Filter("stepName", FilterOperator.Contains, sQuery),
                        new Filter("processorTeamName", FilterOperator.Contains, sQuery),
                        new Filter("role", FilterOperator.Contains, sQuery)
                    ],
                    and: false
                })
            ]);
        },

        onSearchCodeList(oEvent) {
            const sEntitySet = oEvent.getSource().data("entitySet");
            const sQuery = oEvent.getParameter("query") || oEvent.getParameter("newValue") || "";
            const oBinding = this.byId(CODE_LISTS[sEntitySet].tableId).getBinding("items");

            if (!sQuery) {
                oBinding.filter([]);
                return;
            }

            oBinding.filter([
                new Filter({
                    filters: [
                        new Filter("code", FilterOperator.Contains, sQuery),
                        new Filter("name", FilterOperator.Contains, sQuery),
                        new Filter("descr", FilterOperator.Contains, sQuery)
                    ],
                    and: false
                })
            ]);
        },

        onSearchSubTypes(oEvent) {
            this._filterTable(oEvent, "processSubTypesTable", [
                "code",
                "name",
                "descr",
                "processType_code",
                "processOwner",
                "activityDescription",
                "sapTCode"
            ]);
        },

        onSearchVendors(oEvent) {
            this._filterTable(oEvent, "vendorsTable", [
                "vendorCode",
                "vendorName",
                "vendorEmail"
            ]);
        },

    onSearchLoa(oEvent) {
        this._filterTable(oEvent, "loaApprovalTable", [
            "ruleCode",
            "description",
            "subProcessType_code",
            "approverRoleCodes",
            "approverUserIds",
            "conditionCode",
            "conditionDescription",
            "requestingDivision_code",
            "remarks"
            ]);
        },

        onSearchEmailNotifications(oEvent) {
            this._filterTable(oEvent, "emailNotificationLogTable", [
                "referenceNumber",
                "toRecipients",
                "subject",
                "status",
                "interfaceSystem",
                "errorMessage"
            ]);
        },

        onRefreshEmailNotifications() {
            this._refreshTable("emailNotificationLogTable");
        },

        onAddWorkingCalendar() {
            const oEntry = this._emptyWorkingCalendar();
            oEntry.dialogTitle = this.getText("addWorkingCalendarButton");
            this.getView().getModel("calendarEdit").setData(oEntry);
            this.byId("workingCalendarDialog").open();
        },

        async onEditWorkingCalendar(oEvent) {
            const oEntry = oEvent.getSource().getBindingContext().getObject();
            this.showBusy();
            try {
                const aSavedDays = await this._readList("/WorkingCalendarDays", {
                    filters: [new Filter("calendar_ID", FilterOperator.EQ, oEntry.ID)]
                });
                const aDefaults = this._defaultCalendarDays();
                const aDays = aDefaults.map((oDefault) => {
                    const oSaved = aSavedDays.find((oDay) => Number(oDay.dayOfWeek) === oDefault.dayOfWeek);
                    return oSaved ? {
                        ...oDefault,
                        ...oSaved,
                        startTime: this._normalizeTime(oSaved.startTime),
                        endTime: this._normalizeTime(oSaved.endTime)
                    } : oDefault;
                });
                this.getView().getModel("calendarEdit").setData({
                    ...oEntry,
                    isEdit: true,
                    dialogTitle: this.getText("editWorkingCalendarButton"),
                    days: aDays
                });
                this.byId("workingCalendarDialog").open();
            } catch (oError) {
                MessageBox.error(this._getErrorMessage(oError, "workingCalendarLoadErrorMessage"));
            } finally {
                this.hideBusy();
            }
        },

        onCloseWorkingCalendarDialog() {
            this.byId("workingCalendarDialog").close();
        },

        async onSaveWorkingCalendar() {
            const oEntry = this.getView().getModel("calendarEdit").getData();
            if (!String(oEntry.code || "").trim() || !String(oEntry.name || "").trim() || !String(oEntry.timeZone || "").trim()) {
                MessageBox.warning(this.getText("workingCalendarRequiredMessage"));
                return;
            }
            const oInvalidDay = oEntry.days.find((oDay) => oDay.isWorkingDay
                && (!oDay.startTime || !oDay.endTime || oDay.startTime >= oDay.endTime));
            if (oInvalidDay) {
                MessageBox.warning(this.getText("workingCalendarHoursInvalidMessage", [oInvalidDay.dayName]));
                return;
            }

            this.showBusy();
            try {
                const oPayload = {
                    code: String(oEntry.code).trim().toUpperCase(),
                    name: String(oEntry.name).trim(),
                    timeZone: String(oEntry.timeZone).trim(),
                    isDefault: Boolean(oEntry.isDefault),
                    isActive: Boolean(oEntry.isActive)
                };
                let sCalendarId = oEntry.ID;
                if (oEntry.isEdit) {
                    await this.updateEntry(`/WorkingCalendars(guid'${sCalendarId}')`, oPayload);
                } else {
                    const oCreated = await this.createEntry("/WorkingCalendars", oPayload);
                    sCalendarId = oCreated.ID;
                }
                await Promise.all(oEntry.days.map((oDay) => {
                    const oDayPayload = {
                        calendar_ID: sCalendarId,
                        dayOfWeek: Number(oDay.dayOfWeek),
                        isWorkingDay: Boolean(oDay.isWorkingDay),
                        startTime: oDay.isWorkingDay ? this._toODataTime(oDay.startTime) : null,
                        endTime: oDay.isWorkingDay ? this._toODataTime(oDay.endTime) : null
                    };
                    return oDay.ID
                        ? this.updateEntry(`/WorkingCalendarDays(guid'${oDay.ID}')`, oDayPayload)
                        : this.createEntry("/WorkingCalendarDays", oDayPayload);
                }));
                await this._recalculateCalendarSla(sCalendarId);
                MessageToast.show(this.getText(oEntry.isEdit ? "workingCalendarUpdatedMessage" : "workingCalendarCreatedMessage"));
                this._refreshTable("workingCalendarsTable");
                this.onCloseWorkingCalendarDialog();
            } catch (oError) {
                MessageBox.error(this._getErrorMessage(oError, "workingCalendarSaveErrorMessage"));
            } finally {
                this.hideBusy();
            }
        },

        async onDeleteSelectedWorkingCalendars() {
            await this._deleteSelectedByKey({
                tableId: "workingCalendarsTable",
                path: (sId) => `/WorkingCalendars(guid'${sId}')`,
                keyProperty: "ID",
                confirmKey: "deleteWorkingCalendarsConfirmMessage",
                successKey: "workingCalendarsDeletedMessage",
                errorKey: "workingCalendarDeleteErrorMessage"
            });
        },

        onAddHoliday() {
            const oEntry = this._emptyHoliday();
            oEntry.dialogTitle = this.getText("addHolidayButton");
            this.getView().getModel("holidayEdit").setData(oEntry);
            this.byId("holidayDialog").open();
        },

        onEditHoliday(oEvent) {
            const oEntry = oEvent.getSource().getBindingContext().getObject();
            this.getView().getModel("holidayEdit").setData({
                ...oEntry,
                startTime: this._normalizeTime(oEntry.startTime),
                endTime: this._normalizeTime(oEntry.endTime),
                isEdit: true,
                dialogTitle: this.getText("editHolidayButton")
            });
            this.byId("holidayDialog").open();
        },

        onCloseHolidayDialog() {
            this.byId("holidayDialog").close();
        },

        async onSaveHoliday() {
            const oEntry = this.getView().getModel("holidayEdit").getData();
            if (!oEntry.calendar_ID || !oEntry.holidayDate || !String(oEntry.name || "").trim()) {
                MessageBox.warning(this.getText("holidayRequiredMessage"));
                return;
            }
            if (oEntry.isWorkingDay && (!oEntry.startTime || !oEntry.endTime || oEntry.startTime >= oEntry.endTime)) {
                MessageBox.warning(this.getText("holidayHoursInvalidMessage"));
                return;
            }
            await this._saveConfigEntity({
                isEdit: oEntry.isEdit,
                createPath: "/WorkingCalendarHolidays",
                updatePath: `/WorkingCalendarHolidays(guid'${oEntry.ID}')`,
                payload: {
                    calendar_ID: oEntry.calendar_ID,
                    holidayDate: oEntry.holidayDate,
                    name: String(oEntry.name).trim(),
                    isWorkingDay: Boolean(oEntry.isWorkingDay),
                    startTime: oEntry.isWorkingDay ? this._toODataTime(oEntry.startTime) : null,
                    endTime: oEntry.isWorkingDay ? this._toODataTime(oEntry.endTime) : null,
                    isActive: Boolean(oEntry.isActive),
                    notes: oEntry.notes
                },
                successCreateKey: "holidayCreatedMessage",
                successUpdateKey: "holidayUpdatedMessage",
                errorKey: "holidaySaveErrorMessage",
                tableId: "workingCalendarHolidaysTable",
                afterSave: () => this._recalculateCalendarSla(oEntry.calendar_ID),
                close: () => this.onCloseHolidayDialog()
            });
        },

        async onDeleteSelectedHolidays() {
            await this._deleteSelectedByKey({
                tableId: "workingCalendarHolidaysTable",
                path: (sId) => `/WorkingCalendarHolidays(guid'${sId}')`,
                keyProperty: "ID",
                confirmKey: "deleteHolidaysConfirmMessage",
                successKey: "holidaysDeletedMessage",
                errorKey: "holidayDeleteErrorMessage",
                afterDelete: (aContexts) => Promise.all([...new Set(aContexts.map((oContext) => oContext.getProperty("calendar_ID")).filter(Boolean))]
                    .map((sCalendarId) => this._recalculateCalendarSla(sCalendarId)))
            });
        },

        async _recalculateCalendarSla(sCalendarId) {
            if (!sCalendarId) return;
            await this.callAction("recalculateOpenSlaDeadlines", { calendarId: sCalendarId });
        },

        onAddLoaApproval() {
            const oEntry = this._emptyLoaApproval();

            oEntry.dialogTitle = this.getText("addLoaApprovalButton");
            this.getView().getModel("loaApprovalEdit").setData(oEntry);
            this.byId("loaApprovalDialog").open();
        },

        onEditLoaApproval(oEvent) {
            const oEntry = oEvent.getSource().getBindingContext().getObject();

            this.getView().getModel("loaApprovalEdit").setData({
                ...oEntry,
                directUsers: String(oEntry.approverUserIds || "")
                    .split(";")
                    .map((sUserId) => sUserId.trim())
                    .filter(Boolean)
                    .map((sUserId) => ({ ID: sUserId, displayName: sUserId })),
                isEdit: true,
                dialogTitle: this.getText("editLoaApprovalButton")
            });
            this.byId("loaApprovalDialog").open();
        },

        onCloseLoaApprovalDialog() {
            this.byId("loaApprovalDialog").close();
        },

        onLoaDirectUserAssignmentSelect(oEvent) {
            const bSelected = oEvent.getParameter("selected");
            const oModel = this.getView().getModel("loaApprovalEdit");
            oModel.setProperty("/directUserAssignment", bSelected);
        },

        onLoaDirectUsersValueHelpRequest() {
            this.byId("loaDirectUsersValueHelpDialog").open();
        },

        onLoaDirectUsersValueHelpSearch(oEvent) {
            const sQuery = oEvent.getParameter("value") || "";
            const oBinding = oEvent.getSource().getBinding("items");
            const aFilters = [new Filter("isActive", FilterOperator.EQ, true)];
            if (sQuery.trim()) {
                aFilters.push(new Filter({
                    filters: [
                        new Filter("displayName", FilterOperator.Contains, sQuery),
                        new Filter("email", FilterOperator.Contains, sQuery),
                        new Filter("userPrincipalName", FilterOperator.Contains, sQuery)
                    ],
                    and: false
                }));
            }
            oBinding.filter(aFilters);
        },

        onLoaDirectUsersValueHelpConfirm(oEvent) {
            const aSelectedItems = oEvent.getParameter("selectedItems") || [];
            const oModel = this.getView().getModel("loaApprovalEdit");
            const aExisting = oModel.getProperty("/directUsers") || [];
            const oById = new Map(aExisting.filter((oUser) => oUser?.ID).map((oUser) => [String(oUser.ID), oUser]));

            aSelectedItems.forEach((oItem) => {
                const oContext = oItem.getBindingContext();
                if (!oContext) return;
                const oUser = oContext.getObject();
                oById.set(String(oUser.ID), {
                    ID: oUser.ID,
                    displayName: oUser.displayName || oUser.email || oUser.ID,
                    email: oUser.email
                });
            });

            const aUsers = [...oById.values()];
            oModel.setProperty("/directUsers", aUsers);
            oModel.setProperty("/approverUserIds", aUsers.map((oUser) => oUser.ID).join(";"));
            this.onLoaDirectUsersValueHelpClose(oEvent);
        },

        onLoaDirectUserTokenUpdate(oEvent) {
            if (oEvent.getParameter("type") !== "removed") return;
            const aRemovedKeys = (oEvent.getParameter("removedTokens") || [])
                .map((oToken) => String(oToken.getKey() || ""));
            const oModel = this.getView().getModel("loaApprovalEdit");
            const aUsers = (oModel.getProperty("/directUsers") || [])
                .filter((oUser) => !aRemovedKeys.includes(String(oUser.ID)));
            oModel.setProperty("/directUsers", aUsers);
            oModel.setProperty("/approverUserIds", aUsers.map((oUser) => oUser.ID).join(";"));
        },

        onLoaDirectUsersValueHelpClose(oEvent) {
            oEvent.getSource().getBinding("items")?.filter([
                new Filter("isActive", FilterOperator.EQ, true)
            ]);
        },

        async onSaveLoaApproval() {
            const oEntry = this.getView().getModel("loaApprovalEdit").getData();
            const sRuleCode = String(oEntry.ruleCode || "").trim();
            const sApproverRoleCodes = String(oEntry.approverRoleCodes || "").trim();
            const aDirectUsers = (oEntry.directUsers || []).filter((oUser) => oUser?.ID);
            const sApproverUserIds = [...new Set(aDirectUsers.map((oUser) => String(oUser.ID).trim()).filter(Boolean))].join(";");
            const bDirectUsers = Boolean(oEntry.directUserAssignment);
            const fMinimumAmount = this._optionalNumber(oEntry.minimumAmount);
            const fMaximumAmount = this._optionalNumber(oEntry.maximumAmount);

        if (!sRuleCode || (bDirectUsers ? !sApproverUserIds : !sApproverRoleCodes)
            || (!bDirectUsers && String(oEntry.approvalMode || "SINGLE").toUpperCase() === "SINGLE"
                && sApproverRoleCodes.split(";").map((sRole) => sRole.trim()).filter(Boolean).length > 1)
            || (fMinimumAmount !== null && !Number.isFinite(fMinimumAmount))
            || (fMaximumAmount !== null && !Number.isFinite(fMaximumAmount))
            || (fMinimumAmount !== null && fMaximumAmount !== null && fMinimumAmount > fMaximumAmount)) {
                MessageBox.warning(this.getText("loaApprovalRequiredMessage"));
                return;
            }

            await this._saveConfigEntity({
                isEdit: oEntry.isEdit,
                createPath: "/LoaApproval",
                updatePath: `/LoaApproval(guid'${oEntry.ID}')`,
                payload: {
                    ruleCode: sRuleCode,
                    description: String(oEntry.description || "").trim(),
                    subProcessType_code: oEntry.subProcessType_code || null,
                    minimumAmount: fMinimumAmount,
                    maximumAmount: fMaximumAmount,
                    minimumInclusive: oEntry.minimumInclusive !== false,
                    maximumInclusive: oEntry.maximumInclusive !== false,
                    approvalMode: oEntry.approvalMode || "SINGLE",
                    approverRoleCodes: bDirectUsers ? null : sApproverRoleCodes,
                    requireAllApprovers: Boolean(oEntry.requireAllApprovers),
                    directUserAssignment: bDirectUsers,
                    approverUserIds: bDirectUsers ? sApproverUserIds : null,
                    conditionCode: String(oEntry.conditionCode || "").trim() || null,
                    conditionDescription: String(oEntry.conditionDescription || "").trim() || null,
                    priority: Number(oEntry.priority || 0),
                    requestingDivision_code: oEntry.requestingDivision_code || null,
                    isActive: oEntry.isActive !== false,
                    remarks: String(oEntry.remarks || "").trim() || null
                },
                successCreateKey: "loaApprovalCreatedMessage",
                successUpdateKey: "loaApprovalUpdatedMessage",
                errorKey: "loaApprovalSaveErrorMessage",
                tableId: "loaApprovalTable",
                close: () => this.onCloseLoaApprovalDialog()
            });
        },

        async onDeleteSelectedLoaApprovals() {
            await this._deleteSelectedByKey({
                tableId: "loaApprovalTable",
                path: (sId) => `/LoaApproval(guid'${sId}')`,
                keyProperty: "ID",
                confirmKey: "deleteSelectedLoaApprovalsConfirmMessage",
                successKey: "selectedLoaApprovalsDeletedMessage",
                errorKey: "loaApprovalDeleteErrorMessage"
            });
        },

        onAddVendor() {
            const oEntry = this._emptyVendor();

            oEntry.dialogTitle = this.getText("addVendorButton");
            this.getView().getModel("vendorEdit").setData(oEntry);
            this.byId("vendorDialog").open();
        },

        onEditVendor(oEvent) {
            const oEntry = oEvent.getSource().getBindingContext().getObject();

            this.getView().getModel("vendorEdit").setData({
                ...oEntry,
                isEdit: true,
                dialogTitle: this.getText("editVendorButton")
            });
            this.byId("vendorDialog").open();
        },

        onCloseVendorDialog() {
            this.byId("vendorDialog").close();
        },

        async onSaveVendor() {
            const oEntry = this.getView().getModel("vendorEdit").getData();
            const sVendorCode = String(oEntry.vendorCode || "").trim();
            const sVendorName = String(oEntry.vendorName || "").trim();
            const sVendorEmail = String(oEntry.vendorEmail || "").trim();
            const sAccountGroup = String(oEntry.AccountGroup || "").trim();

            if (!sVendorCode || !sVendorName) {
                MessageBox.warning(this.getText("vendorRequiredMessage"));
                return;
            }

            if (sVendorEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(sVendorEmail)) {
                MessageBox.warning(this.getText("vendorEmailInvalidMessage"));
                return;
            }

            await this._saveConfigEntity({
                isEdit: oEntry.isEdit,
                createPath: "/Vendors",
                updatePath: `/Vendors(guid'${oEntry.ID}')`,
                payload: {
                    vendorCode: sVendorCode,
                    vendorName: sVendorName,
                    vendorEmail: sVendorEmail || null,
                    AccountGroup: sAccountGroup || null
                },
                successCreateKey: "vendorCreatedMessage",
                successUpdateKey: "vendorUpdatedMessage",
                errorKey: "vendorSaveErrorMessage",
                tableId: "vendorsTable",
                close: () => this.onCloseVendorDialog()
            });
        },

        async onDeleteSelectedVendors() {
            await this._deleteSelectedByKey({
                tableId: "vendorsTable",
                path: (sId) => `/Vendors(guid'${sId}')`,
                keyProperty: "ID",
                confirmKey: "deleteSelectedVendorsConfirmMessage",
                successKey: "selectedVendorsDeletedMessage",
                errorKey: "vendorDeleteErrorMessage"
            });
        },

        onAddCustomer() {
            const oEntry = this._emptyCustomer();

            oEntry.dialogTitle = this.getText("addCustomerButton");
            this.getView().getModel("customerEdit").setData(oEntry);
            this.byId("customerDialog").open();
        },

        onEditCustomer(oEvent) {
            const oEntry = oEvent.getSource().getBindingContext().getObject();

            this.getView().getModel("customerEdit").setData({
                ...oEntry,
                isEdit: true,
                dialogTitle: this.getText("editCustomerButton")
            });
            this.byId("customerDialog").open();
        },

        onCloseCustomerDialog() {
            this.byId("customerDialog").close();
        },

        async onSaveCustomer() {
            const oEntry = this.getView().getModel("customerEdit").getData();
            const sCustomerCode = String(oEntry.customerCode || "").trim();
            const sCustomerName = String(oEntry.customerName || "").trim();
            const sCustomerEmail = String(oEntry.customerEmail || "").trim();

            if (!sCustomerCode || !sCustomerName) {
                MessageBox.warning(this.getText("customerRequiredMessage"));
                return;
            }

            if (sCustomerEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(sCustomerEmail)) {
                MessageBox.warning(this.getText("customerEmailInvalidMessage"));
                return;
            }

            await this._saveConfigEntity({
                isEdit: oEntry.isEdit,
                createPath: "/Customers",
                updatePath: `/Customers(guid'${oEntry.ID}')`,
                payload: {
                    customerCode: sCustomerCode,
                    customerName: sCustomerName,
                    customerEmail: sCustomerEmail || null
                },
                successCreateKey: "customerCreatedMessage",
                successUpdateKey: "customerUpdatedMessage",
                errorKey: "customerSaveErrorMessage",
                tableId: "customersTable",
                close: () => this.onCloseCustomerDialog()
            });
        },

        async onDeleteSelectedCustomers() {
            await this._deleteSelectedByKey({
                tableId: "customersTable",
                path: (sId) => `/Customers(guid'${sId}')`,
                keyProperty: "ID",
                confirmKey: "deleteSelectedCustomersConfirmMessage",
                successKey: "selectedCustomersDeletedMessage",
                errorKey: "customerDeleteErrorMessage"
            });
        },

        onSearchCustomers(oEvent) {
            const sQuery = (oEvent.getParameter("query") ?? oEvent.getParameter("newValue") ?? "").trim();
            const oBinding = this.byId("customersTable").getBinding("items");

            if (!sQuery) {
                oBinding.filter([]);
                return;
            }

            oBinding.filter([
                new Filter({
                    filters: ["customerCode", "customerName", "customerEmail"].map((sProperty) => new Filter({
                        path: sProperty,
                        operator: FilterOperator.Contains,
                        value1: sQuery,
                        caseSensitive: false
                    })),
                    and: false
                })
            ]);
        },
        onAddCcCustodian() {
            const oEntry = this._emptyCcCustodian();
            oEntry.dialogTitle = this.getText("addCcCustodianButton");
            this.getView().getModel("ccCustodianEdit").setData(oEntry);
            this.byId("ccCustodianDialog").open();
        },

        onEditCcCustodian(oEvent) {
            const oEntry = oEvent.getSource().getBindingContext().getObject();
            this.getView().getModel("ccCustodianEdit").setData({
                ...oEntry,
                isEdit: true,
                dialogTitle: this.getText("editCcCustodianButton")
            });
            this.byId("ccCustodianDialog").open();
        },

        onCloseCcCustodianDialog() {
            this.byId("ccCustodianDialog").close();
        },

        async onSaveCcCustodian() {
            const oEntry = this.getView().getModel("ccCustodianEdit").getData();
            const sCustodianName = String(oEntry.custodianName || "").trim();
            const sEmail = String(oEntry.email || "").trim();

            if (!sCustodianName) {
                MessageBox.warning(this.getText("ccCustodianRequiredMessage"));
                return;
            }

            if (sEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(sEmail)) {
                MessageBox.warning(this.getText("ccCustodianEmailInvalidMessage"));
                return;
            }

            await this._saveConfigEntity({
                isEdit: oEntry.isEdit,
                createPath: "/CcCustodians",
                updatePath: `/CcCustodians(guid'${oEntry.ID}')`,
                payload: {
                    custodianName: sCustodianName,
                    email: sEmail || null,
                    isActive: Boolean(oEntry.isActive)
                },
                successCreateKey: "ccCustodianCreatedMessage",
                successUpdateKey: "ccCustodianUpdatedMessage",
                errorKey: "ccCustodianSaveErrorMessage",
                tableId: "ccCustodiansTable",
                close: () => this.onCloseCcCustodianDialog()
            });
        },

        async onDeleteSelectedCcCustodians() {
            await this._deleteSelectedByKey({
                tableId: "ccCustodiansTable",
                path: (sId) => `/CcCustodians(guid'${sId}')`,
                keyProperty: "ID",
                confirmKey: "deleteSelectedCcCustodiansConfirmMessage",
                successKey: "selectedCcCustodiansDeletedMessage",
                errorKey: "ccCustodianDeleteErrorMessage"
            });
        },

        onSearchCcCustodians(oEvent) {
            this._filterTable(oEvent, "ccCustodiansTable", ["custodianName", "email"]);
        },
        onSearchCostCentres(oEvent) {
            this._filterTable(oEvent, "costCentresTable", ["code", "name", "businessEntity_code"]);
        },

        onAddCostCentre() {
            const oEntry = this._emptyCostCentre();
            oEntry.dialogTitle = this.getText("addCostCentreButton");
            this.getView().getModel("costCentreEdit").setData(oEntry);
            this.byId("costCentreDialog").open();
        },

        onEditCostCentre(oEvent) {
            const oEntry = oEvent.getSource().getBindingContext().getObject();
            this.getView().getModel("costCentreEdit").setData({
                ...oEntry,
                isEdit: true,
                dialogTitle: this.getText("editCostCentreButton")
            });
            this.byId("costCentreDialog").open();
        },

        onCloseCostCentreDialog() {
            this.byId("costCentreDialog").close();
        },

        async onSaveCostCentre() {
            const oEntry = this.getView().getModel("costCentreEdit").getData();
            const sCode = String(oEntry.code || "").trim().toUpperCase();

            if (!oEntry.businessEntity_code || !sCode) {
                MessageBox.warning(this.getText("costCentreRequiredMessage"));
                return;
            }

            await this._saveConfigEntity({
                isEdit: oEntry.isEdit,
                createPath: "/CostCentres",
                updatePath: this._costCentrePath(oEntry.businessEntity_code, sCode),
                payload: {
                    businessEntity_code: oEntry.businessEntity_code,
                    code: sCode,
                    name: String(oEntry.name || "").trim() || null,
                    isActive: Boolean(oEntry.isActive)
                },
                successCreateKey: "costCentreCreatedMessage",
                successUpdateKey: "costCentreUpdatedMessage",
                errorKey: "costCentreSaveErrorMessage",
                tableId: "costCentresTable",
                close: () => this.onCloseCostCentreDialog()
            });
        },

        async onDeleteSelectedCostCentres() {
            const oTable = this.byId("costCentresTable");
            const aPaths = oTable.getSelectedContexts().map((oContext) => this._costCentrePath(
                oContext.getProperty("businessEntity_code"),
                oContext.getProperty("code")
            ));

            if (!aPaths.length) {
                MessageToast.show(this.getText("selectItemsToDeleteMessage"));
                return;
            }
            if (!await this._confirmDelete("deleteSelectedCostCentresConfirmMessage", [aPaths.length])) {
                return;
            }

            this.showBusy();
            try {
                await Promise.all(aPaths.map((sPath) => this.removeEntry(sPath)));
                MessageToast.show(this.getText("selectedCostCentresDeletedMessage", [aPaths.length]));
                oTable.removeSelections(true);
                this._refreshTable("costCentresTable");
            } catch (oError) {
                MessageBox.error(this._getErrorMessage(oError, "costCentreDeleteErrorMessage"));
            } finally {
                this.hideBusy();
            }
        },
        // Composite key: businessEntity + code
        _costCentrePath(sEntity, sCode) {
            const fnKey = (s) => encodeURIComponent(String(s).replace(/'/g, "''"));
            return `/CostCentres(businessEntity_code='${fnKey(sEntity)}',code='${fnKey(sCode)}')`;
        },

        onAddCodeList(oEvent) {
            const sEntitySet = oEvent.getSource().data("entitySet");
            const oEntry = this._emptyCodeList();

            oEntry.entitySet = sEntitySet;
            oEntry.dialogTitle = `${this.getText("addConfigValueButton")} - ${this.getText(CODE_LISTS[sEntitySet].titleKey)}`;
            this.getView().getModel("configEdit").setData(oEntry);
            this.byId("codeListDialog").open();
        },

        onEditCodeList(oEvent) {
            const sEntitySet = oEvent.getSource().data("entitySet");
            const oEntry = oEvent.getSource().getBindingContext().getObject();

            this.getView().getModel("configEdit").setData({
                ...oEntry,
                entitySet: sEntitySet,
                isEdit: true,
                dialogTitle: `${this.getText("editConfigValueButton")} - ${this.getText(CODE_LISTS[sEntitySet].titleKey)}`
            });
            this.byId("codeListDialog").open();
        },

        onCloseCodeListDialog() {
            this.byId("codeListDialog").close();
        },

        async onSaveCodeList() {
            const oEntry = this.getView().getModel("configEdit").getData();

            if (!oEntry.code || !oEntry.name || !oEntry.descr) {
                MessageBox.warning(this.getText("configValueRequiredMessage"));
                return;
            }

            const oPayload = {
                code: oEntry.code,
                name: oEntry.name,
                descr: oEntry.descr,
                isActive: Boolean(oEntry.isActive)
            };

            if (oEntry.entitySet === "RequestDropDown") {
                oPayload.description = oEntry.descr;
            }

            this.showBusy();

            try {
                if (oEntry.isEdit) {
                    await this.updateEntry(this._codeListPath(oEntry.entitySet, oEntry.code), oPayload);
                    MessageToast.show(this.getText("configValueUpdatedMessage"));
                } else {
                    await this.createEntry(`/${oEntry.entitySet}`, oPayload);
                    MessageToast.show(this.getText("configValueCreatedMessage"));
                }

                this._refreshTable(CODE_LISTS[oEntry.entitySet].tableId);
                this.onCloseCodeListDialog();
            } catch (oError) {
                MessageBox.error(this._getErrorMessage(oError, "configValueSaveErrorMessage"));
            } finally {
                this.hideBusy();
            }
        },

        async onDeleteSelectedCodeList(oEvent) {
            const sEntitySet = oEvent.getSource().data("entitySet");
            const oTable = this.byId(CODE_LISTS[sEntitySet].tableId);
            const aCodes = oTable.getSelectedContexts().map((oContext) => oContext.getProperty("code"));

            if (!aCodes.length) {
                MessageToast.show(this.getText("selectItemsToDeleteMessage"));
                return;
            }

            const bConfirmed = await this._confirmDelete("deleteSelectedConfigValuesConfirmMessage", [aCodes.length]);

            if (!bConfirmed) {
                return;
            }

            this.showBusy();

            try {
                await Promise.all(aCodes.map((sCode) => this.removeEntry(this._codeListPath(sEntitySet, sCode))));
                MessageToast.show(this.getText("selectedConfigValuesDeletedMessage", [aCodes.length]));
                oTable.removeSelections(true);
                this._refreshTable(CODE_LISTS[sEntitySet].tableId);
            } catch (oError) {
                MessageBox.error(this._getErrorMessage(oError, "configValueDeleteErrorMessage"));
            } finally {
                this.hideBusy();
            }
        },

        onAddProcessStep() {
            const oEntry = this._emptyProcessStep();

            oEntry.dialogTitle = this.getText("addProcessStepButton");
            this.getView().getModel("stepEdit").setData(oEntry);
            this.byId("processStepDialog").open();
        },

        onEditProcessStep(oEvent) {
            const oEntry = oEvent.getSource().getBindingContext().getObject();

            this.getView().getModel("stepEdit").setData({
                ...oEntry,
                stepType: oEntry.stepType || "PROCESSING",
                reportingCategory: oEntry.reportingCategory || "",
                marksI2pReceipt: Boolean(oEntry.marksI2pReceipt),
                requestOrigin: oEntry.requestOrigin || "INTERNAL_USER",
                isActiveDemandTask: Boolean(oEntry.isActiveDemandTask),
                isVendorNotification: Boolean(oEntry.isVendorNotification),
                isEdit: true,
                dialogTitle: this.getText("editProcessStepButton")
            });
            this.byId("processStepDialog").open();
        },

        onCloseProcessStepDialog() {
            this.byId("processStepDialog").close();
            this._reconcileDataRequestBusyState();
        },

        onStepTypeChange() {
            const oModel = this.getView().getModel("stepEdit");
            if (oModel.getProperty("/stepType") === "LOA") {
                oModel.setProperty("/processorTeam_ID", null);
                oModel.setProperty("/processorTeamName", null);
                oModel.setProperty("/processorUser_ID", null);
                oModel.setProperty("/processorUserName", null);
                oModel.setProperty("/requestOrigin", null);
                oModel.setProperty("/isVendorNotification", false);
                oModel.setProperty("/isActiveDemandTask", false);
            } else if (!oModel.getProperty("/requestOrigin")) {
                oModel.setProperty("/requestOrigin", "INTERNAL_USER");
            }
        },

        async onSaveProcessStep() {
            const oEntry = this.getView().getModel("stepEdit").getData();

            if (!oEntry.subProcessType_code || !oEntry.stepNo || !oEntry.stepName
                || (oEntry.stepType !== "LOA" && !oEntry.requestOrigin)) {
                MessageBox.warning(this.getText("processStepRequiredMessage"));
                return;
            }
            const bRequesterNotification = Boolean(oEntry.isVendorNotification);
            const oPayload = {
                subProcessType_code: oEntry.subProcessType_code,
                stepNo: Number(oEntry.stepNo),
                stepName: oEntry.stepName,
                stepType: oEntry.stepType || "PROCESSING",
                activityDescription: oEntry.activityDescription,
                processorTeam_ID: bRequesterNotification ? null : (oEntry.processorTeam_ID || null),
                processorTeamName: bRequesterNotification ? null : (oEntry.processorTeamName || null),
                processorUser_ID: (bRequesterNotification || oEntry.stepType === "LOA") ? null : (oEntry.processorUser_ID || null),
                processorUserName: (bRequesterNotification || oEntry.stepType === "LOA" || !oEntry.processorUser_ID) ? null : (oEntry.processorUserName || null),
                requestOrigin: oEntry.stepType === "LOA" ? null : oEntry.requestOrigin,
                slaDays: this._optionalNumber(oEntry.slaDays),
                reportingCategory: oEntry.reportingCategory || null,
                marksI2pReceipt: Boolean(oEntry.marksI2pReceipt),
                isActiveDemandTask: Boolean(oEntry.isActiveDemandTask),
                isVendorNotification: bRequesterNotification
            };

            this.showBusy();

            try {
                if (oEntry.isEdit) {
                    await this.updateEntry(`/ProcessStepConfig(guid'${oEntry.ID}')`, oPayload);
                    MessageToast.show(this.getText("processStepUpdatedMessage"));
                } else {
                    await this.createEntry("/ProcessStepConfig", oPayload);
                    MessageToast.show(this.getText("processStepCreatedMessage"));
                }

                this._refreshTable("configTable");
                this.onCloseProcessStepDialog();
            } catch (oError) {
                MessageBox.error(this._getErrorMessage(oError, "processStepSaveErrorMessage"));
            } finally {
                this.hideBusy();
            }
        },

        async onDeleteSelectedProcessSteps() {
            const oTable = this.byId("configTable");
            const aStepIds = oTable.getSelectedContexts().map((oContext) => oContext.getProperty("ID"));

            if (!aStepIds.length) {
                MessageToast.show(this.getText("selectItemsToDeleteMessage"));
                return;
            }

            const bConfirmed = await this._confirmDelete("deleteSelectedProcessStepsConfirmMessage", [aStepIds.length]);

            if (!bConfirmed) {
                return;
            }

            this.showBusy();

            try {
                await Promise.all(aStepIds.map((sStepId) => this.removeEntry(`/ProcessStepConfig(guid'${sStepId}')`)));
                MessageToast.show(this.getText("selectedProcessStepsDeletedMessage", [aStepIds.length]));
                oTable.removeSelections(true);
                this._refreshTable("configTable");
            } catch (oError) {
                MessageBox.error(this._getErrorMessage(oError, "processStepDeleteErrorMessage"));
            } finally {
                this.hideBusy();
            }
        },

        onStepTeamValueHelpRequest() {
            this.byId("processStepTeamValueHelpDialog").open();
        },

        onStepTeamSuggestionSelected(oEvent) {
            const oContext = this._getSuggestionContext(oEvent);

            if (!oContext) {
                return;
            }

            const oModel = this.getView().getModel("stepEdit");
            oModel.setProperty("/processorTeam_ID", oContext.getProperty("ID"));
            oModel.setProperty("/processorTeamName", oContext.getProperty("name"));
        },

        onStepTeamLiveChange() {
            this.getView().getModel("stepEdit").setProperty("/processorTeam_ID", "");
        },

        onStepTeamValueHelpSearch(oEvent) {
            const sQuery = oEvent.getParameter("value") || "";
            const oBinding = oEvent.getSource().getBinding("items");

            if (!sQuery) {
                oBinding.filter([]);
                return;
            }

            oBinding.filter([
                new Filter({
                    filters: [
                        new Filter("teamCode", FilterOperator.Contains, sQuery),
                        new Filter("name", FilterOperator.Contains, sQuery),
                        new Filter("description", FilterOperator.Contains, sQuery)
                    ],
                    and: false
                })
            ]);
        },

        onStepTeamValueHelpConfirm(oEvent) {
            const oContext = oEvent.getParameter("selectedItem")?.getBindingContext();

            if (!oContext) {
                return;
            }

            const oModel = this.getView().getModel("stepEdit");
            oModel.setProperty("/processorTeam_ID", oContext.getProperty("ID"));
            oModel.setProperty("/processorTeamName", oContext.getProperty("name"));
            this.onStepTeamValueHelpClose(oEvent);
        },

        onStepTeamValueHelpClose(oEvent) {
            oEvent.getSource().getBinding("items")?.filter([]);
        },
        onStepProcessorValueHelpRequest() {
            this.byId("processStepUserValueHelpDialog").open();
        },

        onStepProcessorSuggest(oEvent) {
            this._filterSuggestionItems(oEvent, ["displayName", "email", "userPrincipalName"], [
                new Filter("isActive", FilterOperator.EQ, true)
            ]);
        },

        onStepProcessorSuggestionSelected(oEvent) {
            const oContext = this._getSuggestionContext(oEvent);

            if (oContext) {
                this._setStepProcessor(oContext);
            }
        },

        onStepProcessorLiveChange() {
            this.getView().getModel("stepEdit").setProperty("/processorUser_ID", "");
        },

        onStepProcessorValueHelpSearch(oEvent) {
            const sQuery = (oEvent.getParameter("value") || "").trim();
            const oBinding = oEvent.getSource().getBinding("items");
            const aFilters = [new Filter("isActive", FilterOperator.EQ, true)];

            if (sQuery) {
                aFilters.push(new Filter({
                    filters: ["displayName", "email", "userPrincipalName"].map((sProperty) => new Filter({
                        path: sProperty,
                        operator: FilterOperator.Contains,
                        value1: sQuery,
                        caseSensitive: false
                    })),
                    and: false
                }));
            }
            oBinding.filter(aFilters);
        },

        onStepProcessorValueHelpConfirm(oEvent) {
            const oContext = oEvent.getParameter("selectedItem")?.getBindingContext();

            if (oContext) {
                this._setStepProcessor(oContext);
            }
            this.onStepProcessorValueHelpClose(oEvent);
        },

        onStepProcessorValueHelpClose(oEvent) {
            oEvent.getSource().getBinding("items")?.filter([
                new Filter("isActive", FilterOperator.EQ, true)
            ]);
        },

        onClearStepProcessor() {
            const oModel = this.getView().getModel("stepEdit");
            oModel.setProperty("/processorUser_ID", "");
            oModel.setProperty("/processorUserName", "");
        },

        _setStepProcessor(oContext) {
            const oModel = this.getView().getModel("stepEdit");
            oModel.setProperty("/processorUser_ID", oContext.getProperty("ID"));
            oModel.setProperty("/processorUserName",
                oContext.getProperty("displayName") || oContext.getProperty("email") || "");
        },

        onClearStepProcessorTeam() {
            const oModel = this.getView().getModel("stepEdit");
            oModel.setProperty("/processorTeam_ID", "");
            oModel.setProperty("/processorTeamName", "");
        },
         onStepVendorNotificationSelect(oEvent) {
            if (!oEvent.getParameter("selected")) {
                return;
            }

            const oModel = this.getView().getModel("stepEdit");

            oModel.setProperty("/processorTeam_ID", "");
            oModel.setProperty("/processorTeamName", "");
            oModel.setProperty("/processorUser_ID", "");
            oModel.setProperty("/processorUserName", "");
        },
        onAddSubType() {
            const oEntry = this._emptySubType();

            oEntry.dialogTitle = this.getText("addProcessSubTypeButton");
            this.getView().getModel("subTypeEdit").setData(oEntry);
            this.byId("processSubTypeDialog").open();
        },

        onEditSubType(oEvent) {
            const oEntry = oEvent.getSource().getBindingContext().getObject();

            this.getView().getModel("subTypeEdit").setData({
                ...oEntry,
                isEdit: true,
                dialogTitle: this.getText("editProcessSubTypeButton")
            });
            this.byId("processSubTypeDialog").open();
        },

        onCloseSubTypeDialog() {
            this.byId("processSubTypeDialog").close();
        },

        async onSaveSubType() {
            const oEntry = this.getView().getModel("subTypeEdit").getData();

            if (!oEntry.code || !oEntry.name || !oEntry.processType_code) {
                MessageBox.warning(this.getText("processSubTypeRequiredMessage"));
                return;
            }

            const oPayload = {
                code: oEntry.code,
                name: oEntry.name,
                descr: oEntry.descr,
                processType_code: oEntry.processType_code,
                workingCalendar_ID: oEntry.workingCalendar_ID || null,
                loaApprovalApplicable: Boolean(oEntry.loaApprovalApplicable),
                processOwner: oEntry.processOwner,
                activityDescription: oEntry.activityDescription,
                sapTCode: oEntry.sapTCode,
                isActive: Boolean(oEntry.isActive)
            };

            await this._saveConfigEntity({
                isEdit: oEntry.isEdit,
                createPath: "/ProcessSubTypes",
                updatePath: this._codeListPath("ProcessSubTypes", oEntry.code),
                payload: oPayload,
                successCreateKey: "processSubTypeCreatedMessage",
                successUpdateKey: "processSubTypeUpdatedMessage",
                errorKey: "processSubTypeSaveErrorMessage",
                tableId: "processSubTypesTable",
                close: () => this.onCloseSubTypeDialog()
            });
        },

        async onDeleteSelectedSubTypes() {
            await this._deleteSelectedByKey({
                tableId: "processSubTypesTable",
                path: (sCode) => this._codeListPath("ProcessSubTypes", sCode),
                keyProperty: "code",
                confirmKey: "deleteSelectedProcessSubTypesConfirmMessage",
                successKey: "selectedProcessSubTypesDeletedMessage",
                errorKey: "processSubTypeDeleteErrorMessage"
            });
        },

        _emptyCodeList() {
            return {
                entitySet: "",
                dialogTitle: "",
                isEdit: false,
                code: "",
                name: "",
                descr: "",
                isActive: true
            };
        },

        _emptyProcessStep() {
            return {
                dialogTitle: "",
                isEdit: false,
                subProcessType_code: "",
                stepNo: "",
                stepName: "",
                stepType: "PROCESSING",
                reportingCategory: "",
                marksI2pReceipt: false,
                activityDescription: "",
                processorTeam_ID: "",
                processorTeamName: "",
                processorUser_ID: "",
                processorUserName: "",
                requestOrigin: "INTERNAL_USER",
                slaDays: "",
                isActiveDemandTask: false,
                isVendorNotification: false
            };
        },

        _emptySubType() {
            return {
                dialogTitle: "",
                isEdit: false,
                code: "",
                name: "",
                descr: "",
                processType_code: "",
                workingCalendar_ID: "",
                loaApprovalApplicable: false,
                isActive: true,
                processOwner: "",
                activityDescription: "",
                sapTCode: ""
            };
        },

        _emptyWorkingCalendar() {
            return {
                dialogTitle: "",
                isEdit: false,
                ID: "",
                code: "",
                name: "",
                timeZone: "Asia/Colombo",
                isDefault: false,
                isActive: true,
                days: this._defaultCalendarDays()
            };
        },

        _defaultCalendarDays() {
            return [
                "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"
            ].map((sDayName, iIndex) => ({
                ID: "",
                dayOfWeek: iIndex + 1,
                dayName: sDayName,
                isWorkingDay: iIndex < 5,
                startTime: "09:00:00",
                endTime: "18:00:00"
            }));
        },

        _emptyHoliday() {
            return {
                dialogTitle: "",
                isEdit: false,
                ID: "",
                calendar_ID: "",
                holidayDate: "",
                name: "",
                isWorkingDay: false,
                startTime: "09:00:00",
                endTime: "18:00:00",
                isActive: true,
                notes: ""
            };
        },

        _normalizeTime(vTime) {
            if (vTime && typeof vTime === "object" && Number.isFinite(vTime.ms)) {
                const iTotalSeconds = Math.floor(vTime.ms / 1000);
                return `${String(Math.floor(iTotalSeconds / 3600)).padStart(2, "0")}:${String(Math.floor((iTotalSeconds % 3600) / 60)).padStart(2, "0")}:${String(iTotalSeconds % 60).padStart(2, "0")}`;
            }
            const sTime = String(vTime || "");
            const oDurationMatch = /^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/i.exec(sTime);
            if (oDurationMatch) {
                return `${String(oDurationMatch[1] || 0).padStart(2, "0")}:${String(oDurationMatch[2] || 0).padStart(2, "0")}:${String(oDurationMatch[3] || 0).padStart(2, "0")}`;
            }
            return sTime.slice(0, 8);
        },

        _toODataTime(vTime) {
            const [iHours, iMinutes, iSeconds = 0] = String(vTime || "00:00:00").split(":").map(Number);
            return {
                __edmType: "Edm.Time",
                ms: (((iHours * 60) + iMinutes) * 60 + iSeconds) * 1000
            };
        },

        _emptyVendor() {
            return {
                dialogTitle: "",
                isEdit: false,
                ID: "",
                vendorCode: "",
                vendorName: "",
                vendorEmail: "",
                AccountGroup: ""
            };
        },
        
        _emptyCustomer() {
            return {
                ID: "",
                customerCode: "",
                customerName: "",
                customerEmail: "",
                isEdit: false,
                dialogTitle: ""
            };
        },
        _emptyCcCustodian() {
            return {
                ID: "",
                custodianName: "",
                email: "",
                isActive: true,
                isEdit: false,
                dialogTitle: ""
            };
        },
        _emptyCostCentre() {
            return {
                dialogTitle: "",
                isEdit: false,
                businessEntity_code: "",
                code: "",
                name: "",
                isActive: true
            };
        },

        _emptyLoaApproval() {
            return {
                dialogTitle: "",
                isEdit: false,
                ID: "",
                ruleCode: "",
                description: "",
                subProcessType_code: "",
                minimumAmount: "",
                maximumAmount: "",
                minimumInclusive: true,
                maximumInclusive: true,
                approvalMode: "SINGLE",
                approverRoleCodes: "",
                requireAllApprovers: false,
                directUserAssignment: false,
                approverUserIds: "",
                directUsers: [],
                conditionCode: "",
                conditionDescription: "",
                requestingDivision_code: "",
                priority: 0,
                isActive: true,
                remarks: ""
            };
        },

        // _codeListPath(sEntitySet, sCode) {
        //     return `/${sEntitySet}('${String(sCode).replace(/'/g, "''")}')`;
        // },
        _codeListPath(sEntitySet, sCode) {
            const sKey = encodeURIComponent(String(sCode).replace(/'/g, "''"));
            return `/${sEntitySet}('${sKey}')`;
        },

        _optionalNumber(vValue) {
            return vValue === "" || vValue === null || vValue === undefined ? null : Number(vValue);
        },

        formatRequestOrigin(sOrigin) {
            const mTextKeys = {
                INTERNAL_USER: "internalUserType",
                VENDOR: "vendorUserType",
                EXTERNAL_API: "technicalApiUserType"
            };
            return mTextKeys[sOrigin] ? this.getText(mTextKeys[sOrigin]) : "";
        },

        _refreshTable(sTableId) {
            this.byId(sTableId).getBinding("items")?.refresh();
        },

        _filterTable(oEvent, sTableId, aProperties) {
            const sQuery = oEvent.getParameter("query") || oEvent.getParameter("newValue") || "";
            const oBinding = this.byId(sTableId).getBinding("items");

            if (!sQuery) {
                oBinding.filter([]);
                return;
            }

            oBinding.filter([
                new Filter({
                    filters: aProperties.map((sProperty) => new Filter({
                        path: sProperty,
                        operator: FilterOperator.Contains,
                        value1: sQuery,
                        caseSensitive: false
                    })),
                    and: false
                })
            ]);
        },

        _readList(sPath, oParameters) {
            return new Promise((resolve, reject) => {
                this.getModel().read(sPath, {
                    ...(oParameters || {}),
                    success: (oData) => resolve(oData.results || []),
                    error: reject
                });
            });
        },

        async _saveConfigEntity(oOptions) {
            this.showBusy();

            try {
                if (oOptions.isEdit) {
                    await this.updateEntry(oOptions.updatePath, oOptions.payload);
                    MessageToast.show(this.getText(oOptions.successUpdateKey));
                } else {
                    await this.createEntry(oOptions.createPath, oOptions.payload);
                    MessageToast.show(this.getText(oOptions.successCreateKey));
                }

                if (oOptions.afterSave) {
                    await oOptions.afterSave();
                }

                this._refreshTable(oOptions.tableId);
                oOptions.close();
            } catch (oError) {
                MessageBox.error(this._getErrorMessage(oError, oOptions.errorKey));
            } finally {
                this.hideBusy();
            }
        },

        async _deleteSelectedByKey(oOptions) {
            const oTable = this.byId(oOptions.tableId);
            const aContexts = oTable.getSelectedContexts();
            const aKeys = aContexts.map((oContext) => oContext.getProperty(oOptions.keyProperty));

            if (!aKeys.length) {
                MessageToast.show(this.getText("selectItemsToDeleteMessage"));
                return;
            }

            const bConfirmed = await this._confirmDelete(oOptions.confirmKey, [aKeys.length]);

            if (!bConfirmed) {
                return;
            }

            this.showBusy();

            try {
                await Promise.all(aKeys.map((sKey) => this.removeEntry(oOptions.path(sKey))));
                if (oOptions.afterDelete) {
                    await oOptions.afterDelete(aContexts);
                }
                MessageToast.show(this.getText(oOptions.successKey, [aKeys.length]));
                oTable.removeSelections(true);
                this._refreshTable(oOptions.tableId);
            } catch (oError) {
                MessageBox.error(this._getErrorMessage(oError, oOptions.errorKey));
            } finally {
                this.hideBusy();
            }
        },

        _confirmDelete(sMessageKey, aArguments) {
            return new Promise((resolve) => {
                MessageBox.confirm(this.getText(sMessageKey, aArguments), {
                    actions: [MessageBox.Action.DELETE, MessageBox.Action.CANCEL],
                    emphasizedAction: MessageBox.Action.DELETE,
                    onClose: (sAction) => resolve(sAction === MessageBox.Action.DELETE)
                });
            });
        },

        _getErrorMessage(oError, sFallbackKey) {
            return this.getErrorMessage(oError, this.getText(sFallbackKey));
        }
    });
});
