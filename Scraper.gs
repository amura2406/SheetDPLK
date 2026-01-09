/**
 * Scraper.gs
 * Downloads and parses PDF balance sheet from AIA DPLK
 */

/**
 * Main function to fetch dashboard data
 * Downloads PDF report and extracts fund data
 */
function fetchDashboardData(cookies) {
  var baseUrl = 'https://www.aia-financial.co.id/secure/DPLK/';
  var mainUrl = baseUrl + 'main.aspx';
  var menuUrl = baseUrl + 'menu.aspx';
  var userAgent = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';

  // --- Step 1: Initial GET main.aspx ---
  console.log('Navigating to Main Page (main.aspx)...');
  var getOptions = {
    'method': 'get',
    'headers': {
      'Cookie': cookies.join('; '),
      'User-Agent': userAgent
    },
    'followRedirects': true
  };

  var mainResponse = UrlFetchApp.fetch(mainUrl, getOptions);
  var mainHtml = mainResponse.getContentText();

  // Verify session
  if (mainHtml.indexOf('Logout') === -1) {
    console.warn('WARNING: Logout link not found. Session might be invalid.');
  }

  // --- Step 2: Initialize Account via AJAX SetAccNo ---
  console.log('Initializing account context via SetAccNo AJAX...');

  // Extract account parameters from the onclick="accMenu('...', '...')" in mainHtml
  // Example: accMenu('1234567890              ','12345 ')
  var accMenuMatch = mainHtml.match(/accMenu\('([^']+)','([^']+)'\)/i);
  if (!accMenuMatch) {
    console.error('FAILED: Could not find accMenu parameters in main.aspx.');
    // Check if the card exists at all
    if (mainHtml.indexOf('Retirement Services') === -1) {
      console.error('Critical Error: "Retirement Services" text not found on main page.');
    }
    throw new Error('Required account identifiers not found');
  }

  var accNo = accMenuMatch[1];
  var compDesc = accMenuMatch[2];
  console.log('Found Account Context: accNo=' + accNo.trim() + ', compDesc=' + compDesc.trim());

  // Execute the AJAX call that standard browsers do
  var setAccUrl = mainUrl + '/SetAccNo';
  var setAccOptions = {
    'method': 'post',
    'contentType': 'application/json; charset=utf-8',
    'headers': {
      'Cookie': cookies.join('; '),
      'User-Agent': userAgent,
      'Referer': mainUrl,
      'X-Requested-With': 'XMLHttpRequest'
    },
    'payload': JSON.stringify({ acctNo: accNo, compDesc: compDesc }), // Note: Browser subagent said 'accNo' but code often uses 'acctNo' or matches the keys exactly. Let's try matching what we see in the AJAX function analysis.
    'muteHttpExceptions': true
  };

  // Re-verify payload keys from subagent report: "JSON.stringify({ accNo: accNo, compDesc: comdesc })"
  // Wait, let's look at the subagent's output again: data: JSON.stringify({ accNo: accNo, compDesc: comdesc }),
  setAccOptions.payload = JSON.stringify({ accNo: accNo, compDesc: compDesc });

  var setAccResponse = UrlFetchApp.fetch(setAccUrl, setAccOptions);
  console.log('SetAccNo Response: ' + setAccResponse.getResponseCode());

  if (setAccResponse.getResponseCode() !== 200) {
    console.error('SetAccNo Failed: ' + setAccResponse.getContentText().substring(0, 500));
    throw new Error('Failed to initialize account context');
  }

  // --- Step 2.5: GET menu.aspx (Initial Load) ---
  console.log('Fetching menu.aspx dashboard...');
  var menuGetOptions = {
    'method': 'get',
    'headers': {
      'Cookie': cookies.join('; '),
      'User-Agent': userAgent,
      'Referer': mainUrl
    },
    'followRedirects': true
  };

  var navResponse = UrlFetchApp.fetch(menuUrl, menuGetOptions);
  var menuHtml = navResponse.getContentText();

  // Verify we are on menu.aspx
  if (menuHtml.indexOf('ctl00_MainContent_ddl_data') === -1) {
    console.error('FAILED: Did not reach menu.aspx dashboard.');
    console.log('Current Title: ' + (menuHtml.match(/<title>([\s\S]*?)<\/title>/i) || [])[1]);
    // Log first few chars to debug if needed
    // console.log(menuHtml.substring(0, 1000));
    throw new Error('Could not reach dashboard menu');
  }
  console.log('Successfully reached Menu Page (menu.aspx).');

  // --- Step 3: Prepare AJAX Request using menu.aspx State ---
  console.log('Preparing AJAX request for "Dana" view...');

  // Extract latest state from menu.aspx
  var formData = {};

  // Scrape all hidden fields and selects from menu.aspx
  var inputRegex = /<input[^>]*name="([^"]*?)"[^>]*value="([^"]*?)"[^>]*>/gi;
  var inputMatch;
  while ((inputMatch = inputRegex.exec(menuHtml)) !== null) {
    formData[inputMatch[1]] = decodeHtmlEntitiesScraper(inputMatch[2]);
  }

  var selectRegex = /<select[^>]*name="([^"]*?)"[^>]*>([\s\S]*?)<\/select>/gi;
  var selectMatch;
  while ((selectMatch = selectRegex.exec(menuHtml)) !== null) {
    var sName = selectMatch[1];
    var sContent = selectMatch[2];
    var valMatch = sContent.match(/<option[^>]*selected[^>]*value="([^"]*?)"/i) || sContent.match(/<option[^>]*value="([^"]*?)"/i);
    if (valMatch) formData[sName] = decodeHtmlEntitiesScraper(valMatch[1]);
  }

  // Setup Specific AJAX Triggers
  var ddlDataName = 'ctl00$MainContent$ddl_data';
  var scriptManagerId = 'ctl00$MainContent$ScriptManager1';
  var dynamicPeriod = formData['ctl00$MainContent$ddlPeriode'] || '20261';

  // Build Ordered Payload (Browser Order)
  var orderedPayload = [
    scriptManagerId + '=' + encodeURIComponent(scriptManagerId + '|' + ddlDataName),
    '__EVENTTARGET=' + encodeURIComponent(ddlDataName),
    '__EVENTARGUMENT=',
    '__LASTFOCUS=',
    '__VIEWSTATE=' + encodeURIComponent(formData['__VIEWSTATE'] || ''),
    '__VIEWSTATEGENERATOR=' + encodeURIComponent(formData['__VIEWSTATEGENERATOR'] || ''),
    '__VIEWSTATEENCRYPTED=',
    '__EVENTVALIDATION=' + encodeURIComponent(formData['__EVENTVALIDATION'] || ''),
    'ctl00$MainContent$ddlPackageCode=' + encodeURIComponent(formData['ctl00$MainContent$ddlPackageCode'] || 'F6'),
    'ctl00$MainContent$ddlBulan=' + encodeURIComponent(formData['ctl00$MainContent$ddlBulan'] || '1'),
    'ctl00$MainContent$ddl_data=fnd',
    'ctl00$MainContent$ddlView=table',
    'ctl00$MainContent$ddlProduk=' + encodeURIComponent(formData['ctl00$MainContent$ddlProduk'] || 'P1'),
    'ctl00$MainContent$ddlPeriode=' + encodeURIComponent(dynamicPeriod),
    'ctl00$MainContent$ddlViewPeserta=table',
    'ctl00$MainContent$ddlProdukPeserta=' + encodeURIComponent(formData['ctl00$MainContent$ddlProdukPeserta'] || 'P1'),
    'ctl00$MainContent$ddlPeriodePeserta=' + encodeURIComponent(dynamicPeriod),
    '__ASYNCPOST=true',
    ''
  ];

  var postPayload = orderedPayload.join('&');

  var postOptions = {
    'method': 'post',
    'payload': postPayload,
    'headers': {
      'Cookie': cookies.join('; '),
      'User-Agent': userAgent,
      'X-MicrosoftAjax': 'Delta=true',
      'X-Requested-With': 'XMLHttpRequest',
      'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
      'Referer': menuUrl,
      'Origin': 'https://www.aia-financial.co.id',
      'Accept': '*/*'
    },
    'muteHttpExceptions': true
  };

  var ajaxResponse = UrlFetchApp.fetch(menuUrl, postOptions);
  var fullResponse = ajaxResponse.getContentText();

  if (ajaxResponse.getResponseCode() !== 200) {
    console.error('AJAX Failed: ' + ajaxResponse.getResponseCode());
    console.error('Response Preview: ' + fullResponse.substring(0, 500));
    // Fallback to PDF if AJAX fails? Or just fail?
    // For now, let's stick to AJAX debugging.
  }

  // Debug Start
  console.log('AJAX Response Start: ' + fullResponse.substring(0, 100));

  var htmlContent = unwrapAjaxResponse(fullResponse);
  if (!htmlContent || fullResponse.indexOf('|error|500|') !== -1) {
    console.warn('WARNING: AJAX returned empty content or error.');
    console.log('Full Response: ' + fullResponse);
  }

  var funds = parseFundsData(htmlContent || fullResponse);
  console.log('Extracted ' + funds.length + ' fund records.');

  return funds;
}

