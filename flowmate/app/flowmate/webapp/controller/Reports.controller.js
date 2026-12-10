sap.ui.define([
    "flowmate/controller/BaseController",
    "sap/ui/model/json/JSONModel",
    "sap/m/MessageBox", "flowmate/model/reportPresentation", "sap/ui/model/Filter"
], (BaseController, JSONModel, MessageBox, reportPresentation, Filter) => {
    "use strict";

    return BaseController.extend("flowmate.controller.Reports", {
        onInit() {
            const oTo = new Date();
            const oFrom = new Date(oTo.getFullYear(), oTo.getMonth(), 1);
            this.getView().setModel(new JSONModel({
                catalogueVisible: true,
                selectedDashboard: "operational",
                selectedDashboardTitle: this.getText("operationalDashboardTitle"),
                dashboards: [
                    { key: "fdd:category", title: "Category-wise View", description: "Current workflow stages and request volumes", icon: "sap-icon://business-objects-mobile" },
                    { key: "fdd:volume", title: "Volume and Status", description: "Main, sub and task flow status volumes", icon: "sap-icon://vertical-bar-chart" },
                    { key: "fdd:transactions", title: "Transaction List and Activity Details", description: "Filter requests and inspect their workflow audit trail", icon: "sap-icon://list" },
                    { key: "fdd:master", title: "I2P Master Report", description: "Invoice, vendor, workflow, SLA and aging details", icon: "sap-icon://table-view" },
                    { key: "fdd:invoice", title: "Invoice Status Report", description: "Invoice processing and current pending ownership", icon: "sap-icon://receipt" },
                    { key: "fdd:aging", title: "AP Aging Report", description: "Invoice aging from 1–30 to more than 365 days", icon: "sap-icon://history" },
                    { key: "fdd:workflow", title: "Workflow and SLA Report", description: "Step-wise activity, ownership and SLA details", icon: "sap-icon://workflow-tasks" },
                    { key: "fdd:users", title: "User-wise Volume and Status", description: "Distinct requests and tasks handled by each user", icon: "sap-icon://employee" },
                    { key: "fdd:treasury", title: "Treasury Confirmation Report", description: "Treasury requests, account and beneficiary information", icon: "sap-icon://money-bills" },
                    { key: "fdd:wht", title: "WHT Clearance Status Report", description: "Clearance requests, vendors and payment details", icon: "sap-icon://accounting-document-verification" },
                    { key: "fdd:breached", title: "SLA Breached Tasks", description: "Active breached tasks and processor reminders", icon: "sap-icon://lateness" },
                    { key: "overallSla", title: this.getText("overallSlaDashboardTitle"), description: this.getText("overallSlaDashboardDescription"), icon: "sap-icon://business-objects-experience" },
                    { key: "averageProcessing", title: this.getText("averageProcessingDashboardTitle"), description: this.getText("averageProcessingDashboardDescription"), icon: "sap-icon://history" },
                    { key: "operational", title: this.getText("operationalDashboardTitle"), description: this.getText("operationalDashboardDescription"), icon: "sap-icon://business-objects-experience" },
                    { key: "sla", title: this.getText("slaDashboardTitle"), description: this.getText("slaDashboardDescription"), icon: "sap-icon://quality-issue" },
                    { key: "teams", title: this.getText("teamDashboardTitle"), description: this.getText("teamDashboardDescription"), icon: "sap-icon://collaborate" },
                    { key: "trends", title: this.getText("trendDashboardTitle"), description: this.getText("trendDashboardDescription"), icon: "sap-icon://line-chart" },
                    { key: "users", title: this.getText("userActivityDashboardTitle"), description: this.getText("userActivityDashboardDescription"), icon: "sap-icon://employee" },
                    { key: "audit", title: this.getText("auditDashboardTitle"), description: this.getText("auditDashboardDescription"), icon: "sap-icon://history" }
                ],
                filters: {
                    fromDate: oFrom,
                    toDate: oTo,
                    processTypeCode: "",
                    subProcessTypeCode: "",
                    statusCode: "", taskFlow: "", currencyCode: ""
                },
                totalRequests: 0,
                openRequests: 0,
                completedRequests: 0,
                overdueRequests: 0,
                slaCompliancePercent: 100,
                statusBreakdown: [],
                processBreakdown: [],
                monthlyTrend: [],
                teamWorkload: [],
                userActivity: [],
                auditActivity: [],
                overdueTasks: [],
                overallSlaVolume: 0,
                overallSlaValue: 0,
                overallWithinVolume: 0,
                overallWithinValue: 0,
                overallWithinPercent: 0,
                overallExceededVolume: 0,
                overallExceededValue: 0,
                overallExceededPercent: 0,
                mainFlowSlaMetrics: [],
                subFlowSlaMetrics: [],
                completedProcessingVolume: 0,
                overallAverageProcessingDays: 0,
                mainFlowProcessingMetrics: [],
                subFlowProcessingMetrics: [],
                loaded: false
            }), "reports");
            this.getView().getModel("reports").setSizeLimit(5000);
            const catalogue = this.getView().getModel("reports");
            catalogue.setProperty("/catalogueGroup", "all");
            catalogue.setProperty("/dashboards", catalogue.getProperty("/dashboards").map(item => {
                const detailed = item.key.startsWith("fdd:") && !["fdd:category", "fdd:volume"].includes(item.key);
                return { ...item, group: detailed ? "reports" : "dashboards", actionLabel: detailed ? "Open detailed report" : "Explore dashboard", tone: reportPresentation.catalogueTone(item.key) };
            }));
            this.getView().setModel(new JSONModel({
                title: "",
                dashboardKey: "",
                metricKey: "",
                total: 0,
                page: 1,
                pageSize: 25,
                rows: [],
                busy: false,
                hasPrevious: false,
                hasNext: false,
                isSla: false,
                isProcessing: false
            }), "drilldown");
            this.getRouter().getRoute("RouteReports").attachPatternMatched(this.onRouteMatched, this);
        },

        onRouteMatched() {
            this.setOneColumnLayout();
            this._showCatalogue();
        },

        onDashboardTilePress(oEvent) {
            this._openDashboard(oEvent.getSource().data("dashboardKey"));
        },

        onDashboardSelectionChange(oEvent) {
            this._openDashboard(oEvent.getParameter("selectedItem").getKey());
        },

        onShowDashboardCatalogue() {
            this._showCatalogue();
        },
        onCatalogueFilterChange() {
            const group = this.getView().getModel("reports").getProperty("/catalogueGroup");
            this.byId("reportCatalogueTiles").getBinding("items").filter(group === "all" ? [] : [new Filter("group", "EQ", group)]);
        },
        formatReportTimestamp: reportPresentation.utcTimestamp,
        _styleReportCharts() {
            const model = this.getView().getModel("reports");
            for (const [id, path, dimension, type, semantic, sla] of [
                ["statusBreakdownChart", "statusBreakdown", "Status", "donut", true],
                ["operationalProcessChart", "processBreakdown", "Process", "column"],
                ["teamWorkloadChart", "teamWorkload", "Team", "bar"],
                ["monthlyTrendChart", "monthlyTrend", "Month", "line"],
                ["trendProcessChart", "processBreakdown", "Process", "column"],
                ["userActivityChart", "userActivity", "User", "bar"],
                ["auditActivityChart", "auditActivity", "Action", "column"],
                ["overallSlaVolumeChart", "mainFlowSlaMetrics", "Main Flow", "stacked_column", false, true],
                ["overallSlaValueChart", "mainFlowSlaMetrics", "Main Flow", "stacked_column", false, true],
                ["averageProcessingChart", "mainFlowProcessingMetrics", "Main Flow", "column"]
            ]) {
                const properties = reportPresentation.chartProperties({ rows: model.getProperty(`/${path}`) || [], dimension, type, semantic, sla });
                if (id === "overallSlaValueChart") properties.plotArea.dataLabel.visible = false; // Values remain in tooltips and the table.
                this.byId(id)?.setVizProperties(properties);
            }
        },

        _showCatalogue() {
            this.getView().getModel("reports").setProperty("/catalogueVisible", true);
        },

        _openDashboard(sKey) {
            if (sKey?.startsWith("fdd:")) {
                this.navTo("RouteFddReports", { reportKey: sKey.slice(4) });
                return;
            }
            const oModel = this.getView().getModel("reports");
            const oDashboard = oModel.getProperty("/dashboards").find((oItem) => oItem.key === sKey);
            if (!oDashboard) {
                return;
            }
            oModel.setProperty("/selectedDashboard", sKey);
            oModel.setProperty("/selectedDashboardTitle", oDashboard.title);
            oModel.setProperty("/catalogueVisible", false);
            this._loadDashboard();
        },

        isDashboardSelected(sSelected, sExpected) {
            return sSelected === sExpected;
        },

        onApplyFilters() {
            this._loadDashboard();
        },

        onResetFilters() {
            const oTo = new Date();
            const oFrom = new Date(oTo.getFullYear(), oTo.getMonth(), 1);
            this.getView().getModel("reports").setProperty("/filters", {
                fromDate: oFrom,
                toDate: oTo,
                processTypeCode: "",
                subProcessTypeCode: "",
                statusCode: "", taskFlow: "", currencyCode: ""
            });
            this._loadDashboard();
        },
        async onExportPdf() {
            const oModel = this.getView().getModel("reports");
            const oFilters = oModel.getProperty("/filters");
            if (!oFilters.fromDate || !oFilters.toDate || oFilters.fromDate > oFilters.toDate) {
                MessageBox.warning(this.getText("reportsInvalidDateRange"));
                return;
            }

            try {
                // Always refresh first so the exported dashboard reflects the current filter controls.
                if (!await this._loadDashboard()) {
                    return;
                }
                await this._waitForDashboardRendering();
                const oResult = await this.callAction("exportReportDashboardPdf", {
                    dashboardKey: oModel.getProperty("/selectedDashboard"),
                    filter: {
                        fromDate: this._formatDate(oFilters.fromDate),
                        toDate: this._formatDate(oFilters.toDate),
                        processTypeCode: oFilters.processTypeCode || null,
                        subProcessTypeCode: oFilters.subProcessTypeCode || null,
                        statusCode: oFilters.statusCode || null,
                        taskFlow: oFilters.taskFlow || null, currencyCode: oFilters.currencyCode || null
                    },
                    charts: this._collectVisibleChartSnapshots()
                });
                this._downloadPdf(oResult.value || oResult);
            } catch (oError) {
                MessageBox.error(this.getErrorMessage(oError, this.getText("dashboardPdfExportFailed")));
            }
        },

        _collectVisibleChartSnapshots() {
            const mChartMetadata = {
                statusBreakdownChart: ["statusBreakdown", this.getText("requestsByStatusTitle")],
                operationalProcessChart: ["processBreakdown", this.getText("requestsByProcessTitle")],
                teamWorkloadChart: ["teamWorkload", this.getText("teamWorkloadTitle")],
                monthlyTrendChart: ["monthlyTrend", this.getText("requestTrendTitle")],
                trendProcessChart: ["processBreakdown", this.getText("requestsByProcessTitle")],
                userActivityChart: ["userActivity", this.getText("activityByUserTitle")],
                auditActivityChart: ["auditActivity", this.getText("activityByActionTitle")],
                overallSlaVolumeChart: ["overallSlaVolume", this.getText("overallSlaVolumeChartTitle")],
                overallSlaValueChart: ["overallSlaValue", this.getText("overallSlaValueChartTitle")],
                averageProcessingChart: ["averageProcessing", this.getText("averageProcessingChartTitle")]
            };
            return Object.entries(mChartMetadata).flatMap(([sControlId, [sChartKey, sTitle]]) => {
                const oChart = this.byId(sControlId);
                if (!oChart || !oChart.getVisible() || !oChart.getDomRef()) {
                    return [];
                }
                const oSize = oChart.getDomRef().getBoundingClientRect();
                return [{
                    chartKey: sChartKey,
                    title: sTitle,
                    svg: oChart.exportToSVGString({
                        width: Math.max(800, Math.round(oSize.width)),
                        height: Math.max(400, Math.round(oSize.height))
                    })
                }];
            });
        },

        _downloadPdf(oExport) {
            const sBinary = String(oExport.content || "").replace(/^data:application\/pdf;base64,/, "");
            const sDecoded = window.atob(sBinary);
            const aBytes = new Uint8Array(sDecoded.length);
            for (let iIndex = 0; iIndex < sDecoded.length; iIndex += 1) {
                aBytes[iIndex] = sDecoded.charCodeAt(iIndex);
            }
            const sUrl = URL.createObjectURL(new Blob([aBytes], { type: oExport.mimeType || "application/pdf" }));
            const oLink = document.createElement("a");
            oLink.href = sUrl;
            oLink.download = oExport.fileName || "flowmate-dashboard.pdf";
            oLink.click();
            URL.revokeObjectURL(sUrl);
        },

        _waitForDashboardRendering() {
            return new Promise((resolve) => {
                window.requestAnimationFrame(() => window.requestAnimationFrame(() => window.setTimeout(resolve, 300)));
            });
        },

        onOverdueTaskPress(oEvent) {
            const sTaskId = oEvent.getSource().getBindingContext("reports")?.getProperty("ID");
            if (sTaskId) {
                this.navTo("RouteApprovalDetail", { taskId: sTaskId });
            }
        },

        onOpenBreachedTaskReport() {
            const f = this.getView().getModel("reports").getProperty("/filters");
            this.navTo("RouteFddReports", { reportKey: "breached", "?query": { filter: JSON.stringify({ ...f,
                fromDate: this._formatDate(f.fromDate), toDate: this._formatDate(f.toDate) }) } });
        },

        async onReportKpiPress(oEvent) {
            const oSource = oEvent.getSource();
            const oReportsModel = this.getView().getModel("reports");
            const oDrilldownModel = this.getView().getModel("drilldown");
            const sDashboardKey = oReportsModel.getProperty("/selectedDashboard");
            oDrilldownModel.setData({
                ...oDrilldownModel.getData(),
                title: `${oSource.getHeader()} - ${this.getText("requestDetailsLabel")}`,
                dashboardKey: sDashboardKey,
                metricKey: oSource.data("metricKey"),
                page: 1,
                rows: [],
                total: 0,
                isSla: sDashboardKey === "overallSla",
                isProcessing: sDashboardKey === "averageProcessing"
            });
            await this._loadReportDrilldown(true);
        },

        async onDrilldownPrevious() {
            const oModel = this.getView().getModel("drilldown");
            oModel.setProperty("/page", Math.max(1, oModel.getProperty("/page") - 1));
            await this._loadReportDrilldown(false);
        },

        async onDrilldownNext() {
            const oModel = this.getView().getModel("drilldown");
            oModel.setProperty("/page", oModel.getProperty("/page") + 1);
            await this._loadReportDrilldown(false);
        },

        onDrilldownRequestPress(oEvent) {
            const sRequestId = oEvent.getSource().getBindingContext("drilldown")?.getProperty("ID");
            if (!sRequestId) {
                return;
            }
            this.onCloseReportDrilldown();
            this.navTo("RouteRequestDetail", { requestId: sRequestId });
        },

        onCloseReportDrilldown() {
            this.byId("reportDrilldownDialog")?.close();
        },

        async _loadReportDrilldown(bOpenDialog) {
            const oReportsModel = this.getView().getModel("reports");
            const oDrilldownModel = this.getView().getModel("drilldown");
            const oFilters = oReportsModel.getProperty("/filters");
            oDrilldownModel.setProperty("/busy", true);
            try {
                const oResult = await this.callAction("getReportDrilldown", {
                    dashboardKey: oDrilldownModel.getProperty("/dashboardKey"),
                    metricKey: oDrilldownModel.getProperty("/metricKey"),
                    page: oDrilldownModel.getProperty("/page"),
                    pageSize: oDrilldownModel.getProperty("/pageSize"),
                    filter: {
                        fromDate: this._formatDate(oFilters.fromDate),
                        toDate: this._formatDate(oFilters.toDate),
                        processTypeCode: oFilters.processTypeCode || null,
                        subProcessTypeCode: oFilters.subProcessTypeCode || null,
                        statusCode: oFilters.statusCode || null,
                        taskFlow: oFilters.taskFlow || null, currencyCode: oFilters.currencyCode || null
                    }
                });
                const oData = oResult.value || oResult;
                oDrilldownModel.setProperty("/rows", oData.rows || []);
                oDrilldownModel.setProperty("/total", Number(oData.total || 0));
                oDrilldownModel.setProperty("/page", Number(oData.page || 1));
                oDrilldownModel.setProperty("/pageSize", Number(oData.pageSize || 25));
                oDrilldownModel.setProperty("/hasPrevious", Number(oData.page || 1) > 1);
                oDrilldownModel.setProperty("/hasNext", Number(oData.page || 1) * Number(oData.pageSize || 25) < Number(oData.total || 0));
                if (bOpenDialog) {
                    this._pReportDrilldown ||= this.loadFragment({ name: "flowmate.fragment.ReportDrilldown" });
                    const oDialog = await this._pReportDrilldown;
                    oDialog.open();
                }
            } catch (oError) {
                MessageBox.error(this.getErrorMessage(oError, this.getText("reportDrilldownLoadFailed")));
            } finally {
                oDrilldownModel.setProperty("/busy", false);
            }
        },

        async _loadDashboard() {
            const oModel = this.getView().getModel("reports");
            const oFilters = oModel.getProperty("/filters");
            if (!oFilters.fromDate || !oFilters.toDate || oFilters.fromDate > oFilters.toDate) {
                MessageBox.warning(this.getText("reportsInvalidDateRange"));
                return false;
            }

            this.showBusy();
            try {
                const oResult = await this.callAction("getReportDashboard", {
                    filter: {
                        fromDate: this._formatDate(oFilters.fromDate),
                        toDate: this._formatDate(oFilters.toDate),
                        processTypeCode: oFilters.processTypeCode || null,
                        subProcessTypeCode: oFilters.subProcessTypeCode || null,
                        statusCode: oFilters.statusCode || null,
                        taskFlow: oFilters.taskFlow || null, currencyCode: oFilters.currencyCode || null
                    }
                });
                oModel.setData({
                    ...oModel.getData(),
                    filters: oFilters,
                    ...(oResult.value || oResult),
                    loaded: true
                });
                const oFlows = await this.callAction("getI2pTaskFlows", { filter: {
                    fromDate: this._formatDate(oFilters.fromDate), toDate: this._formatDate(oFilters.toDate),
                    periodBasis: oModel.getProperty("/selectedDashboard") === "averageProcessing" ? "COMPLETED" : null,
                    processTypeCode: oFilters.processTypeCode || null, subProcessTypeCode: oFilters.subProcessTypeCode || null
                } });
                oModel.setProperty("/taskFlows", oFlows.value || oFlows || []);
                this._styleReportCharts();
                return true;
            } catch (oError) {
                MessageBox.error(this.getErrorMessage(oError, this.getText("reportsLoadFailed")));
                return false;
            } finally {
                this.hideBusy();
            }
        },

        _formatDate(oDate) {
            const iOffset = oDate.getTimezoneOffset();
            return new Date(oDate.getTime() - iOffset * 60000).toISOString().slice(0, 10);
        }
    });
});
