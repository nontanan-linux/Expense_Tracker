/**
 * Config.gs
 * Centralized configuration loader, constants, enums, and schema definitions.
 * Reads all environment-specific IDs and secrets from GAS Script Properties.
 * NEVER hardcode Spreadsheet IDs, Folder IDs, API keys, or personal data here.
 */

const APP_VERSION = '0.1.0';
const APP_TIMEZONE = 'Asia/Bangkok';

const SHEET_NAMES = Object.freeze({
  USERS: 'Users',
  ACCOUNTS: 'Accounts',
  CATEGORIES: 'Categories',
  TRANSACTIONS: 'Transactions',
  DASHBOARD: 'Dashboard'
});

const SHEET_HEADERS = Object.freeze({
  Users: [
    'user_id',
    'line_user_id',
    'display_name',
    'role',
    'status'
  ],
  Accounts: [
    'account_id',
    'account_name',
    'account_type',
    'owner_user_id',
    'initial_balance',
    'status'
  ],
  Categories: [
    'category_id',
    'type',
    'category_name',
    'budget_limit',
    'status'
  ],
  Transactions: [
    'txn_id',
    'timestamp',
    'txn_date',
    'user_id',
    'type',
    'amount',
    'from_account_id',
    'to_account_id',
    'category_id',
    'payment_method',
    'note',
    'slip_ref_id',
    'slip_file_id',
    'slip_url',
    'source',
    'status',
    'updated_at',
    'recorded_by_user_id'
  ]
});

const TXN_TYPE = Object.freeze({
  INCOME: 'INCOME',
  EXPENSE: 'EXPENSE',
  TRANSFER: 'TRANSFER'
});

const TXN_STATUS = Object.freeze({
  PENDING: 'PENDING',
  CONFIRMED: 'CONFIRMED',
  DELETED: 'DELETED'
});

const PAYMENT_METHOD = Object.freeze({
  TRANSFER_QR: 'TRANSFER_QR',
  ATM_WITHDRAW: 'ATM_WITHDRAW',
  CASH: 'CASH',
  BANK_INCOME: 'BANK_INCOME',
  OTHER: 'OTHER'
});

const TXN_SOURCE = Object.freeze({
  LINE_SLIP: 'LINE_SLIP',
  LINE_BANK_MSG: 'LINE_BANK_MSG',
  LINE_TEXT: 'LINE_TEXT',
  WEB_SLIP: 'WEB_SLIP',
  WEB_MANUAL: 'WEB_MANUAL'
});

const ACCOUNT_TYPE = Object.freeze({
  BANK: 'BANK',
  CASH: 'CASH'
});

const USER_ROLE = Object.freeze({
  ADMIN: 'ADMIN',
  MEMBER: 'MEMBER'
});

const RECORD_STATUS = Object.freeze({
  ACTIVE: 'ACTIVE',
  INACTIVE: 'INACTIVE'
});

const ASSET_MODE = Object.freeze({
  ONLINE: 'ONLINE',
  DOWNLOAD: 'DOWNLOAD'
});

const ASSET_PURPOSE = Object.freeze({
  PREVIEW: 'PREVIEW',
  OCR_PROCESS: 'OCR_PROCESS',
  USER_DOWNLOAD: 'USER_DOWNLOAD'
});

// CacheService limit is 100 KB per key; reserve headroom for encoding overhead.
const CACHE_SAFE_MAX_BYTES = 90000;
const MAX_SLIP_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB raw file safety cap

/**
 * Loads runtime configuration from Script Properties.
 * @returns {Object}
 */
