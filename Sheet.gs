/**
 * Sheet.gs
 * Handles writing parsed data to Google Sheets.
 */

function appendToSheet(data) {
  var sheetId = PropertiesService.getScriptProperties().getProperty('SHEET_ID');
  var sheetName = 'AIA_DPLK_Data';

  // Use active spreadsheet if no ID provided property, convenient for bound scripts
  var ss = sheetId ? SpreadsheetApp.openById(sheetId) : SpreadsheetApp.getActiveSpreadsheet();

  var sheet = ss.getSheetByName(sheetName);
  if (!sheet) {
    sheet = ss.insertSheet(sheetName);
    // Create Headers
    sheet.appendRow([
      'Date',
      'Fund Name',
      'Total Unit (Emp)',
      'Total Unit (Coy)',
      'Unit Price',
      'Total Balance (Rp)',
      'Last Updated'
    ]);
    sheet.setFrozenRows(1);
  }

  var now = new Date();
  var timestamp = Utilities.formatDate(now, ss.getSpreadsheetTimeZone() || "GMT+7", "yyyy-MM-dd HH:mm:ss");

  var rows = data.map(function (item) {
    return [
      item.date,
      item.fundName,
      item.unitEmp,
      item.unitCoy,
      item.priceEmp,
      item.totalBalance,
      timestamp
    ];
  });

  if (rows.length > 0) {
    sheet.getRange(sheet.getLastRow() + 1, 1, rows.length, rows[0].length).setValues(rows);
    console.log('Appended ' + rows.length + ' records with timestamp: ' + timestamp);
  }
}
