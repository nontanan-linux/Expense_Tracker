/**
 * SmokeTests.gs
 * DEV-only automated smoke tests covering core v0.1.0 acceptance criteria:
 * - TC-01: Cash track-back delta (2,000 ATM transfer - 65 cash meal = +1,935)
 * - TC-02: CASH skips Google Drive upload even when image payload is supplied
 * - TC-05: Duplicate slip_ref_id blocked while active, allowed after DELETED
 * - TC-06: Soft Delete restores account balance delta
 * - TC-07: Validation rejects amount <= 0 and same-account TRANSFER
 *
 * Refuses to execute when ENV = PROD. Soft-deletes all created test rows in finally.
 */
function runDevSmokeTests() {
  const cfg = getConfig();
  if (cfg.env === 'PROD') {
    throw new Error('runDevSmokeTests() is disabled when ENV = PROD.');
  }

  const results = [];
  const createdIds = [];
  const testDate = formatDateYmd_(new Date());
  const testMonth = testDate.slice(0, 7);
  const uniqueRef = 'SMOKE-REF-' + new Date().getTime();

  function assert_(condition, message) {
    if (!condition) throw new Error('ASSERT_FAILED: ' + message);
  }

  function test_(id, name, fn) {
    try {
      fn();
      results.push({ id: id, name: name, ok: true });
    } catch (err) {
      results.push({ id: id, name: name, ok: false, error: err && err.message ? err.message : String(err) });
    }
  }

  function getBalance_(summary, accountId) {
    const acc = summary.accounts.find(function (a) { return a.account_id === accountId; });
    return acc ? acc.balance : 0;
  }

  // Ensure baseline schema and demo seed exist in DEV.
  const users = SheetRepository.getAllRows(SHEET_NAMES.USERS);
  const accounts = SheetRepository.getAllRows(SHEET_NAMES.ACCOUNTS);
  assert_(users.length > 0 && accounts.length > 0, 'Run seedDevData() before runDevSmokeTests().');

  const userId = users[0].user_id;
  const bankAcc = accounts.find(function (a) { return a.account_type === ACCOUNT_TYPE.BANK; });
  const cashAcc = accounts.find(function (a) { return a.account_type === ACCOUNT_TYPE.CASH; });
  assert_(Boolean(bankAcc && cashAcc), 'Need at least 1 BANK account and 1 CASH wallet.');

  const categories = SheetRepository.getAllRows(SHEET_NAMES.CATEGORIES);
  const expCat = categories.find(function (c) { return c.type === TXN_TYPE.EXPENSE; });
  const trfCat = categories.find(function (c) { return c.type === TXN_TYPE.TRANSFER; });
  assert_(Boolean(expCat), 'Need at least 1 EXPENSE category.');

  const beforeSummary = DashboardService.getSummary({ month: testMonth });
  const startCashBal = getBalance_(beforeSummary, cashAcc.account_id);
  const startBankBal = getBalance_(beforeSummary, bankAcc.account_id);
  const startExpense = beforeSummary.totals.expense;

  try {
    // TC-01: ATM withdraw 2,000 + Cash meal 65
    test_('TC-01', 'Cash track-back delta (2,000 ATM - 65 meal = +1,935)', function () {
      const atm = TransactionService.createTransaction({
        txn_date: testDate,
        user_id: userId,
        type: TXN_TYPE.TRANSFER,
        amount: 2000,
        from_account_id: bankAcc.account_id,
        to_account_id: cashAcc.account_id,
        category_id: trfCat ? trfCat.category_id : '',
        payment_method: PAYMENT_METHOD.ATM_WITHDRAW,
        note: 'TEST-SMOKE ATM withdraw',
        status: TXN_STATUS.CONFIRMED
      }, userId);
      createdIds.push(atm.txn_id);

      const meal = TransactionService.createTransaction({
        txn_date: testDate,
        user_id: userId,
        type: TXN_TYPE.EXPENSE,
        amount: 65,
        from_account_id: cashAcc.account_id,
        category_id: expCat.category_id,
        payment_method: PAYMENT_METHOD.CASH,
        note: 'TEST-SMOKE cash meal',
        status: TXN_STATUS.CONFIRMED
      }, userId);
      createdIds.push(meal.txn_id);

      const after = DashboardService.getSummary({ month: testMonth });
      const cashDelta = Math.round((getBalance_(after, cashAcc.account_id) - startCashBal) * 100) / 100;
      const bankDelta = Math.round((getBalance_(after, bankAcc.account_id) - startBankBal) * 100) / 100;
      const expenseDelta = Math.round((after.totals.expense - startExpense) * 100) / 100;

      assert_(cashDelta === 1935, 'Expected cash delta 1935, got ' + cashDelta);
      assert_(bankDelta === -2000, 'Expected bank delta -2000, got ' + bankDelta);
      assert_(expenseDelta === 65, 'Expected expense delta 65, got ' + expenseDelta);
    });

    // TC-02: CASH skips Drive upload even if image payload is passed
    test_('TC-02', 'CASH transaction skips Google Drive upload', function () {
      const dummyBase64 = 'data:image/jpeg;base64,/9j/4AAQSkZJRg==';
      const txn = TransactionService.createTransaction({
        txn_date: testDate,
        user_id: userId,
        type: TXN_TYPE.EXPENSE,
        amount: 10,
        from_account_id: cashAcc.account_id,
        category_id: expCat.category_id,
        payment_method: PAYMENT_METHOD.CASH,
        note: 'TEST-SMOKE skip drive',
        status: TXN_STATUS.CONFIRMED,
        slip_base64: dummyBase64,
        slip_mime_type: 'image/jpeg'
      }, userId);
      createdIds.push(txn.txn_id);

      assert_(txn.slip_file_id === '', 'Expected empty slip_file_id for CASH');
      assert_(txn.slip_url === '', 'Expected empty slip_url for CASH');
    });

    // TC-05: Duplicate slip_ref_id blocked while active, allowed after DELETED
    test_('TC-05', 'Duplicate slip_ref_id blocked then allowed after DELETED', function () {
      const first = TransactionService.createTransaction({
        txn_date: testDate,
        user_id: userId,
        type: TXN_TYPE.EXPENSE,
        amount: 50,
        from_account_id: bankAcc.account_id,
        category_id: expCat.category_id,
        payment_method: PAYMENT_METHOD.TRANSFER_QR,
        note: 'TEST-SMOKE dup check 1',
        slip_ref_id: uniqueRef,
        status: TXN_STATUS.CONFIRMED
      }, userId);
      createdIds.push(first.txn_id);

      let blocked = false;
      try {
        TransactionService.createTransaction({
          txn_date: testDate,
          user_id: userId,
          type: TXN_TYPE.EXPENSE,
          amount: 50,
          from_account_id: bankAcc.account_id,
          category_id: expCat.category_id,
          payment_method: PAYMENT_METHOD.TRANSFER_QR,
          note: 'TEST-SMOKE dup check 2',
          slip_ref_id: uniqueRef,
          status: TXN_STATUS.CONFIRMED
        }, userId);
      } catch (err) {
        blocked = String(err.message).indexOf('DUPLICATE_SLIP') !== -1;
      }
      assert_(blocked, 'Expected DUPLICATE_SLIP error on duplicate active slip_ref_id');

      TransactionService.softDeleteTransaction(first.txn_id);

      const retry = TransactionService.createTransaction({
        txn_date: testDate,
        user_id: userId,
        type: TXN_TYPE.EXPENSE,
        amount: 50,
        from_account_id: bankAcc.account_id,
        category_id: expCat.category_id,
        payment_method: PAYMENT_METHOD.TRANSFER_QR,
        note: 'TEST-SMOKE dup check after delete',
        slip_ref_id: uniqueRef,
        status: TXN_STATUS.CONFIRMED
      }, userId);
      createdIds.push(retry.txn_id);
      assert_(Boolean(retry.txn_id), 'Expected retry after DELETED to succeed');
    });

    // TC-07: Validation checks
    test_('TC-07', 'Rejects amount <= 0 and same-account TRANSFER', function () {
      let rejectedZero = false;
      try {
        TransactionService.createTransaction({
          txn_date: testDate,
          user_id: userId,
          type: TXN_TYPE.EXPENSE,
          amount: 0,
          from_account_id: cashAcc.account_id,
          category_id: expCat.category_id,
          payment_method: PAYMENT_METHOD.CASH,
          status: TXN_STATUS.CONFIRMED
        }, userId);
      } catch (err) {
        rejectedZero = true;
      }
      assert_(rejectedZero, 'Expected amount <= 0 to throw');

      let rejectedSameAcc = false;
      try {
        TransactionService.createTransaction({
          txn_date: testDate,
          user_id: userId,
          type: TXN_TYPE.TRANSFER,
          amount: 100,
          from_account_id: bankAcc.account_id,
          to_account_id: bankAcc.account_id,
          payment_method: PAYMENT_METHOD.ATM_WITHDRAW,
          status: TXN_STATUS.CONFIRMED
        }, userId);
      } catch (err) {
        rejectedSameAcc = true;
      }
      assert_(rejectedSameAcc, 'Expected same-account TRANSFER to throw');
    });
  } finally {
    // Cleanup: Soft-delete every synthetic test row created in this run.
    createdIds.forEach(function (id) {
      try {
        TransactionService.softDeleteTransaction(id);
      } catch (err) {
        logEvent_('SmokeTests', 'cleanup_failed', { txn_id: id, error: String(err) });
      }
    });
  }

  // TC-06: Verify balances returned to starting values after Soft Delete cleanup
  test_('TC-06', 'Soft Delete restores account balances cleanly', function () {
    const afterCleanup = DashboardService.getSummary({ month: testMonth });
    const endCashBal = getBalance_(afterCleanup, cashAcc.account_id);
    const endBankBal = getBalance_(afterCleanup, bankAcc.account_id);
    assert_(Math.abs(endCashBal - startCashBal) < 0.001, 'Cash balance did not restore: ' + endCashBal + ' vs ' + startCashBal);
    assert_(Math.abs(endBankBal - startBankBal) < 0.001, 'Bank balance did not restore: ' + endBankBal + ' vs ' + startBankBal);
  });

  const allPassed = results.every(function (r) { return r.ok; });
  const summary = {
    ok: allPassed,
    passed: results.filter(function (r) { return r.ok; }).length,
    total: results.length,
    cleanedUpRows: createdIds.length,
    results: results
  };
  console.log(JSON.stringify(summary, null, 2));
  return summary;
}