/**
 * Attempts to extract text directly from PDF blob
 * Works for simple PDFs with uncompressed text streams
 */
function extractTextFromPdf(pdfBlob) {
  try {
    var bytes = pdfBlob.getBytes();
    var pdfString = '';

    // Convert bytes to string
    for (var i = 0; i < bytes.length; i++) {
      pdfString += String.fromCharCode(bytes[i]);
    }

    // Look for text between stream markers
    // PDF format: obj ... stream ... BT (text) ET ... endstream
    var textContent = '';

    // Extract text from BT...ET blocks (BeginText...EndText)
    var btRegex = /BT([\s\S]*?)ET/g;
    var match;

    while ((match = btRegex.exec(pdfString)) !== null) {
      var textBlock = match[1];

      // Extract text from Tj commands: (text)Tj or [(text)]TJ
      var tjRegex = /\(([^)]*)\)\s*Tj/g;
      var tjMatch;

      while ((tjMatch = tjRegex.exec(textBlock)) !== null) {
        var text = tjMatch[1];
        // Decode basic PDF escape sequences
        text = text.replace(/\\n/g, '\n')
          .replace(/\\r/g, '\r')
          .replace(/\\t/g, '\t')
          .replace(/\\\\/g, '\\')
          .replace(/\\\(/g, '(')
          .replace(/\\\)/g, ')');
        textContent += text + ' ';
      }

      textContent += '\n';
    }

    return textContent.trim();
  } catch (e) {
    console.error('Manual PDF extraction error: ' + e.toString());
    return '';
  }
}

