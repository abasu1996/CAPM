const cds = require("@sap/cds");
//Added main plugin file from where CAP will read the configuration and set the default values for the plugin.
cds.env.dataDrift ??= {};
Object.assign(cds.env.dataDrift, {
  folders: cds.env.dataDrift.folders || ["db/data"],
  dbService: cds.env.dataDrift.dbService || "db",
  ignoreManagedColumns: cds.env.dataDrift.ignoreManagedColumns !== false,
  ignoreColumns: cds.env.dataDrift.ignoreColumns || [],
  excludeEntities: cds.env.dataDrift.excludeEntities || [],
  maxRowsPerEntity: cds.env.dataDrift.maxRowsPerEntity || 100000,
  maxReportedRows: cds.env.dataDrift.maxReportedRows || 100,
  emptyStringEqualsNull: cds.env.dataDrift.emptyStringEqualsNull !== false
});
//CDS-data-drift plugin name is defined here which will be used in the CAPM configuration file.
module.exports = { name: "cds-data-drift" };
