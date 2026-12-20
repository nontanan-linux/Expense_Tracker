/**
 * DashboardService.gs
 * Computes summary KPIs, member/category breakdowns, and account/cash balances
 * strictly from CONFIRMED transactions (Blueprint Section 6.5 & 7.1).
 */

const DashboardService = (function () {
  function round2_(n) {
    return Math.round((Number(n) || 0) * 100) / 100;
  }

  /**
   * Computes dashboard summary for an optional month (YYYY-MM).
   * Account balances are ALWAYS calculated cumulatively from initial_balance.
   * @param {Object=} options { month: 'YYYY-MM' }
   * @returns {Object}
   */
  function getSummary(options) {
    const opts = options || {};
    const targetMonth = String(opts.month || formatDateYmd_(new Date()).slice(0, 7)).trim();

    const users = SheetRepository.getAllRows(SHEET_NAMES.USERS);
    const accounts = SheetRepository.getAllRows(SHEET_NAMES.ACCOUNTS);
    const categories = SheetRepository.getAllRows(SHEET_NAMES.CATEGORIES);
    const txns = SheetRepository.getAllRows(SHEET_NAMES.TRANSACTIONS);

    const userMap = {};
    users.forEach(function (u) { userMap[u.user_id] = u; });

    const catMap = {};
    categories.forEach(function (c) { catMap[c.category_id] = c; });

    // Initialize cumulative balance accumulators per account.
    const accountBalances = {};
    accounts.forEach(function (a) {
      accountBalances[a.account_id] = {
        account_id: a.account_id,
        account_name: a.account_name,
        account_type: a.account_type,
        owner_user_id: a.owner_user_id,
        owner_name: userMap[a.owner_user_id] ? userMap[a.owner_user_id].display_name : a.owner_user_id,
        status: a.status,
        initial_balance: round2_(a.initial_balance),
        in_income: 0,
        in_transfer: 0,
        out_expense: 0,
        out_transfer: 0,
        balance: round2_(a.initial_balance)
      };
    });

    let totalIncomeMonth = 0;
    let totalExpenseMonth = 0;
    let pendingCount = 0;
    const byMember = {};
    const byCategory = {};

    txns.forEach(function (t) {
      const status = String(t.status || '').toUpperCase();
      if (status === TXN_STATUS.PENDING) {
        pendingCount++;
        return;
      }
      if (status !== TXN_STATUS.CONFIRMED) return;

      const amt = round2_(t.amount);
      const type = String(t.type || '').toUpperCase();
      const fromId = String(t.from_account_id || '').trim();
      const toId = String(t.to_account_id || '').trim();

      // Cumulative account balance formula (Blueprint 7.1):
      // initial_balance + INCOME(to) + TRANSFER(to) - EXPENSE(from) - TRANSFER(from)
      if (type === TXN_TYPE.INCOME && toId && accountBalances[toId]) {
        accountBalances[toId].in_income = round2_(accountBalances[toId].in_income + amt);
      } else if (type === TXN_TYPE.EXPENSE && fromId && accountBalances[fromId]) {
        accountBalances[fromId].out_expense = round2_(accountBalances[fromId].out_expense + amt);
      } else if (type === TXN_TYPE.TRANSFER) {
        if (toId && accountBalances[toId]) {
          accountBalances[toId].in_transfer = round2_(accountBalances[toId].in_transfer + amt);
        }
        if (fromId && accountBalances[fromId]) {
          accountBalances[fromId].out_transfer = round2_(accountBalances[fromId].out_transfer + amt);
        }
      }

      // Monthly aggregations
      const txnMonth = String(t.txn_date || '').slice(0, 7);
      if (targetMonth && txnMonth !== targetMonth) return;

      if (type === TXN_TYPE.INCOME) {
        totalIncomeMonth = round2_(totalIncomeMonth + amt);
      } else if (type === TXN_TYPE.EXPENSE) {
        totalExpenseMonth = round2_(totalExpenseMonth + amt);
      }

      // By member breakdown (exclude TRANSFER from household income/expense totals)
      if (type === TXN_TYPE.INCOME || type === TXN_TYPE.EXPENSE) {
        const uid = t.user_id || 'UNKNOWN';
        if (!byMember[uid]) {
          byMember[uid] = {
            user_id: uid,
            display_name: userMap[uid] ? userMap[uid].display_name : uid,
            income: 0,
            expense: 0,
            net: 0
          };
        }
        if (type === TXN_TYPE.INCOME) byMember[uid].income = round2_(byMember[uid].income + amt);
        if (type === TXN_TYPE.EXPENSE) byMember[uid].expense = round2_(byMember[uid].expense + amt);
        byMember[uid].net = round2_(byMember[uid].income - byMember[uid].expense);

        const cid = t.category_id || 'UNCATEGORIZED';
        const catKey = type + ':' + cid;
        if (!byCategory[catKey]) {
          byCategory[catKey] = {
            category_id: cid,
            category_name: catMap[cid] ? catMap[cid].category_name : 'ไม่ระบุหมวดหมู่',
            type: type,
            amount: 0,
            budget_limit: catMap[cid] && catMap[cid].budget_limit !== '' ? round2_(catMap[cid].budget_limit) : null
          };
        }
        byCategory[catKey].amount = round2_(byCategory[catKey].amount + amt);
      }
    });

    const balancesList = Object.keys(accountBalances).map(function (id) {
      const b = accountBalances[id];
      b.balance = round2_(b.initial_balance + b.in_income + b.in_transfer - b.out_expense - b.out_transfer);
      return b;
    });

    const memberList = Object.keys(byMember).map(function (k) { return byMember[k]; });
    const categoryList = Object.keys(byCategory)
      .map(function (k) { return byCategory[k]; })
      .sort(function (a, b) { return b.amount - a.amount; });

    return {
      month: targetMonth,
      pendingCount: pendingCount,
      totals: {
        income: totalIncomeMonth,
        expense: totalExpenseMonth,
        net: round2_(totalIncomeMonth - totalExpenseMonth)
      },
      accounts: balancesList,
      cashWallets: balancesList.filter(function (a) { return a.account_type === ACCOUNT_TYPE.CASH; }),
      bankAccounts: balancesList.filter(function (a) { return a.account_type === ACCOUNT_TYPE.BANK; }),
      byMember: memberList,
      byCategory: categoryList
    };
  }

  return {
    getSummary: getSummary
  };
})();
