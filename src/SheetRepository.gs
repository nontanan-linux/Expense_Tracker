/**
 * SheetRepository.gs
 * Data-access layer for Google Sheets using dynamic header-name mapping.
 * Ensures all returned objects contain JSON-safe values for google.script.run.
 */

const SheetRepository = (function () {
  /**
   * Opens the configured spreadsheet.
   * Uses SPREADSHEET_ID from Script Properties; falls back to active sheet
   * only when container-bound and SPREADSHEET_ID is not yet configured.
   * @returns {GoogleAppsScript.Spreadsheet.Spreadsheet}
   */
  function getSpreadsheet() {
    const cfg = getConfig();
    if (cfg.spreadsheetId) {
      return SpreadsheetApp.openById(cfg.spreadsheetId);
    }
    const active = SpreadsheetApp.getActiveSpreadsheet();
    if (active) return active;
    throw new Error('SPREADSHEET_ID is not configured in Script Properties.');
  }

  /**
   * Returns a sheet by name or throws a descriptive error.
   * @param {string} sheetName
   * @returns {GoogleAppsScript.Spreadsheet.Sheet}
   */
  function getSheet(sheetName) {
    const sheet = getSpreadsheet().getSheetByName(sheetName);
    if (!sheet) {
      throw new Error('Sheet not found: "' + sheetName + '". Run initSchema() first.');
    }
    return sheet;
  }

  /**
   * Converts a raw spreadsheet cell value to a JSON-safe primitive.
   * @param {string} header
   * @param {*} cell
   * @returns {*}
   */
  function normalizeCell_(header, cell) {
    if (cell === null || cell === undefined) return '';
    if (cell instanceof Date) {
      if (header === 'txn_date') return formatDateYmd_(cell);
      return formatDateTime_(cell);
    }
    if (header === 'amount' || header === 'initial_balance' || header === 'budget_limit') {
      if (cell === '') return '';
      const n = Number(cell);
      return Number.isFinite(n) ? Math.round(n * 100) / 100 : 0;
    }
    return cell;
  }

  /**
   * Reads header row of a sheet.
   * @param {GoogleAppsScript.Spreadsheet.Sheet} sheet
   * @returns {string[]}
   */
  function getHeaders(sheet) {
    const lastCol = sheet.getLastColumn();
    if (lastCol === 0) return [];
    return sheet.getRange(1, 1, 1, lastCol).getValues()[0].map(function (h) {
      return String(h || '').trim();
    });
  }

  /**
   * Reads all data rows of a sheet as plain JSON-safe objects.
   * Adds internal `_rowNumber` (1-indexed sheet row) for update helpers.
   * @param {string} sheetName
   * @param {boolean=} includeRowNumber
   * @returns {Object[]}
   */
  function getAllRows(sheetName, includeRowNumber) {
    const sheet = getSheet(sheetName);
    const lastRow = sheet.getLastRow();
    const lastCol = sheet.getLastColumn();
    if (lastRow < 2 || lastCol === 0) return [];

    const values = sheet.getRange(1, 1, lastRow, lastCol).getValues();
    const headers = values[0].map(function (h) { return String(h || '').trim(); });
    const rows = [];

    for (let i = 1; i < values.length; i++) {
      const rowValues = values[i];
      const isEmpty = rowValues.every(function (v) { return v === '' || v === null || v === undefined; });
      if (isEmpty) continue;

      const obj = {};
      for (let c = 0; c < headers.length; c++) {
        const key = headers[c];
        if (!key) continue;
        obj[key] = normalizeCell_(key, rowValues[c]);
      }
      if (includeRowNumber) obj._rowNumber = i + 1;
      rows.push(obj);
    }
    return rows;
  }

  /**
   * Finds a single record by primary key value.
   * @param {string} sheetName
   * @param {string} pkField
   * @param {string} pkValue
   * @param {boolean=} includeRowNumber
   * @returns {Object|null}
   */
  function findById(sheetName, pkField, pkValue, includeRowNumber) {
    const target = String(pkValue || '').trim();
    if (!target) return null;
    const rows = getAllRows(sheetName, includeRowNumber);
    for (let i = 0; i < rows.length; i++) {
      if (String(rows[i][pkField] || '').trim() === target) {
        return rows[i];
      }
    }
    return null;
  }

  /**
   * Appends a record object to the target sheet using header alignment.
   * @param {string} sheetName
   * @param {Object} record
   * @returns {Object} The appended record (without formulas/internal flags).
   */
  function appendRecord(sheetName, record) {
    const sheet = getSheet(sheetName);
    const headers = getHeaders(sheet);
    if (headers.length === 0) {
      throw new Error('Sheet "' + sheetName + '" has no header row.');
    }

    const row = headers.map(function (key) {
      const val = record[key];
      return val === undefined || val === null ? '' : val;
    });

    sheet.appendRow(row);

    // Format key date/text columns consistently to avoid auto-casting IDs.
    const rowNum = sheet.getLastRow();
    const textCols = ['txn_id', 'user_id', 'line_user_id', 'account_id', 'from_account_id', 'to_account_id', 'category_id', 'slip_ref_id', 'slip_file_id', 'recorded_by_user_id'];
    headers.forEach(function (h, idx) {
      if (h === 'txn_date') {
        sheet.getRange(rowNum, idx + 1).setNumberFormat('yyyy-mm-dd');
      } else if (textCols.indexOf(h) !== -1) {
        sheet.getRange(rowNum, idx + 1).setNumberFormat('@');
      }
    });

    return sanitizeForClient_(record);
  }

  /**
   * Updates an existing record matched by primary key.
   * @param {string} sheetName
   * @param {string} pkField
   * @param {string} pkValue
   * @param {Object} patch
   * @returns {Object} Updated record.
   */
  function updateById(sheetName, pkField, pkValue, patch) {
    const sheet = getSheet(sheetName);
    const headers = getHeaders(sheet);
    const existing = findById(sheetName, pkField, pkValue, true);
    if (!existing) {
      throw new Error('Record not found in "' + sheetName + '": ' + pkValue);
    }

    const rowNum = existing._rowNumber;
    const updated = Object.assign({}, existing);
    delete updated._rowNumber;

    Object.keys(patch).forEach(function (key) {
      if (key === pkField || key === '_rowNumber') return;
      if (headers.indexOf(key) !== -1) {
        updated[key] = patch[key] === undefined || patch[key] === null ? '' : patch[key];
      }
    });

    const rowValues = headers.map(function (key) {
      return updated[key] === undefined || updated[key] === null ? '' : updated[key];
    });
    sheet.getRange(rowNum, 1, 1, headers.length).setValues([rowValues]);

    return sanitizeForClient_(updated);
  }

  /**
   * Strips internal fields so objects serialize cleanly to the Web App.
   * @param {Object} obj
   * @returns {Object}
   */
  function sanitizeForClient_(obj) {
    const clean = {};
    Object.keys(obj).forEach(function (k) {
      if (k.charAt(0) === '_') return;
      clean[k] = obj[k] instanceof Date ? formatDateTime_(obj[k]) : obj[k];
    });
    return clean;
  }

  return {
    getSpreadsheet: getSpreadsheet,
    getSheet: getSheet,
    getHeaders: getHeaders,
    getAllRows: getAllRows,
    findById: findById,
    appendRecord: appendRecord,
    updateById: updateById
  };
})();
