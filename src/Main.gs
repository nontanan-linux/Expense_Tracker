/**
 * Main.gs
 * Entry points for Web App (doGet), LINE Webhook stub (doPost - live in v0.2.0),
 * and google.script.run API wrappers.
 */

/**
 * Serves the responsive Web App UI.
 * @returns {GoogleAppsScript.HTML.HtmlOutput}
 */
function doGet() {
  const cfg = getConfig();
  const template = HtmlService.createTemplateFromFile('Index');
  template.appEnv = cfg.env;
  template.appVersion = APP_VERSION;
  template.pinRequired = AuthGuard.isPinEnabled();

  return template
    .evaluate()
    .setTitle('Expense Tracker' + (cfg.env !== 'PROD' ? ' [' + cfg.env + ']' : ''))
    .addMetaTag('viewport', 'width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no');
}

/**
 * Includes partial HTML files (Styles.html, Scripts.html) inside Index.html.
 * @param {string} filename
 * @returns {string}
 */
function include(filename) {
  return HtmlService.createHtmlOutputFromFile(filename).getContent();
}

/**
 * Placeholder LINE OA Webhook endpoint (live handler planned for v0.2.0).
 * Always returns HTTP 200 JSON without leaking internal configuration.
 * @param {Object} e
 * @returns {GoogleAppsScript.Content.TextOutput}
 */
function doPost(e) {
  logEvent_('Main.doPost', 'webhook_stub_received', {
    hasPostData: Boolean(e && e.postData && e.postData.contents)
  });
  return ContentService
    .createTextOutput(JSON.stringify({ ok: true, message: 'LINE webhook handler will be enabled in v0.2.0' }))
    .setMimeType(ContentService.MimeType.JSON);
}

/**
 * Wraps API handlers to return a uniform { ok, data | error } envelope.
 * @param {Function} fn
 * @returns {Object}
 */
function handleApi_(fn) {
  try {
    return { ok: true, data: fn() };
  } catch (err) {
    const message = err && err.message ? err.message : String(err);
    logEvent_('API', 'error', { message: message });
    return { ok: false, error: message };
  }
}

/**
 * Verifies Web App PIN before loading workspace data.
 * @param {string} pin
 * @returns {Object}
 */
function apiVerifyPin(pin) {
  return handleApi_(function () {
    const valid = AuthGuard.verifyWebPin(pin);
    return { valid: valid, pinRequired: AuthGuard.isPinEnabled() };
  });
}

/**
 * Loads initial master data, environment flags, and pending count.
 * @param {Object=} auth { pin }
 * @returns {Object}
 */
function apiBootstrap(auth) {
  return handleApi_(function () {
    AuthGuard.requireWebSession(auth);
    const cfg = getConfig();
    const users = SheetRepository.getAllRows(SHEET_NAMES.USERS).filter(function (u) {
      return String(u.status || '').toUpperCase() === RECORD_STATUS.ACTIVE;
    });
    const accounts = SheetRepository.getAllRows(SHEET_NAMES.ACCOUNTS).filter(function (a) {
      return String(a.status || '').toUpperCase() === RECORD_STATUS.ACTIVE;
    });
    const categories = SheetRepository.getAllRows(SHEET_NAMES.CATEGORIES).filter(function (c) {
      return String(c.status || '').toUpperCase() === RECORD_STATUS.ACTIVE;
    });
    const pending = TransactionService.listTransactions({ status: TXN_STATUS.PENDING, limit: 500 });

    return {
      version: APP_VERSION,
      env: cfg.env,
      today: formatDateYmd_(new Date()),
      currentMonth: formatDateYmd_(new Date()).slice(0, 7),
      assetAccessMode: cfg.assetAccessMode,
      assetDownloadAllowed: cfg.assetDownloadAllowed,
      pinRequired: AuthGuard.isPinEnabled(),
      pendingCount: pending.length,
      users: users,
      accounts: accounts,
      categories: categories
    };
  });
}

/**
 * Creates a new transaction (CONFIRMED or Quick Drop PENDING).
 * @param {Object} auth { pin, userId }
 * @param {Object} payload
 * @returns {Object}
 */
function apiCreateTransaction(auth, payload) {
  return handleApi_(function () {
    const session = AuthGuard.requireWebSession(auth);
    const actorId = session.user ? session.user.user_id : (payload && payload.user_id);
    return TransactionService.createTransaction(payload || {}, actorId);
  });
}

/**
 * Confirms a PENDING transaction with updated details.
 * @param {Object} auth { pin, userId }
 * @param {string} txnId
 * @param {Object} updates
 * @returns {Object}
 */
function apiConfirmPending(auth, txnId, updates) {
  return handleApi_(function () {
    AuthGuard.requireWebSession(auth);
    return TransactionService.confirmPendingTransaction(txnId, updates || {});
  });
}

/**
 * Updates an existing transaction.
 * @param {Object} auth { pin, userId }
 * @param {string} txnId
 * @param {Object} updates
 * @returns {Object}
 */
function apiUpdateTransaction(auth, txnId, updates) {
  return handleApi_(function () {
    AuthGuard.requireWebSession(auth);
    return TransactionService.updateTransaction(txnId, updates || {});
  });
}

/**
 * Soft-deletes a transaction (sets status = DELETED).
 * @param {Object} auth { pin, userId }
 * @param {string} txnId
 * @returns {Object}
 */
function apiSoftDelete(auth, txnId) {
  return handleApi_(function () {
    AuthGuard.requireWebSession(auth);
    return TransactionService.softDeleteTransaction(txnId);
  });
}

/**
 * Lists transactions with optional filters.
 * @param {Object} auth { pin }
 * @param {Object=} filters
 * @returns {Object}
 */
function apiGetTransactions(auth, filters) {
  return handleApi_(function () {
    AuthGuard.requireWebSession(auth);
    return TransactionService.listTransactions(filters || {});
  });
}

/**
 * Returns dashboard summary for a given month (YYYY-MM).
 * @param {Object} auth { pin }
 * @param {Object=} options { month }
 * @returns {Object}
 */
function apiGetDashboard(auth, options) {
  return handleApi_(function () {
    AuthGuard.requireWebSession(auth);
    return DashboardService.getSummary(options || {});
  });
}

/**
 * Retrieves slip metadata/preview URL or downloadable bytes via AssetService.
 * @param {Object} auth { pin }
 * @param {string} fileId
 * @param {string} purpose PREVIEW | USER_DOWNLOAD
 * @param {string=} overrideMode ONLINE | DOWNLOAD
 * @returns {Object}
 */
function apiGetSlipAsset(auth, fileId, purpose, overrideMode) {
  return handleApi_(function () {
    AuthGuard.requireWebSession(auth);
    return AssetService.getAsset(fileId, purpose, overrideMode);
  });
}
