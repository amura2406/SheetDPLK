/**
 * Main.gs
 * Entry point for the AIA Pension Fund Tracker.
 */

function runAiaDplkSync() {
  // CONFIGURATION
  // Store these in Project Properties for security
  var username = PropertiesService.getScriptProperties().getProperty('AIA_USERNAME') || 'YOUR_USERNAME';
  var password = PropertiesService.getScriptProperties().getProperty('AIA_PASSWORD') || 'YOUR_PASSWORD';

  if (username === 'YOUR_USERNAME') {
    Logger.log('Please set AIA_USERNAME and AIA_PASSWORD in Script Properties.');
    return;
  }

  try {
    // 1. Login
    console.log('Starting login process...');
    var cookies = login(username, password);

    // 2. Fetch Data (Scraper now returns the PARSED array of funds)
    console.log('Fetching dashboard data...');
    var parsedData = fetchDashboardData(cookies);

    // 3. Check for Data
    if (!Array.isArray(parsedData) || parsedData.length === 0) {
      console.log('No data found or parsing failed. Check logs in Scraper for details.');
      return;
    }

    if (parsedData.length === 0) {
      console.log('No data found or parsing failed. Check logs for raw details.');
      // Temporary: Save raw HTML to Drive or log it to help debugging
      // DriveApp.createFile('aia_debug_' + new Date().getTime() + '.html', rawAjaxResponse);
      return;
    }

    // 4. Save to Sheet
    console.log('Saving ' + parsedData.length + ' records to Sheet...');
    appendToSheet(parsedData);

    console.log('Done.');

  } catch (e) {
    console.error('Error in main execution: ' + e.toString());
  }
}
