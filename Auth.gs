/**
 * Auth.gs
 * Handles authentication with AIA Financial DPLK portal.
 */

function login(username, password) {
    var loginUrl = 'https://www.aia-financial.co.id/secure/DPLK/login.aspx';

    // Step 1: Initial GET to fetch Session Cookies and ViewState
    console.log('Fetching login page...');
    var options = {
        'method': 'get',
        'followRedirects': false
    };
    var response = UrlFetchApp.fetch(loginUrl, options);

    var responseHeaders = response.getAllHeaders();
    console.log('GET Response Headers: ' + JSON.stringify(responseHeaders)); // Debug full headers

    var cookies = parseCookies(responseHeaders['Set-Cookie']);
    console.log('Parsed Cookies from GET: ' + JSON.stringify(cookies));

    var html = response.getContentText();

    // Debug: Save HTML to verify if we are getting the right page
    // Note: In real Apps Script we can't save to local FS, but here we can't use Drive easily.
    // We will log the ViewState prefix which is a good fingerprint.

    // Dynamic Form Extraction: Find ALL inputs
    // Manual String Construction to ensure exact encoding like CURL
    var postDataParts = [];

    // 1. Extract all <input ...> tags
    var inputRegex = /<input[^>]*>/gi;
    var inputs = html.match(inputRegex) || [];

    console.log('Found ' + inputs.length + ' input fields. Constructing raw payload.');

    inputs.forEach(function (tag) {
        var nameMatch = tag.match(/name="([^"]*?)"/i);
        var valueMatch = tag.match(/value="([^"]*?)"/i);
        var typeMatch = tag.match(/type="([^"]*?)"/i);

        if (nameMatch) {
            var name = nameMatch[1];
            var value = valueMatch ? decodeHtmlEntities(valueMatch[1]) : '';
            var type = typeMatch ? typeMatch[1].toLowerCase() : 'text';

            // Override credentials
            if (name.indexOf('txtUserID') !== -1) {
                value = username;
            } else if (name.indexOf('txtPass') !== -1) {
                value = password;
            }

            // Push to parts
            postDataParts.push(encodeURIComponent(name) + '=' + encodeURIComponent(value));
        }
    });

    var postCheck = postDataParts.join('&');
    if (postCheck.indexOf('__VIEWSTATE') === -1) {
        console.error('HTML dump (first 500 chars): ' + html.substring(0, 500));
        throw new Error('Failed to extract __VIEWSTATE from form.');
    }

    // Step 2: POST Credentials
    console.log('Submitting credentials (Raw String)...');

    var postOptions = {
        'method': 'post',
        'payload': postDataParts.join('&'), // Send raw string
        'headers': {
            'Cookie': cookies.join('; '),
            'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.114 Safari/537.36',
            'Referer': loginUrl,
            'Origin': 'https://www.aia-financial.co.id',
            'Content-Type': 'application/x-www-form-urlencoded',
            'Accept': '*/*'
        },
        'followRedirects': false,
        'muteHttpExceptions': true
    };

    var postResponse = UrlFetchApp.fetch(loginUrl, postOptions);
    var postHeaders = postResponse.getAllHeaders();

    // Merge new cookies if any
    if (postHeaders['Set-Cookie']) {
        var newCookies = parseCookies(postHeaders['Set-Cookie']);
        cookies = mergeCookies(cookies, newCookies);
    }

    var responseCode = postResponse.getResponseCode();
    var responseBody = postResponse.getContentText();

    // Verify Login - Check for redirect or specific content
    if (responseCode === 302 || responseBody.indexOf('Logout') !== -1) {
        console.log('Login successful.');
        return cookies;
    } else {
        // Log failure details
        console.error('Login failed with code: ' + responseCode);
        console.error('Response preview: ' + responseBody.substring(0, 500));
        // console.error('Full Payload: ' + postDataParts.join('&')); // Too long
        throw new Error('Login failed. Server returned ' + responseCode);
    }
}

/**
 * Helper to extract value of hidden input fields
 * Robust version: finds the tag by NAME, then extracts value regardless of attribute order.
 * ALSO decodes HTML entities to ensure ViewState is correct.
 */
function extractHiddenField(html, fieldName) {
    // 1. Find the input tag containing the name
    // Matches <input ... name="FIELDNAME" ... >
    var tagRegex = new RegExp('<input[^>]*?name="' + fieldName + '"[^>]*?>', 'i');
    var match = html.match(tagRegex);
    if (!match) return null;

    var tag = match[0];
    // 2. Extract value from that tag
    // Matches value="VALUE"
    var valueMatch = tag.match(/value="([^"]*?)"/i);
    if (!valueMatch) return null;

    return decodeHtmlEntities(valueMatch[1]);
}

function decodeHtmlEntities(str) {
    if (!str) return str;
    return str.replace(/&amp;/g, '&')
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'")
        .replace(/&#(\d+);/g, function (match, dec) {
            return String.fromCharCode(dec);
        });
}

/**
 * Helper to parse Set-Cookie headers into an array of "key=value" strings
 */
function parseCookies(cookieHeader) {
    if (!cookieHeader) return [];

    var cookies = [];
    // UrlFetchApp returns an array if multiple headers, or string if single
    var headers = Array.isArray(cookieHeader) ? cookieHeader : [cookieHeader];

    headers.forEach(function (header) {
        var parts = header.split(';');
        if (parts.length > 0) {
            cookies.push(parts[0]); // Take the first part which is key=value
        }
    });

    return cookies;
}

function mergeCookies(oldCookies, newCookies) {
    var cookieMap = {};
    oldCookies.forEach(function (c) {
        var key = c.split('=')[0];
        cookieMap[key] = c;
    });
    newCookies.forEach(function (c) {
        var key = c.split('=')[0];
        cookieMap[key] = c;
    });

    var result = [];
    for (var key in cookieMap) {
        result.push(cookieMap[key]);
    }
    return result;
}
