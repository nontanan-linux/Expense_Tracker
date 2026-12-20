/**
 * AssetService.gs
 * Abstraction layer over Google Drive for slip assets.
 * Supports ONLINE vs DOWNLOAD access modes (Blueprint Section 5),
 * automatic YYYY/YYYY-MM/ folder creation, standardized naming,
 * and skipping uploads for CASH transactions.
 */

const AssetService = (function () {
  const ALLOWED_MIME_MAP = {
    'image/jpeg': 'jpg',
    'image/jpg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp'
  };

  /**
   * Finds a direct subfolder by exact name or creates it if missing.
   * @param {GoogleAppsScript.Drive.Folder} parent
   * @param {string} name
   * @returns {GoogleAppsScript.Drive.Folder}
   */
  function getOrCreateChildFolder_(parent, name) {
    const it = parent.getFoldersByName(name);
    if (it.hasNext()) return it.next();
    return parent.createFolder(name);
  }

  /**
   * Returns the target Drive folder for a slip based on txn_date.
   * Uses SLIPS_ROOT_FOLDER_ID/YYYY/YYYY-MM/ when txn_date is valid,
   * otherwise falls back to REVIEW_FOLDER_ID (_Review_Needed/).
   * @param {string} txnDate YYYY-MM-DD
   * @returns {GoogleAppsScript.Drive.Folder}
   */
  function getOrCreateSlipFolder(txnDate) {
    const cfg = getConfig();
    const ymd = formatDateYmd_(txnDate);

    if (ymd && /^\d{4}-\d{2}-\d{2}$/.test(ymd)) {
      if (!cfg.slipsRootFolderId) {
        throw new Error('SLIPS_ROOT_FOLDER_ID is not configured in Script Properties.');
      }
      const rootFolder = DriveApp.getFolderById(cfg.slipsRootFolderId);
      const year = ymd.slice(0, 4);
      const yearMonth = ymd.slice(0, 7);
      const yearFolder = getOrCreateChildFolder_(rootFolder, year);
      return getOrCreateChildFolder_(yearFolder, yearMonth);
    }

    if (cfg.reviewFolderId) {
      return DriveApp.getFolderById(cfg.reviewFolderId);
    }
    if (cfg.slipsRootFolderId) {
      const rootFolder = DriveApp.getFolderById(cfg.slipsRootFolderId);
      return getOrCreateChildFolder_(rootFolder, '_Review_Needed');
    }
    throw new Error('Neither SLIPS_ROOT_FOLDER_ID nor REVIEW_FOLDER_ID is configured.');
  }

  /**
   * Formats standardized slip filename: YYYY-MM-DD_UserID_Amount_TxnID.jpg
   * @param {Object} meta
   * @returns {string}
   */
  function buildSlipFileName(meta) {
    const datePart = formatDateYmd_(meta.txnDate) || 'UNDATED';
    const userPart = String(meta.userId || 'UNKNOWN').replace(/[^A-Za-z0-9_-]/g, '');
    const amtNum = toMoney_(meta.amount);
    const amountPart = Number.isFinite(amtNum) ? amtNum.toFixed(2) : '0.00';
    const txnPart = String(meta.txnId || 'NO-TXN').replace(/[^A-Za-z0-9_-]/g, '');
    const ext = meta.ext || 'jpg';
    return datePart + '_' + userPart + '_' + amountPart + '_' + txnPart + '.' + ext;
  }

  /**
   * Strips optional data URI prefix from base64 string.
   * @param {string} raw
   * @param {string=} fallbackMime
   * @returns {{ base64: string, mimeType: string }}
   */
  function parseBase64Input_(raw, fallbackMime) {
    const text = String(raw || '').trim();
    const match = text.match(/^data:([^;]+);base64,(.+)$/);
    if (match) {
      return { mimeType: match[1].toLowerCase(), base64: match[2] };
    }
    return {
      mimeType: String(fallbackMime || 'image/jpeg').toLowerCase(),
      base64: text
    };
  }

  /**
   * Uploads a slip image to Google Drive according to project rules.
   * Skips upload whenever paymentMethod is CASH or base64Data is empty.
   * @param {Object} input
   * @returns {{ skipped: boolean, fileId: string, url: string, fileName: string, folderName: string }}
   */
  function uploadSlip(input) {
    const paymentMethod = String(input.paymentMethod || '').toUpperCase();
    if (paymentMethod === PAYMENT_METHOD.CASH || !input.base64Data) {
      return { skipped: true, fileId: '', url: '', fileName: '', folderName: '' };
    }

    const parsed = parseBase64Input_(input.base64Data, input.mimeType);
    const ext = ALLOWED_MIME_MAP[parsed.mimeType];
    if (!ext) {
      throw new Error('รองรับเฉพาะไฟล์รูปภาพ JPEG, PNG หรือ WebP เท่านั้น');
    }

    const bytes = Utilities.base64Decode(parsed.base64);
    if (bytes.length > MAX_SLIP_UPLOAD_BYTES) {
      throw new Error('ขนาดไฟล์สลิปเกินขีดจำกัด (' + Math.round(MAX_SLIP_UPLOAD_BYTES / (1024 * 1024)) + ' MB)');
    }

    const fileName = buildSlipFileName({
      txnDate: input.txnDate,
      userId: input.userId,
      amount: input.amount,
      txnId: input.txnId,
      ext: ext
    });

    const folder = getOrCreateSlipFolder(input.txnDate);
    const blob = Utilities.newBlob(bytes, parsed.mimeType, fileName);
    const file = folder.createFile(blob);

    return {
      skipped: false,
      fileId: file.getId(),
      url: file.getUrl(),
      fileName: fileName,
      folderName: folder.getName()
    };
  }

  /**
   * Retrieves an asset via the ONLINE / DOWNLOAD abstraction layer.
   * @param {string} fileId Google Drive File ID
   * @param {string} purpose PREVIEW | OCR_PROCESS | USER_DOWNLOAD
   * @param {string=} overrideMode Optional per-call ONLINE | DOWNLOAD override
   * @returns {Object}
   */
  function getAsset(fileId, purpose, overrideMode) {
    const cleanId = String(fileId || '').trim();
    if (!cleanId) {
      throw new Error('file_id is required.');
    }

    const cfg = getConfig();
    const targetPurpose = String(purpose || ASSET_PURPOSE.PREVIEW).toUpperCase();
    if (!isValidEnum_(ASSET_PURPOSE, targetPurpose)) {
      throw new Error('Invalid asset purpose: ' + targetPurpose);
    }

    if (targetPurpose === ASSET_PURPOSE.USER_DOWNLOAD && !cfg.assetDownloadAllowed) {
      throw new Error('ASSET_DOWNLOAD_DISABLED: ปิดการดาวน์โหลดสลิปผ่าน Web App อยู่');
    }

    const requestedMode = overrideMode
      ? String(overrideMode).trim().toUpperCase()
      : cfg.assetAccessMode;
    const mode = requestedMode === ASSET_MODE.DOWNLOAD ? ASSET_MODE.DOWNLOAD : ASSET_MODE.ONLINE;

    const file = DriveApp.getFileById(cleanId);
    const mimeType = file.getMimeType();
    const fileName = file.getName();
    const size = file.getSize();

    // ONLINE mode: return URL/preview metadata without downloading full bytes.
    if (mode === ASSET_MODE.ONLINE && targetPurpose !== ASSET_PURPOSE.OCR_PROCESS && targetPurpose !== ASSET_PURPOSE.USER_DOWNLOAD) {
      return {
        mode: ASSET_MODE.ONLINE,
        purpose: targetPurpose,
        fileId: cleanId,
        fileName: fileName,
        mimeType: mimeType,
        size: size,
        url: file.getUrl(),
        previewUrl: 'https://drive.google.com/file/d/' + encodeURIComponent(cleanId) + '/preview',
        downloadAllowed: cfg.assetDownloadAllowed,
        base64: ''
      };
    }

    // DOWNLOAD mode (or explicit OCR_PROCESS / USER_DOWNLOAD): return bytes in memory.
    const cacheKey = 'asset_b64_' + cleanId;
    const cache = CacheService.getScriptCache();
    let base64 = '';
    let fromCache = false;

    const cached = cache.get(cacheKey);
    if (cached) {
      base64 = cached;
      fromCache = true;
    } else {
      const bytes = file.getBlob().getBytes();
      base64 = Utilities.base64Encode(bytes);
      // Respect CacheService 100 KB per-key limit.
      if (base64.length <= CACHE_SAFE_MAX_BYTES) {
        try {
          cache.put(cacheKey, base64, cfg.assetCacheTtlSec);
        } catch (err) {
          logEvent_('AssetService', 'cache_put_skipped', { fileId: cleanId, error: String(err) });
        }
      }
    }

    return {
      mode: mode,
      purpose: targetPurpose,
      fileId: cleanId,
      fileName: fileName,
      mimeType: mimeType,
      size: size,
      url: file.getUrl(),
      previewUrl: 'https://drive.google.com/file/d/' + encodeURIComponent(cleanId) + '/preview',
      downloadAllowed: cfg.assetDownloadAllowed,
      fromCache: fromCache,
      base64: base64,
      dataUrl: 'data:' + mimeType + ';base64,' + base64
    };
  }

  return {
    getOrCreateSlipFolder: getOrCreateSlipFolder,
    buildSlipFileName: buildSlipFileName,
    uploadSlip: uploadSlip,
    getAsset: getAsset
  };
})();
