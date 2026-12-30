sap.ui.define([
    "flowmate/controller/BaseController", "sap/ui/model/json/JSONModel", "sap/m/MessageBox", "sap/m/MessageToast",
    "sap/m/Column", "sap/m/ColumnListItem", "sap/m/Text", "sap/m/Link", "sap/m/Button", "sap/m/Dialog", "sap/m/Table",
    "sap/m/ScrollContainer", "sap/ui/model/Filter", "sap/ui/model/FilterOperator", "sap/m/ObjectStatus", "sap/m/ObjectNumber", "flowmate/model/reportPresentation", "sap/m/VBox"
], (BaseController, JSONModel, MessageBox, MessageToast, Column, ColumnListItem, Text, Link, Button, Dialog, Table, ScrollContainer, Filter, FilterOperator, ObjectStatus, ObjectNumber, reportPresentation, VBox) => {
    "use strict";
    const defaults = () => ({ fromDate: new Date(new Date().getFullYear(), new Date().getMonth(), 1), toDate: new Date(),
        processTypeCode: "", subProcessTypeCode: "", taskFlow: "", currencyCode: "", entityCode: "", statusCode: "", taskStatus: "", agingBucket: "", userId: "", actor: "", action: "", actionGroup: "", missingActor: false, search: "" });

    return BaseController.extend("flowmate.controller.FddReports", {
        onInit() {
            this.getView().setModel(new JSONModel({ key: "master", title: "I2P Reports", note: "", filters: defaults(),
                rows: [], columns: [], selectedColumns: [], page: 1, pageSize: "25", total: 0, hasChart: false, busy: false, taskFlows: [] }), "report");
            this.getView().getModel("report").setSizeLimit(5000);
            this._columnSelections = {};
            this.getRouter().getRoute("RouteFddReports").attachPatternMatched(this.onRouteMatched, this);
        },
        async onRouteMatched(event) {
            if (!await this.requireAdministrator()) return;
            this.setOneColumnLayout();
            const args = event.getParameter("arguments");
            const model = this.getView().getModel("report");
            model.setProperty("/key", args.reportKey);
            model.setProperty("/activityReport", ["useractivity", "auditactivity", "activityevents"].includes(args.reportKey));
            model.setProperty("/activitySummaryReport", ["useractivity", "auditactivity"].includes(args.reportKey));
            model.setProperty("/taskReport", ["workflow", "users", "treasury", "wht", "breached"].includes(args.reportKey));
            model.setProperty("/page", 1);
            model.setProperty("/filters", defaults());
            model.setProperty("/userLabel", "");
            model.setProperty("/columns", []);
            model.setProperty("/selectedColumns", this._columnSelections[args.reportKey] || []);
            if (args["?query"]?.filter) {
                try {
                    const filter = JSON.parse(args["?query"].filter);
                    for (const field of ["processTypeCode", "subProcessTypeCode", "taskFlow", "currencyCode", "entityCode", "statusCode", "categoryCode", "userId", "search", "slaResult", "statusGroup", "taskStatus", "actor", "action", "actionGroup"]) {
                        if (typeof filter[field] === "string") model.setProperty(`/filters/${field}`, filter[field]);
                    }
                    model.setProperty("/filters/missingActor", filter.missingActor === true);
                    model.setProperty("/userLabel", filter.actor || filter.userId || "");
                    for (const field of ["fromDate", "toDate"]) {
                        if (/^\d{4}-\d{2}-\d{2}$/.test(filter[field] || "")) model.setProperty(`/filters/${field}`, new Date(`${filter[field]}T12:00:00`));
                    }
                } catch (error) { MessageToast.show("The saved report filter could not be read."); }
            }
            this._filterSubFlows();
            model.setProperty("/contextNote", model.getProperty("/filters/actor") || model.getProperty("/filters/actionGroup")
                ? "Showing the events behind your selected user or count. Clear filters with This month to see all activity."
                : model.getProperty("/filters/categoryCode") || model.getProperty("/filters/userId")
                    ? "A user or activity filter is active. This month clears it." : "");
            await this._load();
        },
        onCatalogue() { this.navTo("RouteReports"); },
        formatActivityTimestamp: reportPresentation.utcTimestamp,
        onApply() { this.getView().getModel("report").setProperty("/page", 1); return this._load(); },
        onReset() {
            const model = this.getView().getModel("report");
            model.setProperty("/filters", defaults()); model.setProperty("/contextNote", ""); model.setProperty("/userLabel", "");
            this.onMainFlowChange(); return this.onApply();
        },
        onMainFlowChange() {
            const model = this.getView().getModel("report");
            model.setProperty("/filters/subProcessTypeCode", "");
            this._filterSubFlows();
        },
        _filterSubFlows() {
            const model = this.getView().getModel("report");
            const code = model.getProperty("/filters/processTypeCode");
            const filters = [new Filter("isActive", FilterOperator.EQ, true)];
            if (code) filters.push(new Filter("processType_code", FilterOperator.EQ, code));
            this.byId("reportSubFlow").getBinding("items")?.filter(filters, "Application");
        },
        onChooseUser() {
            const dialog = this.byId("reportUserHelp");
            dialog.getBinding("items").filter([], "Application");
            dialog.open();
        },
        onSearchUser(event) {
            const s = (event.getParameter("value") || "").trim();
            event.getSource().getBinding("items").filter(s ? [new Filter({ filters:
                ["displayName", "email"].map(key => new Filter(key, FilterOperator.Contains, s)), and: false })] : [], "Application");
        },
        onChooseUserConfirm(event) {
            const user = event.getParameter("selectedItem")?.getBindingContext()?.getObject();
            if (!user) return;
            const model = this.getView().getModel("report");
            model.setProperty("/filters/userId", user.ID);
            model.setProperty("/filters/actor", "");
            model.setProperty("/filters/missingActor", false);
            model.setProperty("/userLabel", user.displayName || user.email);
            return this.onApply();
        },
        onClearUser() {
            const model = this.getView().getModel("report");
            model.setProperty("/userLabel", ""); model.setProperty("/filters/userId", "");
            model.setProperty("/filters/actor", ""); model.setProperty("/filters/missingActor", false);
            return this.onApply();
        },
        onPrevious() { const m = this.getView().getModel("report"); m.setProperty("/page", Math.max(1, m.getProperty("/page") - 1)); return this._load(); },
        onNext() { const m = this.getView().getModel("report"); m.setProperty("/page", m.getProperty("/page") + 1); return this._load(); },
        onPageSize() { return this.onApply(); },
        _filter() {
            const input = this.getView().getModel("report").getProperty("/filters");
            if (!(input.fromDate instanceof Date) || !(input.toDate instanceof Date) || !Number.isFinite(input.fromDate.getTime())
                || !Number.isFinite(input.toDate.getTime()) || input.fromDate > input.toDate) throw new Error("Select a valid reporting date range.");
            const date = value => new Date(value.getTime() - value.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
            return Object.fromEntries(Object.entries({ ...input, fromDate: date(input.fromDate), toDate: date(input.toDate) }).map(([key, value]) => [key, value || null]));
        },
        async _load() {
            const model = this.getView().getModel("report");
            const generation = this._generation = (this._generation || 0) + 1;
            model.setProperty("/busy", true);
            try {
                const filter = this._filter();
                const key = model.getProperty("/key");
                const response = await this.callAction("getI2pReport", { reportKey: key, filter, page: model.getProperty("/page"), pageSize: Number(model.getProperty("/pageSize")) });
                if (this._generation !== generation) return;
                const result = response.value || response;
                result.rows.forEach(row => {
                    row.groupLabel ||= row.processorName ? [row.processorName, row.subFlowName, row.taskFlow, row.taskStatus].filter(Boolean).join(" / ") : row.requestReference;
                    row.chartVolume = Number(row.volume ?? row.receivedVolume ?? 0);
                });
                model.setProperty("/hasChart", ["category", "volume", "users"].includes(key));
                for (const property of ["title", "note", "total", "rows", "columns", "page", "summary", "actionOptions"]) model.setProperty(`/${property}`, result[property]);
                model.setProperty("/hasPrevious", result.page > 1);
                model.setProperty("/hasNext", result.page * result.pageSize < result.total);
                this.byId("fddReportChart").setVizProperties(reportPresentation.chartProperties({ rows: result.rows }));
                if (!model.getProperty("/selectedColumns").length) {
                    const preferred = {
                        master: ["requestReference", "invoiceNumber", "mainFlowName", "subFlowName", "entityCode", "vendorName", "invoiceGross", "currencyCode", "statusCode", "pendingWith", "slaResult"],
                        useractivity: ["actorName", "requestCount", "eventCount", "approvedCount", "rejectedCount", "sentBackCount", "assignmentCount", "lastAt"],
                        invoice: ["requestReference", "invoiceNumber", "vendorName", "invoiceDate", "invoiceGross", "currencyCode", "statusCode", "pendingTask", "pendingWith", "pendingDays"],
                        aging: ["requestReference", "invoiceNumber", "vendorName", "dueDate", "invoiceGross", "currencyCode", "agingDays", "agingBucket", "pendingWith", "pendingDays"],
                        workflow: ["requestReference", "taskReference", "taskFlow", "processorName", "teamName", "taskStatus", "slaDays", "slaDueAt", "slaResult", "processingDays"]
                    };
                    model.setProperty("/selectedColumns", preferred[key] || result.columns.map(column => column.key));
                }
                this._rebuildTable(this.byId("fddReportTable"), result.columns, "report", true);
                if (model.getProperty("/activityReport")) return true;
                const flows = await this.callAction("getI2pTaskFlows", { filter });
                if (this._generation === generation) model.setProperty("/taskFlows", flows.value || flows || []);
                return true;
            } catch (error) {
                if (this._generation === generation) MessageBox.error(this.getErrorMessage(error, "The report could not be loaded."));
                return false;
            } finally { if (this._generation === generation) model.setProperty("/busy", false); }
        },
        _display(value, type) {
            if (value === null || value === undefined || value === "") return "—";
            if (type === "number") return Number(value).toLocaleString(undefined, { maximumFractionDigits: 2 });
            if (type === "date" || type === "datetime") {
                const date = new Date(type === "date" ? `${String(value).slice(0, 10)}T12:00:00` : value);
                if (!Number.isFinite(date.getTime())) return String(value);
                return type === "date" ? date.toLocaleDateString() : reportPresentation.utcTimestamp(value);
            }
            const labels = { WITHIN_SLA: "Within SLA", SLA_EXCEEDED: "SLA Exceeded", NOT_AVAILABLE: "Not captured", NOT_APPLICABLE: "Not applicable",
                IN_PROGRESS: "In Progress", PENDING_APPROVAL: "Pending Approval", SENT_BACK: "Sent Back", OPEN: "Open", APPROVED: "Approved",
                COMPLETED: "Completed", REJECTED: "Rejected", DRAFT: "Draft", CANCELLED: "Cancelled", SUSPENDED: "Suspended" };
            if (Object.hasOwn(labels, value)) return labels[value];
            return String(value);
        },
        _rebuildTable(table, columns, name, actionable) {
            table.unbindItems();
            table.destroyColumns();
            const selected = actionable ? this.getView().getModel("report").getProperty("/selectedColumns") : columns.map(c => c.key);
            const visible = columns.filter(c => selected.includes(c.key));
            const activitySummary = actionable && this.getView().getModel("report").getProperty("/activitySummaryReport");
            const columnWidth = column => activitySummary ? column.type === "number" ? 7.5 : column.key === "actorName" ? 17 : 14 : 13;
            visible.forEach(column => table.addColumn(new Column({ width: activitySummary ? columnWidth(column) + "rem" : column.type === "number" ? "9rem" : "13rem", hAlign: column.type === "number" ? "End" : "Begin", header: new Text({ text: column.label, wrapping: true }) })));
            if (actionable) table.addColumn(new Column({ width: "13rem", styleClass: "flowmateReportActionColumn", header: new Text({ text: "Actions" }) }));
            table.setWidth(`${Math.max(60, visible.reduce((sum, c) => sum + columnWidth(c), 0) + (actionable ? 13 : 0))}rem`);
            table.bindItems({ path: `${name}>/rows`, factory: (id, context) => {
                const row = context.getObject();
                const cells = visible.map(column => this._reportCell(column, row));
                if (actionable) {
                    const reminder = this.getView().getModel("report").getProperty("/key") === "breached";
                    const eventExplorer = this.getView().getModel("report").getProperty("/key") === "activityevents";
                    cells.push(new Button({ text: reminder ? "Send reminder" : eventExplorer ? "Request audit trail" : row.requestId ? "View activity" : "View requests",
                        icon: reminder ? "sap-icon://email" : row.requestId ? "sap-icon://history" : "sap-icon://list",
                        tooltip: reminder ? "Send an email reminder to this task's assigned processor" : eventExplorer ? "See the complete recorded audit trail for this request" : row.requestId ? "See workflow steps, owners and audit history" : "Open the requests behind this chart or table row",
                        enabled: !reminder || Boolean(row.canNotifyProcessor), press: () => this._onRowAction(row)
                    }).addStyleClass(`flowmateReportAction ${reminder ? "flowmateReportActionReminder" : "flowmateReportActionExplore"}`));
                }
                const state = this.getView().getModel("report").getProperty("/activityReport") && row.action
                    ? this._activityAction(row.action).state : reportPresentation.status(row.slaResult || row.taskStatus || row.statusCode).state;
                return new ColumnListItem({ cells, highlight: state,
                    highlightText: this.getView().getModel("report").getProperty("/activityReport") && row.action
                        ? this._activityAction(row.action).text : reportPresentation.status(row.slaResult || row.taskStatus || row.statusCode).text });
            } });
        },
        _reportCell(column, row) {
            const value = row[column.key];
            const model = this.getView().getModel("report");
            if (model.getProperty("/activitySummaryReport") && ["actorName", "action", "eventCount", "requestCount",
                "approvedCount", "rejectedCount", "sentBackCount", "assignmentCount"].includes(column.key)) {
                const groups = { approvedCount: "APPROVAL", rejectedCount: "REJECTION", sentBackCount: "SENT_BACK", assignmentCount: "ASSIGNMENT" };
                const label = column.key === "action" ? this._activityAction(row.action).text : this._display(value, column.type);
                const link = new Link({ text: label, tooltip: "View the recorded events behind " + label,
                    enabled: column.type !== "number" || Number(value) > 0, wrapping: true,
                    press: () => this._openActivityEvents(row, groups[column.key])
                }).addStyleClass("flowmateActivityMetric " + (groups[column.key] ? "flowmateActivity" + groups[column.key] : ""));
                return column.key === "actorName" ? new VBox({ items: [link, new Text({ text: row.actorEmail || row.actor || "Not recorded", wrapping: true }).addStyleClass("flowmateActivityIdentity")] }) : link;
            }
            if (model.getProperty("/activityReport") && column.key === "action") {
                const action = this._activityAction(value);
                return new ObjectStatus({ text: action.text, state: action.state, inverted: true });
            }
            if (column.key === "requestReference" && row.requestId) {
                return new Link({ text: row.requestReference, tooltip: `Open request ${row.requestReference}`,
                    press: () => this.navTo("RouteRequestDetail", { requestId: row.requestId }) }).addStyleClass("flowmateReportReference");
            }
            if (["slaResult", "statusCode", "taskStatus", "oldStatus", "newStatus"].includes(column.key)) {
                if (!value) return new Text({ text: "—" });
                const status = reportPresentation.status(value);
                return new ObjectStatus({ text: status.text, state: status.state, icon: status.icon, inverted: true,
                    tooltip: column.key !== "slaResult" ? status.text : value === "NOT_AVAILABLE"
                        ? "The recorded deadline or closing time is missing; an SLA result cannot be determined."
                        : `${status.text}: compares the closing time, or the current time for open work, with the recorded deadline.`
                }).addStyleClass("flowmateReportStatus");
            }
            if (column.type === "number") {
                const currency = ["invoiceGross", "vatAmount", "amount"].includes(column.key);
                const days = ["pendingDays", "processingDays", "agingDays", "slaDays"].includes(column.key);
                return new ObjectNumber({ number: this._display(value, "number"), emphasized: false,
                    unit: value == null ? "" : currency ? row.currencyCode || "" : days ? "days" : "",
                    state: column.key === "agingDays" && value > 90 ? "Error" : column.key === "agingDays" && value > 30 ? "Warning" : "None"
                }).addStyleClass("flowmateReportNumber");
            }
            return new Text({ text: this._display(value, column.type), tooltip: this._display(value, column.type), wrapping: true, maxLines: 3 });
        },
        onColumnsChange() {
            const model = this.getView().getModel("report");
            if (!model.getProperty("/selectedColumns").length) model.setProperty("/selectedColumns", [model.getProperty("/columns/0/key")]);
            this._columnSelections[model.getProperty("/key")] = model.getProperty("/selectedColumns").slice();
            this._rebuildTable(this.byId("fddReportTable"), model.getProperty("/columns"), "report", true);
        },
        onChartSelect(event) {
            const label = event.getParameter("data")?.[0]?.data?.Category;
            const row = this.getView().getModel("report").getProperty("/rows").find(item => item.groupLabel === label);
            if (row) this._onRowAction(row);
        },
        async _onRowAction(row) {
            const model = this.getView().getModel("report");
            if (model.getProperty("/activitySummaryReport")) return this._openActivityEvents(row);
            if (model.getProperty("/key") === "breached") {
                try { await this.callAction("notifyI2pReportProcessor", { taskId: row.ID }); MessageToast.show("Processor reminder sent."); }
                catch (error) { MessageBox.error(this.getErrorMessage(error, "The processor could not be notified.")); }
                return;
            }
            if (row.requestId) return this._openActivities(row.requestId);
            const filter = { ...this._filter(), processTypeCode: row.mainFlowCode || model.getProperty("/filters/processTypeCode"),
                subProcessTypeCode: row.subFlowCode || model.getProperty("/filters/subProcessTypeCode"), taskFlow: row.taskFlow || model.getProperty("/filters/taskFlow"),
                categoryCode: row.categoryCode || null, userId: row.processorUserId || model.getProperty("/filters/userId") || null,
                taskStatus: row.taskStatus || model.getProperty("/filters/taskStatus") || null,
                statusCode: row.statusCode || model.getProperty("/filters/statusCode"), currencyCode: row.currencyCode || model.getProperty("/filters/currencyCode") };
            if (row.taskFlow === "No active task") filter.taskFlow = null;
            if (row.categoryCode === "YET_TO_SUBMIT") { filter.statusCode = "DRAFT"; filter.categoryCode = null; }
            this.navTo("RouteFddReports", { reportKey: row.processorUserId ? "workflow" : "transactions", "?query": { filter: JSON.stringify(filter) } });
        },
        _activityAction(value) {
            const code = String(value || "");
            const state = ["APPROVED", "LOA_APPROVED", "LOA_APPROVAL_PARTIALLY_APPROVED"].includes(code) ? "Success"
                : ["REJECTED", "LOA_REJECTED", "TERMINATED"].includes(code) ? "Error"
                : code === "SENT_BACK" ? "Warning" : "Information";
            return { text: code ? code.toLowerCase().replace(/_/g, " ").replace(/\b\w/g, c => c.toUpperCase()) : "Not recorded", state };
        },
        _openActivityEvents(row = {}, group) {
            const filter = this._filter();
            if (this.getView().getModel("report").getProperty("/key") === "useractivity" && Object.hasOwn(row, "actor")) {
                filter.actor = row.actor || null; filter.missingActor = row.actor == null;
            }
            if (row.action) filter.action = row.action;
            if (group) { filter.actionGroup = group; filter.action = null; }
            this.navTo("RouteFddReports", { reportKey: "activityevents", "?query": { filter: JSON.stringify(filter) } });
        },
        onActivityEvents() { this._openActivityEvents(); },
        onActivityUsers() { this._navigateActivitySummary("useractivity"); },
        onActivityAudit() { this._navigateActivitySummary("auditactivity"); },
        _navigateActivitySummary(reportKey) {
            this.navTo("RouteFddReports", { reportKey, "?query": { filter: JSON.stringify(this._filter()) } });
        },
        async _openActivities(requestId) {
            this.showBusy();
            try {
                const response = await this.callAction("getI2pReportActivities", { requestId });
                const result = response.value || response;
                const table = new Table({ sticky: ["ColumnHeaders"], alternateRowColors: true }).addStyleClass("flowmateReportDataTable");
                const dialog = new Dialog({ title: result.title, contentWidth: "90%", contentHeight: "70%", resizable: true, draggable: true,
                    content: [new ScrollContainer({ horizontal: true, vertical: true, width: "100%", height: "100%", content: [table] })],
                    endButton: new Button({ text: "Close activity", icon: "sap-icon://decline", type: "Emphasized", press: () => dialog.close() }), afterClose: () => dialog.destroy() }).addStyleClass("flowmateReportActivityDialog");
                this.getView().addDependent(dialog);
                dialog.setModel(new JSONModel(result), "activity");
                this._rebuildTable(table, result.columns, "activity", false);
                dialog.open();
            } catch (error) { MessageBox.error(this.getErrorMessage(error, "Activity details could not be loaded.")); }
            finally { this.hideBusy(); }
        },
        onExportCsv() { return this._export("csv"); },
        onExportPdf() { return this._export("pdf"); },
        async _export(format) {
            this.showBusy();
            try {
                const model = this.getView().getModel("report");
                let charts = [];
                if (format === "pdf" && model.getProperty("/hasChart")) {
                    if (!await this._load()) return;
                    await new Promise(resolve => window.requestAnimationFrame(() => window.setTimeout(resolve, 300)));
                    const chart = this.byId("fddReportChart");
                    const users = model.getProperty("/key") === "users";
                    if (!users || model.getProperty("/rows").length <= 25) {
                        const snapshot = { chartKey: "i2pReportChart", title: model.getProperty("/title"), svg: chart.exportToSVGString({ width: 1200, height: 650 }) };
                        // Keep a small visible chart unchanged. Large user charts are drawn on the server.
                        if (!users || new Blob([JSON.stringify(snapshot)]).size <= 48 * 1024) charts = [snapshot];
                    }
                }
                const response = await this.callAction("exportI2pReport", { reportKey: model.getProperty("/key"), filter: this._filter(), format, columns: model.getProperty("/selectedColumns"), charts });
                const result = response.value || response;
                const bytes = Uint8Array.from(atob(result.content), char => char.charCodeAt(0));
                const url = URL.createObjectURL(new Blob([bytes], { type: result.mimeType }));
                const link = document.createElement("a"); link.href = url; link.download = result.fileName; link.click();
                window.setTimeout(() => URL.revokeObjectURL(url), 1000);
            } catch (error) { MessageBox.error(this.getErrorMessage(error, "The report could not be exported.")); }
            finally { this.hideBusy(); }
        },
        onExit() {
            this._generation = (this._generation || 0) + 1;
            this.getRouter().getRoute("RouteFddReports").detachPatternMatched(this.onRouteMatched, this);
        }
    });
});
