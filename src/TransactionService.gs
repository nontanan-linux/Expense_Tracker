/**
 * TransactionService.gs
 * Core business logic: txn_id generation, validation, duplicate slip check,
 * concurrency locking (LockService), lifecycle state transitions, and queries.
 */

const TransactionService = (function () {
  const LOCK_TIMEOUT_MS = 10000;

  /**
   * Executes a callback inside a ScriptLock to prevent concurrent write collisions.
   * @param {Function} fn
   * @returns {*}
   */
  function withLock_(fn) {
    const lock = LockService.getScriptLock();
    const acquired = lock.tryLock(LOCK_TIMEOUT_MS);
    if (!acquired) {
      throw new Error('ระบบกำลังประมวลผลรายการอื่นอยู่ กรุณาลองใหม่อีกครั้ง');
    }
    try {
      return fn();
    } finally {
      lock.releaseLock();
    }
  }

  /**
   * Generates next sequential txn_id for the given date: TXN-YYYYMMDD-NNN.
   * Scans existing rows (including DELETED) so IDs are never reused.
   * @param {string} txnDate YYYY-MM-DD
   * @param {Object[]} existingRows
   * @returns {string}
   */
  function generateTxnId_(txnDate, existingRows) {
    const ymd = formatDateYmd_(txnDate) || formatDateYmd_(new Date());
    const prefix = 'TXN-' + ymd.replace(/-/g, '') + '-';
    let maxSeq = 0;

    for (let i = 0; i < existingRows.length; i++) {
      const id = String(existingRows[i].txn_id || '').trim();
      if (id.indexOf(prefix) === 0) {
        const seq = parseInt(id.slice(prefix.length), 10);
        if (Number.isFinite(seq) && seq > maxSeq) maxSeq = seq;
      }
    }
    const next = String(maxSeq + 1).padStart(3, '0');
    return prefix + next;
  }

  /**
   * Builds a lookup map from sheet rows keyed by field.
   * @param {Object[]} rows
   * @param {string} keyField
   * @returns {Object}
   */
  function indexBy_(rows, keyField) {
    const map = {};
    rows.forEach(function (r) {
      map[String(r[keyField] || '').trim()] = r;
    });
    return map;
  }

  /**
   * Validates account references and directions based on transaction type.
   * @param {Object} data
   * @param {Object} accountsMap
   * @param {boolean} isPending
   */
  function validateAccounts_(data, accountsMap, isPending) {
    const fromId = String(data.from_account_id || '').trim();
    const toId = String(data.to_account_id || '').trim();

    if (fromId) {
      const fromAcc = accountsMap[fromId];
      if (!fromAcc || String(fromAcc.status || '').toUpperCase() !== RECORD_STATUS.ACTIVE) {
        throw new Error('บัญชีต้นทางไม่ถูกต้องหรือถูกปิดใช้งาน: ' + fromId);
      }
    }
    if (toId) {
      const toAcc = accountsMap[toId];
      if (!toAcc || String(toAcc.status || '').toUpperCase() !== RECORD_STATUS.ACTIVE) {
        throw new Error('บัญชีปลายทางไม่ถูกต้องหรือถูกปิดใช้งาน: ' + toId);
      }
    }

    if (data.type === TXN_TYPE.INCOME) {
      if (!isPending && !toId) {
        throw new Error('รายการรายรับ (INCOME) ต้องระบุบัญชีปลายทาง (to_account_id)');
      }
      data.from_account_id = '';
    } else if (data.type === TXN_TYPE.EXPENSE) {
      if (!isPending && !fromId) {
        throw new Error('รายการรายจ่าย (EXPENSE) ต้องระบุบัญชีต้นทาง (from_account_id)');
      }
      data.to_account_id = '';
    } else if (data.type === TXN_TYPE.TRANSFER) {
      if (!isPending && (!fromId || !toId)) {
        throw new Error('รายการโอน/กดเงินสด (TRANSFER) ต้องระบุทั้งบัญชีต้นทางและปลายทาง');
      }
      if (fromId && toId && fromId === toId) {
        throw new Error('บัญชีต้นทางและปลายทางต้องไม่เป็นบัญชีเดียวกัน');
      }
    }
  }

  /**
   * Checks duplicate slip_ref_id against non-DELETED transactions.
   * @param {string} slipRefId
   * @param {Object[]} existingRows
   * @param {string=} excludeTxnId
   */
  function assertNoDuplicateSlipRef_(slipRefId, existingRows, excludeTxnId) {
    const ref = String(slipRefId || '').trim();
    if (!ref) return;
    const dup = existingRows.find(function (row) {
      if (excludeTxnId && String(row.txn_id) === String(excludeTxnId)) return false;
      if (String(row.status || '').toUpperCase() === TXN_STATUS.DELETED) return false;
      return String(row.slip_ref_id || '').trim() === ref;
    });
    if (dup) {
      throw new Error('DUPLICATE_SLIP: รหัสอ้างอิงสลิปนี้ถูกบันทึกไปแล้ว (' + dup.txn_id + ')');
    }
  }

  /**
   * Validates a normalized transaction object prior to write.
   * @param {Object} data
   * @param {Object[]} existingRows
   * @param {string=} excludeTxnId
   */
  function validateTransaction_(data, existingRows, excludeTxnId) {
    if (!isValidEnum_(TXN_TYPE, data.type)) {
      throw new Error('ประเภทไม่ถูกต้อง: ' + data.type);
    }
    if (!isValidEnum_(TXN_STATUS, data.status)) {
      throw new Error('สถานะไม่ถูกต้อง: ' + data.status);
    }
    if (!isValidEnum_(PAYMENT_METHOD, data.payment_method)) {
      throw new Error('วิธีชำระเงินไม่ถูกต้อง: ' + data.payment_method);
    }
    if (!isValidEnum_(TXN_SOURCE, data.source)) {
      throw new Error('ช่องทางบันทึกไม่ถูกต้อง: ' + data.source);
    }

    const isPending = data.status === TXN_STATUS.PENDING;
    if (!isPending && !data.txn_date) {
      throw new Error('กรุณาระบุวันที่เกิดรายการ (txn_date)');
    }

    const amt = toMoney_(data.amount);
    if (!Number.isFinite(amt) || amt <= 0) {
      if (!(isPending && (data.amount === '' || data.amount === 0))) {
        throw new Error('จำนวนเงินต้องมากกว่า 0');
      }
    }
    data.amount = Number.isFinite(amt) && amt >= 0 ? amt : 0;

    // Active owner check
    AuthGuard.assertActiveUser(data.user_id);

    // Account check
    const accountsMap = indexBy_(SheetRepository.getAllRows(SHEET_NAMES.ACCOUNTS), 'account_id');
    validateAccounts_(data, accountsMap, isPending);

    // Category check (optional while PENDING)
    const catId = String(data.category_id || '').trim();
    if (!isPending && !catId && data.type !== TXN_TYPE.TRANSFER) {
      throw new Error('กรุณาเลือกหมวดหมู่ก่อนยืนยันรายการ (CONFIRMED)');
    }
    if (catId) {
      const catMap = indexBy_(SheetRepository.getAllRows(SHEET_NAMES.CATEGORIES), 'category_id');
      const cat = catMap[catId];
      if (!cat) {
        throw new Error('ไม่พบหมวดหมู่: ' + catId);
      }
    }

    // Duplicate slip reference check
    assertNoDuplicateSlipRef_(data.slip_ref_id, existingRows, excludeTxnId);
  }

  /**
   * Creates a new transaction (CONFIRMED or Quick Drop PENDING).
   * Handles optional slip upload via AssetService (skips CASH automatically).
   * @param {Object} payload
   * @param {string=} actorUserId
   * @returns {Object} Created transaction record.
   */
  function createTransaction(payload, actorUserId) {
    return withLock_(function () {
      const existingRows = SheetRepository.getAllRows(SHEET_NAMES.TRANSACTIONS);
      const now = formatDateTime_();
      const status = String(payload.status || TXN_STATUS.CONFIRMED).toUpperCase();
      const type = String(payload.type || TXN_TYPE.EXPENSE).toUpperCase();
      const paymentMethod = String(payload.payment_method || PAYMENT_METHOD.CASH).toUpperCase();
      const hasSlipInput = Boolean(payload.slip_base64);
      const source = String(
        payload.source || (hasSlipInput ? TXN_SOURCE.WEB_SLIP : TXN_SOURCE.WEB_MANUAL)
      ).toUpperCase();
      const txnDate = formatDateYmd_(payload.txn_date) || (status === TXN_STATUS.PENDING ? '' : formatDateYmd_(new Date()));
      const ownerId = String(payload.user_id || actorUserId || '').trim();
      const recordedBy = String(payload.recorded_by_user_id || actorUserId || ownerId).trim();

      const record = {
        txn_id: generateTxnId_(txnDate || formatDateYmd_(new Date()), existingRows),
        timestamp: now,
        txn_date: txnDate,
        user_id: ownerId,
        type: type,
        amount: payload.amount,
        from_account_id: String(payload.from_account_id || '').trim(),
        to_account_id: String(payload.to_account_id || '').trim(),
        category_id: String(payload.category_id || '').trim(),
        payment_method: paymentMethod,
        note: String(payload.note || '').trim(),
        slip_ref_id: String(payload.slip_ref_id || '').trim(),
        slip_file_id: '',
        slip_url: '',
        source: source,
        status: status,
        updated_at: now,
        recorded_by_user_id: recordedBy
      };

      validateTransaction_(record, existingRows);

      // Upload slip if provided and payment method is NOT CASH.
      if (hasSlipInput && record.payment_method !== PAYMENT_METHOD.CASH) {
        const uploadResult = AssetService.uploadSlip({
          base64Data: payload.slip_base64,
          mimeType: payload.slip_mime_type,
          txnDate: record.txn_date,
          userId: record.user_id,
          amount: record.amount,
          txnId: record.txn_id,
          paymentMethod: record.payment_method
        });
        if (!uploadResult.skipped) {
          record.slip_file_id = uploadResult.fileId;
          record.slip_url = uploadResult.url;
        }
      }

      SheetRepository.appendRecord(SHEET_NAMES.TRANSACTIONS, record);
      logEvent_('TransactionService', 'created', { txn_id: record.txn_id, status: record.status, type: record.type });
      return record;
    });
  }

  /**
   * Updates an existing transaction and/or confirms a PENDING transaction.
   * @param {string} txnId
   * @param {Object} updates
   * @param {string=} targetStatus Optional override (e.g. CONFIRMED)
   * @returns {Object}
   */
  function updateTransaction(txnId, updates, targetStatus) {
    return withLock_(function () {
      const existingRows = SheetRepository.getAllRows(SHEET_NAMES.TRANSACTIONS);
      const current = existingRows.find(function (r) {
        return String(r.txn_id) === String(txnId);
      });
      if (!current) {
        throw new Error('ไม่พบรายการ: ' + txnId);
      }
      if (String(current.status).toUpperCase() === TXN_STATUS.DELETED) {
        throw new Error('ไม่สามารถแก้ไขรายการที่ถูกยกเลิก (DELETED) แล้ว');
      }

      const next = Object.assign({}, current, {
        txn_date: updates.txn_date !== undefined ? formatDateYmd_(updates.txn_date) : current.txn_date,
        user_id: updates.user_id !== undefined ? String(updates.user_id).trim() : current.user_id,
        type: updates.type !== undefined ? String(updates.type).toUpperCase() : current.type,
        amount: updates.amount !== undefined ? updates.amount : current.amount,
        from_account_id: updates.from_account_id !== undefined ? String(updates.from_account_id).trim() : current.from_account_id,
        to_account_id: updates.to_account_id !== undefined ? String(updates.to_account_id).trim() : current.to_account_id,
        category_id: updates.category_id !== undefined ? String(updates.category_id).trim() : current.category_id,
        payment_method: updates.payment_method !== undefined ? String(updates.payment_method).toUpperCase() : current.payment_method,
        note: updates.note !== undefined ? String(updates.note).trim() : current.note,
        slip_ref_id: updates.slip_ref_id !== undefined ? String(updates.slip_ref_id).trim() : current.slip_ref_id,
        status: targetStatus ? String(targetStatus).toUpperCase() : current.status,
        updated_at: formatDateTime_()
      });

      validateTransaction_(next, existingRows, txnId);

      const saved = SheetRepository.updateById(SHEET_NAMES.TRANSACTIONS, 'txn_id', txnId, next);
      logEvent_('TransactionService', 'updated', { txn_id: txnId, status: saved.status });
      return saved;
    });
  }

  /**
   * Transitions a PENDING transaction into CONFIRMED after filling missing fields.
   * @param {string} txnId
   * @param {Object} updates
   * @returns {Object}
   */
  function confirmPendingTransaction(txnId, updates) {
    return updateTransaction(txnId, updates || {}, TXN_STATUS.CONFIRMED);
  }

  /**
   * Soft-deletes a transaction by changing status to DELETED.
   * @param {string} txnId
   * @returns {Object}
   */
  function softDeleteTransaction(txnId) {
    return withLock_(function () {
      const current = SheetRepository.findById(SHEET_NAMES.TRANSACTIONS, 'txn_id', txnId);
      if (!current) {
        throw new Error('ไม่พบรายการ: ' + txnId);
      }
      const saved = SheetRepository.updateById(SHEET_NAMES.TRANSACTIONS, 'txn_id', txnId, {
        status: TXN_STATUS.DELETED,
        updated_at: formatDateTime_()
      });
      logEvent_('TransactionService', 'soft_deleted', { txn_id: txnId });
      return saved;
    });
  }

  /**
   * Queries transactions with optional filters (newest first).
   * @param {Object=} filters
   * @returns {Object[]}
   */
  function listTransactions(filters) {
    const f = filters || {};
    const rows = SheetRepository.getAllRows(SHEET_NAMES.TRANSACTIONS);
    const filterStatus = f.status ? String(f.status).toUpperCase() : '';
    const includeDeleted = Boolean(f.includeDeleted);
    const filterUser = String(f.user_id || '').trim();
    const filterAccount = String(f.account_id || '').trim();
    const filterType = f.type ? String(f.type).toUpperCase() : '';
    const dateFrom = formatDateYmd_(f.dateFrom);
    const dateTo = formatDateYmd_(f.dateTo);
    const query = String(f.search || '').trim().toLowerCase();

    const filtered = rows.filter(function (r) {
      const status = String(r.status || '').toUpperCase();
      if (filterStatus) {
        if (status !== filterStatus) return false;
      } else if (!includeDeleted && status === TXN_STATUS.DELETED) {
        return false;
      }
      if (filterUser && String(r.user_id) !== filterUser) return false;
      if (filterType && String(r.type).toUpperCase() !== filterType) return false;
      if (filterAccount) {
        const matchFrom = String(r.from_account_id || '') === filterAccount;
        const matchTo = String(r.to_account_id || '') === filterAccount;
        if (!matchFrom && !matchTo) return false;
      }
      if (dateFrom && (!r.txn_date || r.txn_date < dateFrom)) return false;
      if (dateTo && (!r.txn_date || r.txn_date > dateTo)) return false;
      if (query) {
        const hay = [r.txn_id, r.note, r.slip_ref_id, r.payment_method].join(' ').toLowerCase();
        if (hay.indexOf(query) === -1) return false;
      }
      return true;
    });

    filtered.sort(function (a, b) {
      const da = String(a.txn_date || '');
      const db = String(b.txn_date || '');
      if (da !== db) return db.localeCompare(da);
      return String(b.timestamp || '').localeCompare(String(a.timestamp || ''));
    });

    const limit = Number(f.limit || 200);
    return Number.isFinite(limit) && limit > 0 ? filtered.slice(0, limit) : filtered;
  }

  return {
    createTransaction: createTransaction,
    updateTransaction: updateTransaction,
    confirmPendingTransaction: confirmPendingTransaction,
    softDeleteTransaction: softDeleteTransaction,
    listTransactions: listTransactions
  };
})();
