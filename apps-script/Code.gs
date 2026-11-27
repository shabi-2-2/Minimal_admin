const CONFIG = {
  SPREADSHEET_ID: "", // Leave blank if this is a spreadsheet-bound script, or set SPREADSHEET_ID in Script Properties.

  SHEETS: {
    RESPONSES: "Form Responses 1",
    ELIGIBLE: "First_Year_URNs",
    FINAL: "Final List",
    TEACHER_ATTENDANCE: "Teacher_Attendance"
  },

  BANNER_FILE_ID: "1c0wrwHkOlgIBPw2_KiRCGuIGAnDx5oB9",

  QR_SIZE: 400,
  MAX_EMAILS_PER_RUN: 130,

  // Replace with an eligible student's URN for testing.
  TEST_URN: "REPLACE_WITH_REAL_URN"
};

const DASHBOARD_SECRET_PROPERTY = "DASHBOARD_SHARED_SECRET";
const SPREADSHEET_ID_PROPERTY = "SPREADSHEET_ID";
const CHECKIN_STATUS_HEADER = "Check-in Status";
const CHECKIN_TIME_HEADER = "Check-in Time";


// --------------------------------------------------
// SPREADSHEET HELPERS
// --------------------------------------------------

function getSpreadsheet_() {
  const propSpreadsheetId = PropertiesService
    .getScriptProperties()
    .getProperty(SPREADSHEET_ID_PROPERTY);

  const spreadsheetId = String(
    propSpreadsheetId || CONFIG.SPREADSHEET_ID || ""
  ).trim();

  return spreadsheetId
    ? SpreadsheetApp.openById(spreadsheetId)
    : SpreadsheetApp.getActiveSpreadsheet();
}

function normalizeURN(value) {
  return String(value || "")
    .trim()
    .toUpperCase()
    .replace(/\s+/g, "");
}

function normalizePersonName_(value) {
  return String(value || "")
    .trim()
    .replace(/\s+/g, " ")
    .toLowerCase();
}