/**
 * Fallback: Extract text using Google Drive OCR
 * Requires Drive permissions
 */
function extractTextViaOCR(pdfBlob) {
  try {
    // Create temporary file in Drive root
    var fileName = 'temp_aia_report_' + new Date().getTime() + '.pdf';
    console.log('Uploading to Drive for OCR: ' + fileName);

    var file = DriveApp.createFile(pdfBlob.setName(fileName));

    // Get file as text using Drive's OCR
    var fileId = file.getId();
    var textContent = '';

    // Use Drive API to extract text
    // Note: This requires Drive API to be enabled
    try {
      var resource = {
        title: fileName.replace('.pdf', '.txt'),
        mimeType: 'text/plain'
      };

      var ocrFile = Drive.Files.copy(resource, fileId, {
        ocr: true,
        ocrLanguage: 'id' // Indonesian
      });

      textContent = DriveApp.getFileById(ocrFile.id).getBlob().getDataAsString();

      // Clean up
      DriveApp.getFileById(ocrFile.id).setTrashed(true);
    } catch (e) {
      console.error('Drive API OCR failed: ' + e.toString());
    }

    // Delete temporary PDF
    file.setTrashed(true);

    return textContent;
  } catch (e) {
    console.error('Drive OCR error: ' + e.toString());
    return '';
  }
}

