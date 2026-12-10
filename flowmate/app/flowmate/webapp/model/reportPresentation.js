sap.ui.define([], () => {
    "use strict";

    // CA uses indigo for comparisons and fixed outcome colours for workflow/SLA.
    const palette = ["#2c4fa3", "#9db4e6"];
    const statuses = {
        WITHIN_SLA: ["Within SLA", "Success", "sap-icon://status-positive", "#188918"],
        SLA_EXCEEDED: ["SLA exceeded", "Error", "sap-icon://lateness", "#d32030"],
        NOT_AVAILABLE: ["Not captured", "None", "sap-icon://information", "#526579"],
        NOT_APPLICABLE: ["Not applicable", "None", "sap-icon://information", "#526579"],
        COMPLETED: ["Completed", "Success", "sap-icon://complete", "#188918"],
        APPROVED: ["Approved", "Success", "sap-icon://accept", "#188918"],
        IN_PROGRESS: ["In progress", "Warning", "sap-icon://process", "#e9730c"],
        SUBMITTED: ["Submitted", "Information", "sap-icon://paper-plane", "#0a6ed1"],
        OPEN: ["Open", "Information", "sap-icon://unlocked", "#0a6ed1"],
        PENDING: ["Pending", "Warning", "sap-icon://pending", "#c87b00"],
        PENDING_APPROVAL: ["Pending approval", "Warning", "sap-icon://pending", "#c87b00"],
        SENT_BACK: ["Sent back", "Warning", "sap-icon://undo", "#c87b00"],
        REJECTED: ["Rejected", "Error", "sap-icon://decline", "#d32030"],
        ESCALATED: ["Escalated", "Error", "sap-icon://alert", "#d32030"],
        CANCELLED: ["Cancelled", "None", "sap-icon://cancel", "#526579"],
        SUSPENDED: ["Suspended", "Warning", "sap-icon://pause", "#c87b00"],
        DRAFT: ["Draft", "None", "sap-icon://edit", "#526579"]
    };
    function status(value) {
        const key = String(value || "").trim().toUpperCase().replace(/[ -]+/g, "_");
        const [text, state, icon, color] = statuses[key] || [String(value || "Not captured"), "None", "sap-icon://information", "#526579"];
        return { text, state, icon, color };
    }
    function chartProperties({ rows = [], dimension = "Category", semantic = false, sla = false, type = "column" } = {}) {
        const colors = sla ? [statuses.WITHIN_SLA[3], statuses.SLA_EXCEEDED[3]] : palette;
        const properties = {
            title: { visible: false },
            legend: { visible: sla || type === "donut", label: { style: { fontSize: "12px" } } },
            legendGroup: { layout: { position: "bottom" } },
            plotArea: { colorPalette: colors, drawingEffect: "normal", dataLabel: { visible: true, formatString: "#,##0.##" } },
            categoryAxis: { title: { visible: false }, label: { style: { fontSize: "12px" } } },
            valueAxis: { title: { visible: true }, label: { formatString: "#,##0.##" } },
            tooltip: { visible: true, formatString: "#,##0.##" },
            interaction: { selectability: { mode: "single" } }
        };
        if (semantic && !sla) {
            properties.plotArea.dataPointStyle = {
                rules: rows.map((row) => ({ dataContext: { [dimension]: row.label || row.groupLabel || row.mainFlowName },
                    properties: { color: status(row.code || row.label).color } }))
            };
        }
        return properties;
    }
    function catalogueTone(key) {
        if (["sla", "overallSla", "fdd:workflow", "fdd:breached"].includes(key)) return "sla";
        if (["fdd:master", "fdd:invoice", "fdd:treasury", "fdd:wht"].includes(key)) return "finance";
        if (["users", "teams", "fdd:users"].includes(key)) return "people";
        if (["fdd:aging", "averageProcessing", "trends"].includes(key)) return "time";
        return "activity";
    }
    function utcTimestamp(value) {
        if (!value) return "—";
        const date = new Date(value);
        return Number.isFinite(date.getTime()) ? date.toISOString().slice(0, 19).replace("T", " ") + " UTC" : "—";
    }
    return { palette, status, chartProperties, catalogueTone, utcTimestamp };
});