function escapeHtml(value) {
  return String(value || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function getHeaderIndex(headers, candidates) {
  const normalized = headers.map(h =>
    String(h).trim().toLowerCase()
  );

  for (const candidate of candidates) {
    const index = normalized.indexOf(
      candidate.toLowerCase()
    );

    if (index !== -1) return index;
  }

  return -1;
}

function getUrnSet_() {
  const ss = getSpreadsheet_();
  const sheet = ss.getSheetByName(CONFIG.SHEETS.ELIGIBLE);

  if (!sheet || sheet.getLastRow() < 1) {
    throw new Error("First_Year_URNs sheet is missing or empty.");
  }

  const values = sheet.getDataRange().getValues();
  const headers = values[0];

  let urnIndex = getHeaderIndex(headers, ["URN"]);

  // If there is no header, assume URNs are in column A.
  if (urnIndex === -1) urnIndex = 0;

  const urns = new Set();

  for (let i = 1; i < values.length; i++) {
    const urn = normalizeURN(values[i][urnIndex]);
    if (urn) urns.add(urn);
  }

  return urns;
}


// --------------------------------------------------
// FINAL LIST GENERATION
// --------------------------------------------------

function generateFinalList() {
  const ss = getSpreadsheet_();

  const responseSheet = ss.getSheetByName(
    CONFIG.SHEETS.RESPONSES
  );

  const eligibleSheet = ss.getSheetByName(
    CONFIG.SHEETS.ELIGIBLE
  );

  if (!responseSheet || !eligibleSheet) {
    throw new Error("Required source sheet is missing.");
  }

  const responseData = responseSheet.getDataRange().getValues();

  if (responseData.length < 2) {
    Logger.log("No registrations found.");
    return;
  }

  const responseHeaders = responseData[0];

  const urnIndex = getHeaderIndex(responseHeaders, ["URN"]);
  const nameIndex = getHeaderIndex(responseHeaders, ["Name", "Full Name"]);
  const emailIndex = getHeaderIndex(responseHeaders, ["Email", "Email Address"]);

  if ([urnIndex, nameIndex, emailIndex].includes(-1)) {
    throw new Error(
      "Could not find Name, Email, or URN in Form Responses 1."
    );
  }

  const eligibleURNs = getUrnSet_();

  const finalSheet =
    ss.getSheetByName(CONFIG.SHEETS.FINAL) ||
    ss.insertSheet(CONFIG.SHEETS.FINAL);

  const oldData = finalSheet.getDataRange().getValues();

  const oldHeaders = oldData.length ? oldData[0] : [];

  const oldUrnIndex = getHeaderIndex(oldHeaders, ["URN"]);
  const oldStatusIndex = getHeaderIndex(
    oldHeaders,
    ["QR_Email_Status"]
  );
  const oldSentAtIndex = getHeaderIndex(
    oldHeaders,
    ["QR_Email_Sent_At"]
  );
  const oldCheckInStatusIndex = getHeaderIndex(
    oldHeaders,
    [CHECKIN_STATUS_HEADER, "Checkin_Status", "Check_In_Status"]
  );
  const oldCheckInTimeIndex = getHeaderIndex(
    oldHeaders,
    [CHECKIN_TIME_HEADER, "Checkin_Time", "Check_In_Time"]
  );

  const previousStatus = new Map();

  if (oldData.length > 1 && oldUrnIndex !== -1) {
    for (let i = 1; i < oldData.length; i++) {
      const urn = normalizeURN(oldData[i][oldUrnIndex]);

      if (urn) {
        const rawCheckInStatus = oldCheckInStatusIndex !== -1
          ? String(oldData[i][oldCheckInStatusIndex] || "").trim().toUpperCase()
          : "";
        const preservedCheckInStatus = rawCheckInStatus === "DONE" ? "DONE" : "PENDING";
        const preservedCheckInTime =
          preservedCheckInStatus === "DONE" && oldCheckInTimeIndex !== -1
            ? oldData[i][oldCheckInTimeIndex]
            : "";

        previousStatus.set(urn, {
          status: oldStatusIndex !== -1
            ? oldData[i][oldStatusIndex]
            : "",
          sentAt: oldSentAtIndex !== -1
            ? oldData[i][oldSentAtIndex]
            : "",
          checkInStatus: preservedCheckInStatus,
          checkInTime: preservedCheckInTime
        });
      }
    }
  }

  const outputHeaders = [
    ...responseHeaders,
    "QR_Email_Status",
    "QR_Email_Sent_At",
    CHECKIN_STATUS_HEADER,
    CHECKIN_TIME_HEADER
  ];

  const output = [];
  const processedURNs = new Set();

  for (let i = 1; i < responseData.length; i++) {
    const row = responseData[i];

    const urn = normalizeURN(row[urnIndex]);

    if (!urn || !eligibleURNs.has(urn)) continue;
    if (processedURNs.has(urn)) continue;

    processedURNs.add(urn);

    const previous = previousStatus.get(urn) || {
      status: "",
      sentAt: "",
      checkInStatus: "PENDING",
      checkInTime: ""
    };

    output.push([
      ...row,
      previous.status,
      previous.sentAt,
      previous.checkInStatus,
      previous.checkInTime
    ]);
  }

  finalSheet.clearContents();

  finalSheet
    .getRange(1, 1, 1, outputHeaders.length)
    .setValues([outputHeaders]);

  if (output.length) {
    finalSheet
      .getRange(2, 1, output.length, outputHeaders.length)
      .setValues(output);
  }

  Logger.log("Eligible URNs: " + eligibleURNs.size);
  Logger.log("Eligible registrations: " + output.length);

  return output.length;
}


// --------------------------------------------------
// ECLIPSE EMAIL TEMPLATE
// --------------------------------------------------

function buildEclipseEmail(name, urn) {
  const safeName = escapeHtml(name);
  const safeURN = escapeHtml(urn);

  return `
  <div style="
    background:#080808;
    color:#ffffff;
    font-family:Arial,sans-serif;
    padding:30px 15px;
  ">
    <div style="
      max-width:600px;
      margin:auto;
      background:#111111;
      border:1px solid #b99545;
      border-radius:12px;
      overflow:hidden;
    ">

      <div style="text-align:center;padding:24px 20px 10px;">
        <h1 style="
          color:#d6b45c;
          letter-spacing:7px;
          font-size:30px;
          margin:0;
        ">ECLIPSE</h1>

        <p style="
          color:#d6b45c;
          letter-spacing:3px;
          font-size:12px;
        ">FRESHERS' NIGHT</p>
      </div>

      <img
        src="cid:eclipseBanner"
        alt="ECLIPSE Freshers' Night"
        style="width:100%;display:block;"
      />

      <div style="padding:25px;text-align:center;">
        <h2 style="color:#d6b45c;">You're Registered!</h2>

        <p style="color:#dddddd;">
          Hello <strong>${safeName}</strong>,
        </p>

        <p style="color:#cccccc;line-height:1.6;">
          Your registration for ECLIPSE — FRESHERS' NIGHT
          has been verified.
        </p>

        <div style="
          background:#1b1b1b;
          border:1px solid #80672f;
          border-radius:8px;
          padding:15px;
          margin:20px 0;
        ">
          <p style="color:#d6b45c;margin:5px;">
            NAME
          </p>
          <p style="margin:5px 0 15px;">
            ${safeName}
          </p>

          <p style="color:#d6b45c;margin:5px;">
            URN
          </p>
          <p style="margin:5px;">
            ${safeURN}
          </p>
        </div>

        <h3 style="color:#d6b45c;">
          YOUR ENTRY QR CODE
        </h3>

        <div style="
          background:#ffffff;
          display:inline-block;
          padding:12px;
          border-radius:8px;
        ">
          <img
            src="cid:ticketQR"
            alt="Your entry QR code"
            width="220"
            height="220"
            style="display:block;"
          />
        </div>

        <p style="
          color:#cccccc;
          font-size:13px;
          line-height:1.6;
          margin-top:20px;
        ">
          Please keep this QR code safe and present it
          at the entry verification desk.
        </p>

        <p style="
          color:#d6b45c;
          font-size:12px;
          letter-spacing:2px;
          margin-top:25px;
        ">
          SEE YOU AT ECLIPSE
        </p>
      </div>

      <div style="
        border-top:1px solid #333333;
        padding:15px;
        text-align:center;
        color:#777777;
        font-size:11px;
      ">
        ECLIPSE — FRESHERS' NIGHT
      </div>
    </div>
  </div>
  `;
}


// --------------------------------------------------
// SEND QR EMAIL TO ONE VERIFIED STUDENT
// --------------------------------------------------

function sendQrForVerifiedURN_(targetURN) {
  const lock = LockService.getScriptLock();

  if (!lock.tryLock(30000)) {
    Logger.log("Could not acquire script lock.");
    return "LOCKED";
  }

  try {
    const urn = normalizeURN(targetURN);

    if (!urn) return "INVALID_URN";

    const eligibleURNs = getUrnSet_();

    if (!eligibleURNs.has(urn)) {
      Logger.log("URN is not eligible: " + urn);
      return "NOT_ELIGIBLE";
    }

    const ss = getSpreadsheet_();
    const sheet = ss.getSheetByName(CONFIG.SHEETS.FINAL);

    if (!sheet || sheet.getLastRow() < 2) {
      return "NOT_FOUND";
    }

    const data = sheet.getDataRange().getValues();
    const headers = data[0];

    const urnIndex = getHeaderIndex(headers, ["URN"]);
    const nameIndex = getHeaderIndex(headers, ["Name", "Full Name"]);
    const emailIndex = getHeaderIndex(headers, ["Email", "Email Address"]);
    const statusIndex = getHeaderIndex(headers, ["QR_Email_Status"]);
    const sentAtIndex = getHeaderIndex(headers, ["QR_Email_Sent_At"]);

    if ([urnIndex, nameIndex, emailIndex, statusIndex, sentAtIndex].includes(-1)) {
      throw new Error("Required columns are missing from Final List.");
    }

    let rowIndex = -1;

    for (let i = 1; i < data.length; i++) {
      if (normalizeURN(data[i][urnIndex]) === urn) {
        rowIndex = i + 1;
        break;
      }
    }

    if (rowIndex === -1) return "NOT_FOUND";

    const row = data[rowIndex - 1];

    const name = String(row[nameIndex] || "").trim();
    const email = String(row[emailIndex] || "").trim();
    const status = String(row[statusIndex] || "").trim().toUpperCase();

    if (!name || !email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      Logger.log("Invalid student details for URN: " + urn);
      return "INVALID_DETAILS";
    }

    if (status === "SENT" || status === "SENDING") {
      return "SKIPPED";
    }

    if (status === "FAILED") {
      Logger.log("Failed record requires manual review: " + urn);
      return "FAILED_REVIEW";
    }

    if (MailApp.getRemainingDailyQuota() < 1) {
      Logger.log("Daily email quota exhausted.");
      return "QUOTA_EXHAUSTED";
    }

    // Mark before attempting the email to reduce duplicate sends.
    sheet.getRange(rowIndex, statusIndex + 1).setValue("SENDING");
    SpreadsheetApp.flush();

    try {
      const qrPayload = JSON.stringify({
        name: name,
        urn: urn
      });

      const qrURL =
        "https://api.qrserver.com/v1/create-qr-code/?" +
        "size=" + CONFIG.QR_SIZE + "x" + CONFIG.QR_SIZE +
        "&data=" + encodeURIComponent(qrPayload);

      const qrResponse = UrlFetchApp.fetch(qrURL, {
        muteHttpExceptions: true
      });

      if (qrResponse.getResponseCode() !== 200) {
        throw new Error("QR generation failed: " + qrResponse.getResponseCode());
      }

      const qrBlob = qrResponse.getBlob().setName("ECLIPSE_QR_" + urn + ".png");

      // Poster retrieval: use the verified Drive file ID.
      const bannerFile = DriveApp.getFileById(CONFIG.BANNER_FILE_ID);
      const bannerBlob = bannerFile.getBlob().setName("eclipse-banner");

      const htmlBody = buildEclipseEmail(name, urn);

      MailApp.sendEmail({
        to: email,
        subject: "Your ECLIPSE — FRESHERS' NIGHT Entry Pass",
        body:
          "Hello " + name +
          ", your ECLIPSE registration is verified. " +
          "Please find your QR entry pass attached.",
        htmlBody: htmlBody,
        inlineImages: {
          eclipseBanner: bannerBlob,
          ticketQR: qrBlob
        },
        attachments: [qrBlob],
        name: "ECLIPSE — FRESHERS' NIGHT"
      });

      sheet.getRange(rowIndex, statusIndex + 1).setValue("SENT");
      sheet.getRange(rowIndex, sentAtIndex + 1).setValue(new Date());

      SpreadsheetApp.flush();

      Logger.log("Email sent successfully to " + email);

      return "SENT";

    } catch (error) {
      sheet.getRange(rowIndex, statusIndex + 1).setValue("FAILED");
      SpreadsheetApp.flush();

      Logger.log("Email failed for " + urn + ": " + error.message);

      return "FAILED";
    }

  } finally {
    lock.releaseLock();
  }
}


// --------------------------------------------------
// GOOGLE FORM SUBMISSION TRIGGER
// --------------------------------------------------

function handleFormSubmit(e) {
  if (!e || !e.range) {
    Logger.log("This function must be called by a form-submit trigger.");
    return;
  }

  const sheet = e.range.getSheet();

  if (sheet.getName() !== CONFIG.SHEETS.RESPONSES) return;

  generateFinalList();

  const headers = sheet
    .getRange(1, 1, 1, sheet.getLastColumn())
    .getValues()[0];

  const urnIndex = getHeaderIndex(headers, ["URN"]);

  if (urnIndex === -1) {
    throw new Error("URN column not found.");
  }

  const submittedRow = e.range.getRow();

  const urn = sheet
    .getRange(submittedRow, urnIndex + 1)
    .getValue();

  sendQrForVerifiedURN_(urn);
}


// --------------------------------------------------
// FIRST YEAR WHITELIST EDIT TRIGGER
// --------------------------------------------------

function handleFirstYearEdit(e) {
  if (!e || !e.range) return;

  if (
    e.range.getSheet().getName() === CONFIG.SHEETS.ELIGIBLE
  ) {
    generateFinalList();
  }
}


// --------------------------------------------------
// BULK EMAIL SENDER
// --------------------------------------------------

function sendQrToAllVerifiedUsers() {
  const ss = getSpreadsheet_();
  const sheet = ss.getSheetByName(CONFIG.SHEETS.FINAL);

  if (!sheet || sheet.getLastRow() < 2) {
    Logger.log("Final List is empty.");
    return;
  }

  const data = sheet.getDataRange().getValues();
  const headers = data[0];

  const urnIndex = getHeaderIndex(headers, ["URN"]);
  const statusIndex = getHeaderIndex(headers, ["QR_Email_Status"]);

  if (urnIndex === -1 || statusIndex === -1) {
    throw new Error("Required columns are missing.");
  }

  let sent = 0;
  let skipped = 0;
  let failed = 0;

  const quota = MailApp.getRemainingDailyQuota();

  const limit = Math.min(
    CONFIG.MAX_EMAILS_PER_RUN,
    quota
  );

  if (limit < 1) {
    Logger.log("No remaining daily email quota.");
    return;
  }

  for (let i = 1; i < data.length; i++) {
    if (sent >= limit) break;

    const urn = data[i][urnIndex];
    const status = String(data[i][statusIndex] || "")
      .trim()
      .toUpperCase();

    if (!urn || ["SENT", "SENDING", "FAILED"].includes(status)) {
      skipped++;
      continue;
    }

    const result = sendQrForVerifiedURN_(urn);

    if (result === "SENT") {
      sent++;
    } else if (
      ["SKIPPED", "NOT_FOUND", "NOT_ELIGIBLE", "FAILED_REVIEW"].includes(result)
    ) {
      skipped++;
    } else {
      failed++;

      if (result === "QUOTA_EXHAUSTED") break;
    }
  }

  Logger.log("Bulk sending complete.");
  Logger.log("Sent: " + sent);
  Logger.log("Skipped: " + skipped);
  Logger.log("Failed: " + failed);
}


// --------------------------------------------------
// RECONCILE EXISTING REGISTRATIONS
// --------------------------------------------------

function processAllPendingEligibleUsers() {
  generateFinalList();
  sendQrToAllVerifiedUsers();
}


// --------------------------------------------------
// TEST ONE STUDENT
// --------------------------------------------------

function sendTestQrToOneUser() {
  const urn = normalizeURN(CONFIG.TEST_URN);

  if (!urn || urn === "REPLACE_WITH_REAL_URN") {
    throw new Error("Set CONFIG.TEST_URN to a real eligible URN first.");
  }

  const result = sendQrForVerifiedURN_(urn);

  Logger.log("Test result: " + result);
}


// --------------------------------------------------
// TRIGGER INSTALLATION
// --------------------------------------------------

function setupAutomationTriggers() {
  const ss = getSpreadsheet_();

  const existingTriggers = ScriptApp.getProjectTriggers();

  existingTriggers.forEach(trigger => {
    const handler = trigger.getHandlerFunction();

    if (
      handler === "handleFormSubmit" ||
      handler === "handleFirstYearEdit"
    ) {
      ScriptApp.deleteTrigger(trigger);
    }
  });

  ScriptApp.newTrigger("handleFormSubmit")
    .forSpreadsheet(ss)
    .onFormSubmit()
    .create();

  ScriptApp.newTrigger("handleFirstYearEdit")
    .forSpreadsheet(ss)
    .onEdit()
    .create();

  Logger.log("Automation triggers installed.");
}


// --------------------------------------------------
// MANUAL RECOVERY
// --------------------------------------------------

// Use only after inspecting the failed records.
// Pass the exact URN of the student you want to retry.
function resetFailedStudent(urn) {
  const targetURN = normalizeURN(urn);

  const sheet = getSpreadsheet_()
    .getSheetByName(CONFIG.SHEETS.FINAL);

  if (!sheet) throw new Error("Final List not found.");

  const data = sheet.getDataRange().getValues();
  const headers = data[0];

  const urnIndex = getHeaderIndex(headers, ["URN"]);
  const statusIndex = getHeaderIndex(headers, ["QR_Email_Status"]);

  if (urnIndex === -1 || statusIndex === -1) {
    throw new Error("Required columns are missing.");
  }

  for (let i = 1; i < data.length; i++) {
    if (normalizeURN(data[i][urnIndex]) === targetURN) {
      const status = String(data[i][statusIndex] || "")
        .trim()
        .toUpperCase();

      if (status !== "FAILED") {
        throw new Error("Only FAILED records can be reset.");
      }

      sheet.getRange(i + 1, statusIndex + 1).clearContent();

      Logger.log("Reset FAILED status for " + targetURN);
      return;
    }
  }

  throw new Error("URN not found in Final List.");
}


// --------------------------------------------------
// DASHBOARD & CHECK-IN WEB APP INTEGRATION
// --------------------------------------------------

function jsonResponse_(payload) {
  return ContentService
    .createTextOutput(JSON.stringify(payload))
    .setMimeType(ContentService.MimeType.JSON);
}

function timingSafeEqual_(a, b) {
  const strA = String(a || "");
  const strB = String(b || "");
  const maxLen = Math.max(strA.length, strB.length);
  let diff = strA.length ^ strB.length;

  for (let i = 0; i < maxLen; i++) {
    const charA = i < strA.length ? strA.charCodeAt(i) : 0;
    const charB = i < strB.length ? strB.charCodeAt(i) : 0;
    diff |= charA ^ charB;
  }

  return diff === 0 && strA.length > 0;
}

function serializeCellValue_(value) {
  if (value === null || value === undefined) {
    return "";
  }
  if (value instanceof Date) {
    return isNaN(value.getTime()) ? "" : value.toISOString();
  }
  return String(value).trim();
}

function formatSpreadsheetTimestamp_(value, timeZone) {
  if (!value) {
    return "";
  }
  const dateObj = value instanceof Date ? value : new Date(String(value));
  if (isNaN(dateObj.getTime())) {
    return String(value).trim();
  }
  return Utilities.formatDate(dateObj, timeZone || "UTC", "yyyy-MM-dd HH:mm:ss z");
}

function readSheetPayload_(ss, sheetName) {
  const sheet = ss.getSheetByName(sheetName);
  if (!sheet) {
    return {
      sheetName: sheetName,
      exists: false,
      headers: [],
      rowCount: 0,
      rows: []
    };
  }

  if (sheet.getLastRow() < 1 || sheet.getLastColumn() < 1) {
    return {
      sheetName: sheetName,
      exists: true,
      headers: [],
      rowCount: 0,
      rows: []
    };
  }

  const values = sheet.getDataRange().getValues();
  const headers = values[0].map(h => String(h || "").trim());
  const rows = [];

  for (let i = 1; i < values.length; i++) {
    const rawRow = values[i];
    const serialized = rawRow.map(serializeCellValue_);
    const hasContent = serialized.some(cell => cell !== "");

    if (!hasContent) continue;

    rows.push({
      rowNumber: i + 1,
      cells: serialized
    });
  }

  return {
    sheetName: sheetName,
    exists: true,
    headers: headers,
    rowCount: rows.length,
    rows: rows
  };
}

function ensureFinalListCheckInColumns_(finalSheet) {
  const lastRow = finalSheet.getLastRow();
  let lastCol = finalSheet.getLastColumn();
  if (lastRow < 1 || lastCol < 1) {
    throw new Error("Final List header row is missing.");
  }

  const headerRow = finalSheet.getRange(1, 1, 1, lastCol).getValues()[0];
  let statusColIndex = getHeaderIndex(headerRow, [
    CHECKIN_STATUS_HEADER,
    "Checkin_Status",
    "Check_In_Status"
  ]);
  let timeColIndex = getHeaderIndex(headerRow, [
    CHECKIN_TIME_HEADER,
    "Checkin_Time",
    "Check_In_Time"
  ]);

  if (statusColIndex === -1) {
    lastCol += 1;
    statusColIndex = lastCol - 1;
    finalSheet.getRange(1, lastCol).setValue(CHECKIN_STATUS_HEADER);

    if (lastRow > 1) {
      const defaults = [];
      for (let r = 2; r <= lastRow; r++) {
        defaults.push(["PENDING"]);
      }
      finalSheet.getRange(2, lastCol, lastRow - 1, 1).setValues(defaults);
    }
  } else if (lastRow > 1) {
    // Fill only blank status cells with PENDING; never overwrite DONE or other non-empty cells.
    const statusRange = finalSheet.getRange(2, statusColIndex + 1, lastRow - 1, 1);
    const statusValues = statusRange.getValues();
    let changed = false;

    for (let i = 0; i < statusValues.length; i++) {
      if (String(statusValues[i][0] || "").trim() === "") {
        statusValues[i][0] = "PENDING";
        changed = true;
      }
    }

    if (changed) {
      statusRange.setValues(statusValues);
    }
  }

  if (timeColIndex === -1) {
    lastCol += 1;
    timeColIndex = lastCol - 1;
    finalSheet.getRange(1, lastCol).setValue(CHECKIN_TIME_HEADER);
  }

  return {
    statusCol: statusColIndex + 1,
    timeCol: timeColIndex + 1
  };
}

function handleDashboardRead_() {
  const ss = getSpreadsheet_();
  if (!ss) {
    return {
      success: false,
      error: {
        code: "SPREADSHEET_NOT_FOUND",
        message: "Configured Google Spreadsheet could not be opened."
      }
    };
  }

  const finalList = readSheetPayload_(ss, CONFIG.SHEETS.FINAL);
  const teacherAttendance = readSheetPayload_(ss, CONFIG.SHEETS.TEACHER_ATTENDANCE);

  const missingSheets = [finalList, teacherAttendance]
    .filter(sheet => !sheet.exists)
    .map(sheet => sheet.sheetName);

  return {
    success: true,
    action: "dashboard_read",
    generatedAt: new Date().toISOString(),
    data: {
      finalList: finalList,
      teacherAttendance: teacherAttendance
    },
    meta: {
      missingSheets: missingSheets
    }
  };
}

function handleCheckIn_(payload) {
  const scannedName = typeof payload.name === "string" ? payload.name.trim() : "";
  const normalizedUrn = normalizeURN(typeof payload.urn === "string" ? payload.urn : "");

  if (!scannedName || !normalizedUrn) {
    return {
      success: false,
      error: {
        code: "INVALID_QR_PAYLOAD",
        message: "QR payload must include both a non-empty name and URN."
      }
    };
  }

  const lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) {
    return {
      success: false,
      error: {
        code: "LOCK_TIMEOUT",
        message: "Check-in queue is busy. Please retry."
      }
    };
  }

  try {
    const ss = getSpreadsheet_();
    if (!ss) {
      return {
        success: false,
        error: {
          code: "SPREADSHEET_NOT_FOUND",
          message: "Configured Google Spreadsheet could not be opened."
        }
      };
    }

    // Eligibility authority is strictly First_Year_URNs.
    const eligibleURNs = getUrnSet_();
    if (!eligibleURNs.has(normalizedUrn)) {
      return {
        success: false,
        error: {
          code: "NOT_ELIGIBLE",
          message: "URN is not present in First_Year_URNs.",
          details: {
            name: scannedName,
            urn: normalizedUrn
          }
        }
      };
    }

    const finalSheet = ss.getSheetByName(CONFIG.SHEETS.FINAL);
    if (!finalSheet || finalSheet.getLastRow() < 2) {
      return {
        success: false,
        error: {
          code: "REGISTRATION_NOT_FOUND",
          message: "No matching registration found in Final List.",
          details: {
            name: scannedName,
            urn: normalizedUrn
          }
        }
      };
    }

    const cols = ensureFinalListCheckInColumns_(finalSheet);
    const data = finalSheet.getDataRange().getValues();
    const headers = data[0];

    const urnIndex = getHeaderIndex(headers, ["URN"]);
    const nameIndex = getHeaderIndex(headers, ["Name", "Full Name"]);

    if (urnIndex === -1) {
      throw new Error("URN column is missing from Final List.");
    }

    let matchedRowNumber = -1;
    let matchedRow = null;

    for (let i = 1; i < data.length; i++) {
      if (normalizeURN(data[i][urnIndex]) === normalizedUrn) {
        matchedRowNumber = i + 1;
        matchedRow = data[i];
        break;
      }
    }

    if (matchedRowNumber === -1 || !matchedRow) {
      return {
        success: false,
        error: {
          code: "REGISTRATION_NOT_FOUND",
          message: "Eligible URN has no registration in Final List.",
          details: {
            name: scannedName,
            urn: normalizedUrn
          }
        }
      };
    }

    const registeredName = nameIndex !== -1
      ? String(matchedRow[nameIndex] || "").trim()
      : "";

    if (
      registeredName &&
      normalizePersonName_(registeredName) !== normalizePersonName_(scannedName)
    ) {
      return {
        success: false,
        error: {
          code: "NAME_MISMATCH",
          message: "Scanned QR name does not match the registered student name.",
          details: {
            name: scannedName,
            registeredName: registeredName,
            urn: normalizedUrn
          }
        }
      };
    }

    const currentStatus = String(matchedRow[cols.statusCol - 1] || "")
      .trim()
      .toUpperCase();
    const existingTimeVal = matchedRow[cols.timeCol - 1];
    const timeZone = ss.getSpreadsheetTimeZone() || "UTC";

    if (currentStatus === "DONE") {
      return {
        success: false,
        error: {
          code: "ALREADY_CHECKED_IN",
          message: "Entry was already recorded for this student.",
          details: {
            name: registeredName || scannedName,
            urn: normalizedUrn,
            checkInStatus: "DONE",
            checkInTime: serializeCellValue_(existingTimeVal),
            checkInTimeFormatted: formatSpreadsheetTimestamp_(existingTimeVal, timeZone)
          }
        }
      };
    }

    const checkInDate = new Date();
    const formattedTime = formatSpreadsheetTimestamp_(checkInDate, timeZone);

    // Targeted write to only the two check-in columns on the matched row.
    finalSheet.getRange(matchedRowNumber, cols.statusCol).setValue("DONE");
    finalSheet.getRange(matchedRowNumber, cols.timeCol).setValue(checkInDate);
    SpreadsheetApp.flush();

    return {
      success: true,
      action: "check_in",
      data: {
        status: "DONE",
        name: registeredName || scannedName,
        urn: normalizedUrn,
        checkInTime: checkInDate.toISOString(),
        checkInTimeFormatted: formattedTime,
        timeZone: timeZone
      }
    };
  } finally {
    lock.releaseLock();
  }
}

function doGet() {
  return jsonResponse_({
    success: false,
    error: {
      code: "METHOD_NOT_ALLOWED",
      message: "Use POST requests with JSON payload."
    }
  });
}

function doPost(e) {
  try {
    const configuredSecret = PropertiesService
      .getScriptProperties()
      .getProperty(DASHBOARD_SECRET_PROPERTY);

    if (!configuredSecret || !String(configuredSecret).trim()) {
      return jsonResponse_({
        success: false,
        error: {
          code: "CONFIG_ERROR",
          message: "Apps Script shared secret is not configured."
        }
      });
    }

    if (!e || !e.postData || !e.postData.contents) {
      return jsonResponse_({
        success: false,
        error: {
          code: "INVALID_REQUEST",
          message: "Missing JSON request body."
        }
      });
    }

    let payload;
    try {
      payload = JSON.parse(e.postData.contents);
    } catch (parseError) {
      return jsonResponse_({
        success: false,
        error: {
          code: "INVALID_JSON",
          message: "Malformed JSON request body."
        }
      });
    }

    if (!payload || typeof payload !== "object") {
      return jsonResponse_({
        success: false,
        error: {
          code: "INVALID_REQUEST",
          message: "Request body must be a JSON object."
        }
      });
    }

    if (!timingSafeEqual_(payload.secret, String(configuredSecret).trim())) {
      return jsonResponse_({
        success: false,
        error: {
          code: "UNAUTHORIZED",
          message: "Unauthorized dashboard request."
        }
      });
    }

    if (payload.action === "dashboard_read") {
      return jsonResponse_(handleDashboardRead_());
    }

    if (payload.action === "check_in") {
      return jsonResponse_(handleCheckIn_(payload));
    }

    return jsonResponse_({
      success: false,
      error: {
        code: "UNSUPPORTED_ACTION",
        message: "Unsupported dashboard action."
      }
    });
  } catch (error) {
    Logger.log("Dashboard endpoint error: " + error.message);
    return jsonResponse_({
      success: false,
      error: {
        code: "INTERNAL_ERROR",
        message: "Unable to process dashboard request."
      }
    });
  }
}
