/**
 * Setup.gs
 * Admin-only setup utilities run manually from the Apps Script Editor:
 * - initSchema(): creates all 5 sheets, headers, and Dashboard formulas
 * - seedDevData(): inserts generic Demo Data ONLY (safe for Open Source, DEV only)
 * - bootstrapDriveFolders(): creates Expense_Tracker/ folder tree inside Drive
 * - healthCheck(): validates Script Properties, sheets, headers, and Drive IDs
 */

/**
 * Creates missing sheets and sets canonical headers + Dashboard formulas.
 * Safe to re-run (does not overwrite existing rows in data sheets).
 */
function initSchema() {
  const ss = SheetRepository.getSpreadsheet();

  Object.keys(SHEET_HEADERS).forEach(function (sheetName) {
    let sheet = ss.getSheetByName(sheetName);
    if (!sheet) {
      sheet = ss.insertSheet(sheetName);
    }
    const headers = SHEET_HEADERS[sheetName];
    if (sheet.getLastRow() === 0) {
      sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
      sheet.getRange(1, 1, 1, headers.length).setFontWeight('bold').setBackground('#e8eef5');
      sheet.setFrozenRows(1);
    }
  });

  // Setup or refresh Dashboard sheet formulas (never stores raw transactions).
  let dash = ss.getSheetByName(SHEET_NAMES.DASHBOARD);
  if (!dash) {
    dash = ss.insertSheet(SHEET_NAMES.DASHBOARD);
  }
  dash.clear();

  const headerStyle = { bold: true, bg: '#1e293b', fg: '#ffffff' };

  // KPI block
  dash.getRange('A1:B1').setValues([['สรุปผลรวม (เฉพาะ CONFIRMED)', 'จำนวนเงิน (บาท)']]);
  dash.getRange('A1:B1').setFontWeight('bold').setBackground(headerStyle.bg).setFontColor(headerStyle.fg);
  dash.getRange('A2:B5').setValues([
    ['รายรับรวม (INCOME)', '=SUMIFS(Transactions!F:F, Transactions!E:E, "INCOME", Transactions!P:P, "CONFIRMED")'],
    ['รายจ่ายรวม (EXPENSE)', '=SUMIFS(Transactions!F:F, Transactions!E:E, "EXPENSE", Transactions!P:P, "CONFIRMED")'],
    ['คงเหลือสุทธิ (NET)', '=B2-B3'],
    ['รายการรอตรวจสอบ (PENDING)', '=COUNTIF(Transactions!P:P, "PENDING")']
  ]);
  dash.getRange('B2:B4').setNumberFormat('#,##0.00');

  // Account & Cash Wallet Balances block (Blueprint Section 7.1)
  dash.getRange('A7:H7').setValues([[
    'account_id', 'account_name', 'type', 'initial_balance',
    'in_income', 'in_transfer', 'out_expense', 'balance'
  ]]);
  dash.getRange('A7:H7').setFontWeight('bold').setBackground(headerStyle.bg).setFontColor(headerStyle.fg);

  const accountRows = [];
  for (let r = 2; r <= 31; r++) {
    const rowIdx = r + 6; // writes to Dashboard rows 8..37
    accountRows.push([
      '=IF(Accounts!A' + r + '="","",Accounts!A' + r + ')',
      '=IF(A' + rowIdx + '="","",Accounts!B' + r + ')',
      '=IF(A' + rowIdx + '="","",Accounts!C' + r + ')',
      '=IF(A' + rowIdx + '="","",N(Accounts!E' + r + '))',
      '=IF(A' + rowIdx + '="","",SUMIFS(Transactions!F:F,Transactions!E:E,"INCOME",Transactions!H:H,A' + rowIdx + ',Transactions!P:P,"CONFIRMED"))',
      '=IF(A' + rowIdx + '="","",SUMIFS(Transactions!F:F,Transactions!E:E,"TRANSFER",Transactions!H:H,A' + rowIdx + ',Transactions!P:P,"CONFIRMED"))',
      '=IF(A' + rowIdx + '="","",SUMIFS(Transactions!F:F,Transactions!E:E,"EXPENSE",Transactions!G:G,A' + rowIdx + ',Transactions!P:P,"CONFIRMED")+SUMIFS(Transactions!F:F,Transactions!E:E,"TRANSFER",Transactions!G:G,A' + rowIdx + ',Transactions!P:P,"CONFIRMED"))',
      '=IF(A' + rowIdx + '="","",D' + rowIdx + '+E' + rowIdx + '+F' + rowIdx + '-G' + rowIdx + ')'
    ]);
  }
  dash.getRange(8, 1, accountRows.length, 8).setValues(accountRows);
  dash.getRange('D8:H37').setNumberFormat('#,##0.00');

  // Category & Member QUERY summary
  dash.getRange('J1:M1').setValues([['สรุปรายจ่ายแยกตามหมวดหมู่ (CONFIRMED)', '', '', '']]);
  dash.getRange('J1:M1').setFontWeight('bold').setBackground(headerStyle.bg).setFontColor(headerStyle.fg);
  dash.getRange('J2').setFormula(
    '=IFERROR(QUERY(Transactions!A:R, "select I, sum(F) where E = \'EXPENSE\' and P = \'CONFIRMED\' group by I label I \'category_id\', sum(F) \'total_expense\'", 1), "ยังไม่มีข้อมูล")'
  );

  dash.getRange('J18:M18').setValues([['สรุปรายรับ-รายจ่ายแยกตามสมาชิก (CONFIRMED)', '', '', '']]);
  dash.getRange('J18:M18').setFontWeight('bold').setBackground(headerStyle.bg).setFontColor(headerStyle.fg);
  dash.getRange('J19').setFormula(
    '=IFERROR(QUERY(Transactions!A:R, "select D, E, sum(F) where P = \'CONFIRMED\' and (E = \'INCOME\' or E = \'EXPENSE\') group by D, E label D \'user_id\', E \'type\', sum(F) \'total\'", 1), "ยังไม่มีข้อมูล")'
  );

  dash.autoResizeColumns(1, 13);
  logEvent_('Setup', 'initSchema_done', { spreadsheetId: ss.getId() });
}

