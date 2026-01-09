# AIA DPLK Portfolio Tracker

Automated Google Apps Script (GAS) that logs into the AIA Financial portal, navigates the DPLK retirement services dashboard, and syncs your latest fund balances (Units, Price, Market Value) directly to a Google Sheet.

## Features

- **Automated Login**: Securely handles AIA login and session management.
- **AJAX Navigation**: Correctly simulates the ASP.NET AJAX `SetAccNo` communication to initialize the account context.
- **Card-Based Parsing**: Resiliently extracts data from the modern card-based layout (collapsible panels).
- **Sheet Integration**: Appends new data rows to a specified Google Sheet, avoiding manual data entry.

## Setup Instructions

1. **Google Sheet Setup**:
   - Create a new Google Sheet.
   - Open **Extensions > Apps Script**.
   - Copy the following files into the Apps Script editor:
     - `Main.gs`
     - `Auth.gs`
     - `Scraper.gs`
     - `Sheet.gs`

2. **Script Properties**:
   - In the Apps Script project, go to **Project Settings** (gear icon).
   - Add the following **Script Properties**:
     - `AIA_USERNAME`: Your AIA login username.
     - `AIA_PASSWORD`: Your AIA login password.
     - `SHEET_ID`: The ID of your Google Sheet (found in the URL).

3. **Execution**:
   - Run the `runAiaDplkSync` function from `Main.gs`.
   - Grant the necessary permissions for `UrlFetchApp` and Google Sheets access.

4. **Automation**:
   - Set up a time-driven trigger (Clock icon in Apps Script) to run `runAiaDplkSync` daily or weekly.

## Project Structure

- `Main.gs`: The entry point and orchestration logic.
- `Auth.gs`: Handles authentication and cookie management.
- `Scraper.gs`: Complex navigation and HTML parsing logic.
- `Sheet.gs`: Logic for data appending and sheet management.

## Technical Details

The scraper replicates the following browser flow:
1. `GET /login.aspx`
2. `POST /login.aspx` (Auth)
3. `GET /main.aspx`
4. `POST /main.aspx/SetAccNo` (AJAX JSON POST to initialize account)
5. `GET /menu.aspx`
6. `POST /menu.aspx` (AJAX Data fetch)
7. Regex-based parsing of the response HTML.

---
*Created with the help of Antigravity.*
