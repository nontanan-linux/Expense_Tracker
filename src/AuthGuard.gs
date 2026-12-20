/**
 * AuthGuard.gs
 * Access control helpers for Web App PIN verification and User allowlist checks.
 */

const AuthGuard = (function () {
  /**
   * Compares two strings without early exit.
   * @param {string} a
   * @param {string} b
   * @returns {boolean}
   */
  function safeEqual_(a, b) {
    const sa = String(a || '');
    const sb = String(b || '');
    let diff = sa.length ^ sb.length;
    const maxLen = Math.max(sa.length, sb.length);
    for (let i = 0; i < maxLen; i++) {
      diff |= (sa.charCodeAt(i) || 0) ^ (sb.charCodeAt(i) || 0);
    }
    return diff === 0;
  }

  /**
   * Returns whether Web App PIN lock is currently enabled.
   * @returns {boolean}
   */
  function isPinEnabled() {
    return Boolean(getConfig().webAppPin);
  }

  /**
   * Verifies the provided Web App PIN against WEB_APP_PIN in Script Properties.
   * If WEB_APP_PIN is not configured, returns true.
   * @param {string=} pin
   * @returns {boolean}
   */
  function verifyWebPin(pin) {
    const expected = getConfig().webAppPin;
    if (!expected) return true;
    return safeEqual_(String(pin || '').trim(), expected);
  }

  /**
   * Throws an error if PIN protection is active and the supplied PIN is invalid.
   * @param {string=} pin
   */
  function assertWebPin(pin) {
    if (!verifyWebPin(pin)) {
      throw new Error('UNAUTHORIZED_PIN: รหัส PIN ไม่ถูกต้อง');
    }
  }

  /**
   * Ensures a user_id exists in Users sheet and has status = ACTIVE.
   * @param {string} userId
   * @returns {Object} Active user record.
   */
  function assertActiveUser(userId) {
    const id = String(userId || '').trim();
    if (!id) {
      throw new Error('UNAUTHORIZED_USER: กรุณาระบุรหัสสมาชิก (user_id)');
    }
    const user = SheetRepository.findById(SHEET_NAMES.USERS, 'user_id', id);
    if (!user) {
      throw new Error('UNAUTHORIZED_USER: ไม่พบสมาชิกในระบบ (' + id + ')');
    }
    if (String(user.status || '').toUpperCase() !== RECORD_STATUS.ACTIVE) {
      throw new Error('UNAUTHORIZED_USER: บัญชีสมาชิกนี้ถูกปิดใช้งาน (' + id + ')');
    }
    return user;
  }

  /**
   * Finds and validates an active user by LINE User ID (used in v0.2.0+).
   * @param {string} lineUserId
   * @returns {Object}
   */
  function assertActiveLineUser(lineUserId) {
    const target = String(lineUserId || '').trim();
    if (!target) {
      throw new Error('UNAUTHORIZED_LINE_USER: ไม่พบ line_user_id');
    }
    const users = SheetRepository.getAllRows(SHEET_NAMES.USERS);
    const match = users.find(function (u) {
      return String(u.line_user_id || '').trim() === target;
    });
    if (!match || String(match.status || '').toUpperCase() !== RECORD_STATUS.ACTIVE) {
      throw new Error('UNAUTHORIZED_LINE_USER: ไม่มีสิทธิ์ใช้งานระบบ');
    }
    return match;
  }

  /**
   * Verifies Web App PIN and optional actor user_id in a single guard call.
   * @param {Object=} authContext { pin, userId }
   * @returns {{ user: Object|null }}
   */
  function requireWebSession(authContext) {
    const ctx = authContext || {};
    assertWebPin(ctx.pin);
    if (ctx.userId) {
      return { user: assertActiveUser(ctx.userId) };
    }
    return { user: null };
  }

  return {
    isPinEnabled: isPinEnabled,
    verifyWebPin: verifyWebPin,
    assertWebPin: assertWebPin,
    assertActiveUser: assertActiveUser,
    assertActiveLineUser: assertActiveLineUser,
    requireWebSession: requireWebSession
  };
})();