/**
 * Inserts generic Open-Source-safe demo data into DEV sheets.
 * Refuses to run when ENV is PROD or when sheets already have data.
 * Replace display names and line_user_id directly inside your private Google Sheet.
 */
function seedDevData() {
  const cfg = getConfig();
  if (cfg.env === 'PROD') {
    throw new Error('seedDevData() is disabled when ENV = PROD.');
  }

  initSchema();

  if (SheetRepository.getAllRows(SHEET_NAMES.USERS).length === 0) {
    [
      { user_id: 'U01', line_user_id: '', display_name: 'Demo User 1', role: USER_ROLE.ADMIN, status: RECORD_STATUS.ACTIVE },
      { user_id: 'U02', line_user_id: '', display_name: 'Demo User 2', role: USER_ROLE.MEMBER, status: RECORD_STATUS.ACTIVE }
    ].forEach(function (u) { SheetRepository.appendRecord(SHEET_NAMES.USERS, u); });
  }

  if (SheetRepository.getAllRows(SHEET_NAMES.ACCOUNTS).length === 0) {
    [
      { account_id: 'ACC-BANK-01', account_name: 'Demo Bank U01', account_type: ACCOUNT_TYPE.BANK, owner_user_id: 'U01', initial_balance: 10000, status: RECORD_STATUS.ACTIVE },
      { account_id: 'ACC-CASH-U01', account_name: 'Cash Wallet U01', account_type: ACCOUNT_TYPE.CASH, owner_user_id: 'U01', initial_balance: 0, status: RECORD_STATUS.ACTIVE },
      { account_id: 'ACC-CASH-U02', account_name: 'Cash Wallet U02', account_type: ACCOUNT_TYPE.CASH, owner_user_id: 'U02', initial_balance: 0, status: RECORD_STATUS.ACTIVE }
    ].forEach(function (a) { SheetRepository.appendRecord(SHEET_NAMES.ACCOUNTS, a); });
  }

  if (SheetRepository.getAllRows(SHEET_NAMES.CATEGORIES).length === 0) {
    [
      { category_id: 'CAT-INC-01', type: TXN_TYPE.INCOME, category_name: 'เงินเดือน', budget_limit: '', status: RECORD_STATUS.ACTIVE },
      { category_id: 'CAT-EXP-01', type: TXN_TYPE.EXPENSE, category_name: 'ค่าอาหาร', budget_limit: 8000, status: RECORD_STATUS.ACTIVE },
      { category_id: 'CAT-EXP-02', type: TXN_TYPE.EXPENSE, category_name: 'ค่าน้ำมัน', budget_limit: 3000, status: RECORD_STATUS.ACTIVE },
      { category_id: 'CAT-EXP-03', type: TXN_TYPE.EXPENSE, category_name: 'ของใช้ในบ้าน', budget_limit: 3000, status: RECORD_STATUS.ACTIVE },
      { category_id: 'CAT-TRF-01', type: TXN_TYPE.TRANSFER, category_name: 'กดเงินสด', budget_limit: '', status: RECORD_STATUS.ACTIVE }
    ].forEach(function (c) { SheetRepository.appendRecord(SHEET_NAMES.CATEGORIES, c); });
  }

  logEvent_('Setup', 'seedDevData_done', {});
}