function getConfig() {
  const props = PropertiesService.getScriptProperties().getProperties();
  const rawMode = String(props.ASSET_ACCESS_MODE || ASSET_MODE.ONLINE).trim().toUpperCase();
  const assetAccessMode = rawMode === ASSET_MODE.DOWNLOAD ? ASSET_MODE.DOWNLOAD : ASSET_MODE.ONLINE;
  const rawTtl = Number(props.ASSET_CACHE_TTL_SEC || 600);

  return {
    env: String(props.ENV || 'DEV').trim().toUpperCase(),
    spreadsheetId: String(props.SPREADSHEET_ID || '').trim(),
    slipsRootFolderId: String(props.SLIPS_ROOT_FOLDER_ID || '').trim(),
    reviewFolderId: String(props.REVIEW_FOLDER_ID || '').trim(),
    backupFolderId: String(props.BACKUP_FOLDER_ID || '').trim(),
    sampleSlipsFolderId: String(props.SAMPLE_SLIPS_FOLDER_ID || '').trim(),
    lineChannelAccessToken: String(props.LINE_CHANNEL_ACCESS_TOKEN || '').trim(),
    lineChannelSecret: String(props.LINE_CHANNEL_SECRET || '').trim(),
    lineFamilyGroupId: String(props.LINE_FAMILY_GROUP_ID || '').trim(),
    ocrApiKey: String(props.OCR_API_KEY || '').trim(),
    webAppPin: String(props.WEB_APP_PIN || '').trim(),
    assetAccessMode: assetAccessMode,
    assetCacheTtlSec: Number.isFinite(rawTtl) && rawTtl > 0 ? Math.min(rawTtl, 21600) : 600,
    assetDownloadAllowed: normalizeBoolean_(props.ASSET_DOWNLOAD_ALLOWED, false)
  };
}

/**
 * Throws a clear error if any required config property is missing.
 * @param {string[]} keys Property names on the object returned by getConfig().
 * @returns {Object} Validated config object.
 */
function requireConfig_(keys) {
  const cfg = getConfig();
  const missing = keys.filter(function (key) {
    return !cfg[key];
  });
  if (missing.length > 0) {
    throw new Error('Missing required configuration in Script Properties: ' + missing.join(', '));
  }
  return cfg;
}

/**
 * Converts boolean-like property values safely.
 * @param {*} value
 * @param {boolean} fallback
 * @returns {boolean}
 */
function normalizeBoolean_(value, fallback) {
  if (value === undefined || value === null || value === '') return Boolean(fallback);
  const s = String(value).trim().toUpperCase();
  if (s === 'TRUE' || s === '1' || s === 'YES') return true;
  if (s === 'FALSE' || s === '0' || s === 'NO') return false;
  return Boolean(fallback);
}

/**
 * Formats a Date or date string into YYYY-MM-DD in APP_TIMEZONE.
 * @param {Date|string} value
 * @returns {string}
 */
function formatDateYmd_(value) {
  if (!value) return '';
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
    const parsed = new Date(trimmed);
    if (!isNaN(parsed.getTime())) {
      return Utilities.formatDate(parsed, APP_TIMEZONE, 'yyyy-MM-dd');
    }
    return '';
  }
  if (value instanceof Date && !isNaN(value.getTime())) {
    return Utilities.formatDate(value, APP_TIMEZONE, 'yyyy-MM-dd');
  }
  return '';
}

/**
 * Formats a Date or current time as ISO-like timestamp string in APP_TIMEZONE.
 * @param {Date=} date
 * @returns {string}
 */
function formatDateTime_(date) {
  const d = date instanceof Date ? date : new Date();
  return Utilities.formatDate(d, APP_TIMEZONE, "yyyy-MM-dd'T'HH:mm:ssXXX");
}

/**
 * Safely parses a numeric value to a rounded 2-decimal number.
 * @param {*} value
 * @returns {number}
 */
function toMoney_(value) {
  const num = Number(String(value).replace(/,/g, '').trim());
  if (!Number.isFinite(num)) return NaN;
  return Math.round(num * 100) / 100;
}

/**
 * Checks whether a value exists in an Enum object's values.
 * @param {Object} enumObj
 * @param {*} value
 * @returns {boolean}
 */
function isValidEnum_(enumObj, value) {
  return Object.keys(enumObj).some(function (k) {
    return enumObj[k] === value;
  });
}

/**
 * Logs structured diagnostic entries safely without leaking secrets.
 * @param {string} scope
 * @param {string} message
 * @param {Object=} meta
 */
function logEvent_(scope, message, meta) {
  const payload = {
    env: getConfig().env,
    scope: scope,
    message: message,
    at: formatDateTime_(),
    meta: meta || {}
  };
  console.log(JSON.stringify(payload));
}
