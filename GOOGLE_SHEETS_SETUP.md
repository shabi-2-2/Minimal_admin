# ECLIPSE Admin — Google Sheets & Apps Script Setup Guide

This guide explains how to extend your existing ECLIPSE Google Apps Script project with the read-only Phase 3 dashboard endpoint, deploy it as a Web App, and connect it securely to the Next.js admin portal.

---

## 1. Apps Script Configuration

1. Open your Google Spreadsheet containing the ECLIPSE tabs:
   - `Form Responses 1`
   - `First_Year_URNs`
   - `Final List`
   - `Teacher_Attendance` *(optional in Phase 3; handled gracefully if missing or empty)*
   - `Event_Checkins` *(optional in Phase 3; handled gracefully if missing or empty)*
2. Open **Extensions → Apps Script**.
3. Copy the updated script from [`apps-script/Code.gs`](./apps-script/Code.gs) into your `Code.gs` file.
   - All existing QR generation, `generateFinalList`, email sending, and installable triggers (`handleFormSubmit`, `handleFirstYearEdit`, `setupAutomationTriggers`) are preserved unchanged.
   - Only a single `doPost(e)` and a single `doGet()` handler are added at the bottom of the script.
4. If your script is **not** bound to the spreadsheet (standalone script), set `SPREADSHEET_ID` either in `CONFIG.SPREADSHEET_ID` or in Script Properties (see Step 2). If it is bound to the spreadsheet, leave `CONFIG.SPREADSHEET_ID` blank (`""`).

---

## 2. Script Properties Setup (Shared Secret)

Generate a strong random shared secret locally (at least 32 characters):

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Store this secret in Apps Script:

1. In the Apps Script editor, click **Project Settings** (gear icon on the left sidebar).
2. Scroll down to **Script Properties** and click **Add script property**.
3. Set:
   - **Property**: `DASHBOARD_SHARED_SECRET`
   - **Value**: `<your-generated-64-char-hex-secret>`
4. *(Standalone scripts only)* Add another property:
   - **Property**: `SPREADSHEET_ID`
   - **Value**: `<your-google-spreadsheet-id>`
5. Click **Save script properties**.

> **Important:** Never hardcode `DASHBOARD_SHARED_SECRET` in `Code.gs` or expose it in client code or logs.

---

## 3. Web App Deployment Instructions

1. In the Apps Script editor, click **Deploy → New deployment**.
2. Click the gear icon next to **Select type** and choose **Web app**.
3. Configure the deployment:
   - **Description**: `ECLIPSE Admin Dashboard Read API (Phase 3)`
   - **Execute as**: **Me** *(your Google account that owns the spreadsheet)*
   - **Who has access**: **Anyone** *(required so Next.js server `fetch()` can call the `/exec` URL without a Google OAuth user prompt; security is enforced via `DASHBOARD_SHARED_SECRET` in the POST body)*
4. Click **Deploy**.
5. Copy the resulting **Web app URL** (ends with `/exec`).

---

## 4. Required Execution Permissions

When deploying for the first time, Google prompts you to authorize the script under your account:
- Review the scopes required by your existing script (`SpreadsheetApp`, `MailApp`, `DriveApp`, `UrlFetchApp`, `ScriptApp`).
- If you see an *"App isn't verified"* screen for a personal Gmail/Workspace project, click **Advanced → Go to <Project Name> (unsafe)** and allow access.
- Ensure the account selected under **Execute as: Me** has **Editor** access to the ECLIPSE Google Spreadsheet (needed by existing triggers and sheet reads).

---

## 5. Configure Next.js Environment Variables

Add the Web App URL and the exact same shared secret to `.env.local`:

```env
GOOGLE_APPS_SCRIPT_URL=https://script.google.com/macros/s/YOUR_DEPLOYMENT_ID/exec
GOOGLE_APPS_SCRIPT_SECRET=<same-secret-as-DASHBOARD_SHARED_SECRET>
```

Keep all existing authentication variables (`SESSION_SECRET`, `ADMIN_1_*`, `ADMIN_2_*`, `ADMIN_3_*`) configured in `.env.local`. Never prefix `GOOGLE_APPS_SCRIPT_SECRET` with `NEXT_PUBLIC_`.

*(Optional)* Update the central spreadsheet shortcut URLs in `src/lib/google-sheets-config.ts` by replacing `PLACEHOLDER_SPREADSHEET_ID` and tab `gid` values with your actual spreadsheet link.

---

## 6. Test the Integration

### A. Test Apps Script Directly (Optional)

Valid request:

```bash
curl -sS -L -X POST "$GOOGLE_APPS_SCRIPT_URL" \
  -H "Content-Type: application/json" \
  -d "{\"action\":\"dashboard_read\",\"secret\":\"$GOOGLE_APPS_SCRIPT_SECRET\"}"
```

Invalid secret (should return `"success":false` with `"code":"UNAUTHORIZED"`):

```bash
curl -sS -L -X POST "$GOOGLE_APPS_SCRIPT_URL" \
  -H "Content-Type: application/json" \
  -d '{"action":"dashboard_read","secret":"wrong-secret"}'
```

### B. Test Through Next.js

1. Start the dev server:
   ```bash
   npm run dev
   ```
2. Verify unauthenticated API protection (should return HTTP `401`):
   ```bash
   curl -i http://localhost:3000/api/dashboard
   ```
3. Sign in at `http://localhost:3000/login` with a configured admin account.
4. Visit `/dashboard`, `/dashboard/registrations`, `/dashboard/teacher-attendance`, and `/dashboard/check-ins` and confirm live `Final List` counts and records appear.

---

## 7. Redeploy a New Apps Script Version

Whenever you edit `Code.gs`, the existing `/exec` URL **continues running the previous snapshot** unless you publish a new version:

1. Save your changes in the Apps Script editor (`Cmd+S` / `Ctrl+S`).
2. Click **Deploy → Manage deployments**.
3. Click the **Edit** (pencil) icon on your active Web App deployment.
4. Under **Version**, select **New version**.
5. Click **Deploy**.

This keeps the exact same `GOOGLE_APPS_SCRIPT_URL` while activating your latest code.

---

## 8. Troubleshooting Common Errors

| Symptom / Error | Likely Cause | Fix |
| --- | --- | --- |
| `401` / HTML Google sign-in page returned instead of JSON | Web App **Who has access** was set to *Only myself* instead of *Anyone* | Redeploy with **Who has access: Anyone** and **Execute as: Me** |
| `CONFIG_ERROR: Apps Script shared secret is not configured` | `DASHBOARD_SHARED_SECRET` is missing in Apps Script **Script Properties** | Add `DASHBOARD_SHARED_SECRET` in **Project Settings → Script Properties** |
| `UNAUTHORIZED` from Apps Script | `GOOGLE_APPS_SCRIPT_SECRET` in `.env.local` does not match `DASHBOARD_SHARED_SECRET` | Verify both values match with no extra whitespace, then restart `npm run dev` |
| `MALFORMED_RESPONSE` / HTML error page from Google | Script threw an unhandled permission/syntax error or wrong URL (`/dev` instead of `/exec`) | Check `GOOGLE_APPS_SCRIPT_URL` ends in `/exec` and review **Executions** logs in Apps Script |
| Changes to `Code.gs` don't take effect | Saved script without creating a new deployment version | Use **Deploy → Manage deployments → Edit → New version → Deploy** |
| `Missing tab` badge for `Teacher_Attendance` or `Event_Checkins` | Those tabs do not exist in the spreadsheet yet | Expected in Phase 3; create the tabs when ready for Phases 4 & 5 |
