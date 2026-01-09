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

  // Load existing data to check for duplicates
  var existingData = sheet.getDataRange().getValues();
  existingData.shift(); // Remove header row

  // Create a lookup map for existing records: "Date|FundName" -> rowIndex (1-based)
  var existingKeys = {};
  existingData.forEach(function (row, index) {
    if (!row[0] || !row[1]) return;

    // Normalize date for comparison. Sheets often returns internal Date objects.
    var dateKey = row[0] instanceof Date
      ? Utilities.formatDate(row[0], ss.getSpreadsheetTimeZone(), "dd MMM yyyy")
      : row[0].toString().trim();

    var key = (dateKey + '|' + row[1].toString().trim()).toLowerCase();
    existingKeys[key] = index + 2; // +1 for header removal, +1 for 1-based index
  });

  data.forEach(function (item) {
    var rowValues = [
      item.date,
      item.fundName,
      item.unitEmp,
      item.unitCoy,
      item.priceEmp,
      item.totalBalance
    ];

    var newKey = (item.date.toString().trim() + '|' + item.fundName.toString().trim()).toLowerCase();

    if (existingKeys[newKey]) {
      // Update existing row
      sheet.getRange(existingKeys[newKey], 1, 1, rowValues.length).setValues([rowValues]);
      console.log('Updated existing record: ' + newKey);
    } else {
      // Append new row
      sheet.appendRow(rowValues);
      console.log('Added new record: ' + newKey);
    }
  });
}