/**
 * Parse fund data from extracted PDF text
 * Expected format in PDF:
 * Fund Name | Employee Units | Company Units | Unit Price | Balance
 */
function parseFundDataFromPdf(pdfText) {
  var funds = [];

  // Extract date from text (e.g., "07 Jan 2026" or "Januari 2026")
  var dateMatch = pdfText.match(/(\d{1,2})\s+(Jan|Feb|Mar|Apr|Mei|Jun|Jul|Agt|Sep|Okt|Nov|Des)[a-z]*\s+(\d{4})/i);
  var reportDate = dateMatch ? dateMatch[0] : new Date().toDateString();

  console.log('Report date: ' + reportDate);

  // Strategy: Look for patterns like fund names followed by numbers
  // Common fund names in AIA DPLK: "Rupiah", "Saham", "Campuran", "Pendapatan Tetap"

  // Split into lines for easier parsing
  var lines = pdfText.split('\n');

  for (var i = 0; i < lines.length; i++) {
    var line = lines[i].trim();

    // Skip empty lines
    if (!line) continue;

    // Look for fund name patterns (usually contain these keywords)
    var fundKeywords = ['Rupiah', 'Saham', 'Campuran', 'Pendapatan', 'Pasar Uang', 'Fixed Income'];
    var isFundLine = false;

    for (var k = 0; k < fundKeywords.length; k++) {
      if (line.indexOf(fundKeywords[k]) !== -1) {
        isFundLine = true;
        break;
      }
    }

    if (!isFundLine) continue;

    // Extract fund name (everything before numbers)
    var fundName = line.replace(/[\d\.,\s]+$/, '').trim();

    // Extract numbers (Indonesian format: 1.234,56)
    var numbers = line.match(/[\d\.,]+/g) || [];
    var cleanNumbers = [];

    for (var j = 0; j < numbers.length; j++) {
      var num = parseIndoNumber(numbers[j]);
      if (num > 0) {
        cleanNumbers.push(num);
      }
    }

    // Expected: [unitEmp, unitCoy, price, balance]
    if (cleanNumbers.length >= 3) {
      funds.push({
        date: reportDate,
        fundName: fundName,
        unitEmp: cleanNumbers[0] || 0,
        unitCoy: cleanNumbers[1] || 0,
        priceEmp: cleanNumbers[2] || 0,
        priceCoy: cleanNumbers[2] || 0, // Same price
        totalBalance: cleanNumbers[3] || (cleanNumbers[0] + cleanNumbers[1]) * cleanNumbers[2]
      });

      console.log('Found fund: ' + fundName + ' (Units: ' + cleanNumbers[0] + ', ' + cleanNumbers[1] + ')');
    }
  }

  return funds;
}

/**
 * Parse Indonesian number format: 1.234,56 -> 1234.56
 */
function parseIndoNumber(str) {
  if (!str) return 0.0;
  str = str.toString().trim();

  // Remove thousands separator (.), replace decimal comma with dot
  var clean = str.replace(/\./g, '').replace(',', '.');
  return parseFloat(clean) || 0.0;
}
/**
 * Helper: Extract hidden field value from HTML
 */