/**
 * Helper to create the canonical Expense_Tracker/ folder tree on Google Drive.
 * Enforces Project Folder Isolation: everything is created strictly inside Expense_Tracker/.
 * Does not duplicate existing folders with the same name.
 * @returns {Object} Map of created/found Folder IDs to paste into Script Properties.
 */
function bootstrapDriveFolders() {
  function getOrCreate(parent, name) {
    const it = parent ? parent.getFoldersByName(name) : DriveApp.getFoldersByName(name);
    if (it.hasNext()) return it.next();
    return parent ? parent.createFolder(name) : DriveApp.createFolder(name);
  }

  const root = getOrCreate(null, 'Expense_Tracker');
  const docs = getOrCreate(root, 'docs');
  const docsPrivate = getOrCreate(docs, 'private');
  const config = getOrCreate(root, 'config');
  const prod = getOrCreate(root, 'prod');
  const prodSlips = getOrCreate(prod, 'Slips');
  const prodBackups = getOrCreate(prod, 'Backups');
  const dev = getOrCreate(root, 'dev');
  const devSlipsTest = getOrCreate(dev, 'Slips_Test');
  const devReview = getOrCreate(devSlipsTest, '_Review_Needed');
  const devSamples = getOrCreate(dev, 'Sample_Slips');
  const archive = getOrCreate(root, 'archive');

  const result = {
    ROOT_FOLDER_ID: root.getId(),
    DOCS_FOLDER_ID: docs.getId(),
    DOCS_PRIVATE_FOLDER_ID: docsPrivate.getId(),
    CONFIG_FOLDER_ID: config.getId(),
    PROD_SLIPS_ROOT_FOLDER_ID: prodSlips.getId(),
    PROD_BACKUP_FOLDER_ID: prodBackups.getId(),
    DEV_SLIPS_ROOT_FOLDER_ID: devSlipsTest.getId(),
    DEV_REVIEW_FOLDER_ID: devReview.getId(),
    DEV_SAMPLE_SLIPS_FOLDER_ID: devSamples.getId(),
    ARCHIVE_FOLDER_ID: archive.getId()
  };

  console.log(JSON.stringify(result, null, 2));
  return result;
}

/**
 * Verifies Script Properties, Sheet headers, and Drive folder accessibility.
 * @returns {Object}
 */
function healthCheck() {
  const cfg = getConfig();
  const report = {
    ok: true,
    version: APP_VERSION,
    env: cfg.env,
    checks: []
  };

  function check(label, fn) {
    try {
      const detail = fn();
      report.checks.push({ label: label, ok: true, detail: detail || 'OK' });
    } catch (err) {
      report.ok = false;
      report.checks.push({ label: label, ok: false, detail: err && err.message ? err.message : String(err) });
    }
  }

  check('Spreadsheet access', function () {
    return SheetRepository.getSpreadsheet().getName();
  });

  Object.keys(SHEET_HEADERS).forEach(function (sheetName) {
    check('Sheet headers: ' + sheetName, function () {
      const sheet = SheetRepository.getSheet(sheetName);
      const actual = SheetRepository.getHeaders(sheet);
      const expected = SHEET_HEADERS[sheetName];
      const missing = expected.filter(function (h) { return actual.indexOf(h) === -1; });
      if (missing.length > 0) throw new Error('Missing headers: ' + missing.join(', '));
      return actual.length + ' columns';
    });
  });

  check('Dashboard sheet exists', function () {
    return SheetRepository.getSheet(SHEET_NAMES.DASHBOARD).getName();
  });

  check('SLIPS_ROOT_FOLDER_ID access', function () {
    if (!cfg.slipsRootFolderId) throw new Error('Not set');
    return DriveApp.getFolderById(cfg.slipsRootFolderId).getName();
  });

  check('REVIEW_FOLDER_ID access', function () {
    if (!cfg.reviewFolderId) throw new Error('Not set (optional; falls back to _Review_Needed)');
    return DriveApp.getFolderById(cfg.reviewFolderId).getName();
  });

  console.log(JSON.stringify(report, null, 2));
  return report;
}
