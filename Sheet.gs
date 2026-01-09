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
      'Total Balance (Rp)'
    ]);
    sheet.setFrozenRows(1);
  }
  
  // Check for duplicates? For now just append.
  
  var rows = data.map(function(row) {
    return [
      row.date, // String from report or Date object
      row.fundName,
      row.unitEmp,
      row.unitCoy,
      row.priceEmp, // Assuming uniform price
      row.totalBalance
    ];
  });
  
  if (rows.length > 0) {
    sheet.getRange(sheet.getLastRow() + 1, 1, rows.length, rows[0].length).setValues(rows);
  }
}