function extractHiddenField(html, name) {
  var regex = new RegExp('id="' + name.replace(/\$/g, '_') + '"[^>]*value="([^"]*?)"', 'i');
  var match = html.match(regex);
  if (match) return decodeHtmlEntitiesScraper(match[1]);

  // Fallback for name attribute
  regex = new RegExp('name="' + name.replace(/\$/g, '\\$') + '"[^>]*value="([^"]*?)"', 'i');
  match = html.match(regex);
  return match ? decodeHtmlEntitiesScraper(match[1]) : '';
}

/**
 * Helper: Decode HTML entities
 */
function decodeHtmlEntitiesScraper(str) {
  if (!str) return '';
  return str.replace(/&#(\d+);/g, function (match, dec) {
    return String.fromCharCode(dec);
  }).replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"');
}

/**
 * Helper: Unwrap ASP.NET AJAX response
 */
function unwrapAjaxResponse(fullResponse) {
  if (!fullResponse) return '';

  // Format: length|type|id|content|
  var parts = fullResponse.split('|');
  var htmlContent = '';

  for (var i = 0; i < parts.length; i++) {
    if (parts[i] === 'updatePanel') {
      htmlContent += parts[i + 2]; // Content is after ID
    }
  }

  return htmlContent;
}

/**
 * Helper: Parse fund data from card-based HTML layout
 */
function parseFundsData(html) {
  var funds = [];
  if (!html) return funds;

  // 1. Extract report date from the header
  // Example: <span id="ctl00_MainContent_lblHeaderTableFnd">Ringkasan portofolio Anda per tanggal (08 Jan 2026)</span>
  var dateMatch = html.match(/lblHeaderTableFnd">.*?\((\d{1,2}\s+\w+\s+\d{4})\)/i);
  var reportDate = dateMatch ? dateMatch[1] : new Date().toLocaleDateString();
  console.log('Report Date found: ' + reportDate);

  // 2. Identify the Portfolio section (starts with lblHeaderTableFnd)
  // The data we want is inside benefit-containers AFTER this header
  var portfolioHtml = html.split('lblHeaderTableFnd')[1] || '';

  // 3. Extract benefit containers by splitting
  // Use the container start tag as a delimiter to handle nested divs correctly
  var containers = portfolioHtml.split(/<div class="benefit-container[^"]*">/i);

  for (var i = 1; i < containers.length; i++) { // Skip index 0 (pre-container content)
    var content = containers[i];

    // a. Extract Fund Name
    // Look for the text inside the anchor that toggles the collapse
    var nameMatch = content.match(/href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/i);
    if (!nameMatch) continue;

    var fundName = nameMatch[2].replace(/<[^>]*>/g, '').trim();
    if (!fundName || fundName === 'TOTAL') continue;

    // b. Extract Values using labels as anchors
    function extractNextValue(label) {
      // Find the label, then look for the next numerical value inside a <strong> tag (which might have classes)
      // Matches the label, followed by anything (non-greedy), then <strong...>...</strong>
      var regex = new RegExp(label + '[\\s\\S]*?<strong[^>]*>\\s*([\\d.,]+)\\s*<\\/strong>', 'i');
      var m = content.match(regex);
      return m ? parseIndoNumber(m[1]) : 0;
    }

    var unitEmp = extractNextValue('Karyawan');
    var unitCoy = extractNextValue('Perusahaan');
    var price = extractNextValue('Harga per\\s+Unit');
    // For balance, we need to be careful as "Total" might appear multiple times.
    // We search for "Market Value" followed by the first "Total" value.
    var balance = extractNextValue('Market Value[\\s\\S]*?Total');

    if (price > 0 && (unitEmp > 0 || unitCoy > 0)) {
      funds.push({
        date: reportDate,
        fundName: fundName,
        unitEmp: unitEmp,
        unitCoy: unitCoy,
        priceEmp: price,
        priceCoy: price,
        totalBalance: balance || (unitEmp + unitCoy) * price
      });
      console.log('Parsed Fund: ' + fundName + ' (Units: ' + unitEmp + '/' + unitCoy + ', Price: ' + price + ')');
    }
  }

  return funds;
}
