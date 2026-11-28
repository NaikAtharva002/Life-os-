/**
 * LIFE OS <-> PAISA Finance Integration Bridge
 *
 * Keeps PAISA's authoritative integer-paise storage, IndexedDB outbox (`paisa_offline_db`),
 * and Supabase Cloud RLS sync engine cleanly separated from LIFE OS's Dexie database,
 * while exposing reactive summaries, confirmation-safe AI transaction entry, and
 * non-destructive one-way import for pre-existing legacy LIFE OS finance entries.
 */

import { store, subscribeToStore } from './storage';
import { authService, type AuthSession } from './authService';
import { isSupabaseConfigured, supabase } from './supabaseClient';
import { syncEngine } from './sync/syncEngine';
import { upiTrackerBridge } from './upiTrackerBridge';
import {
  addMoney,
  calculateDailyIncomeEquivalent,
  calculateDailyReport,
  calculateTotalIncome,
  calculateTotalSpending,
  formatINR,
  getEffectiveDailyBudget,
  isSpendingExpense,
  roundPaise,
} from './calculations';
import { calculateMonthEndForecast, calculatePendingRecurringBills } from './forecasting';
import { suggestCategory } from './categorization';
import { toLocalDateString, todayLocal } from '../../../lib/dates';
import type {
  FinanceBudget,
  FinanceTransaction,
  SavingsGoal as LegacySavingsGoal,
} from '../../../types';
import type { PaymentMethod, RecurringPayment, SavingsGoal, Transaction } from '../types';
import {
  linkFinanceAccountToLifeOs,
  setVerifiedCampusRoleFromClaims,
} from '../../../lib/unifiedAuth';

const LEGACY_IMPORTED_IDS_KEY = 'lifeos_paisa_legacy_imported_ids';

let initialized = false;

export function initFinanceRuntime(): () => void {
  if (!initialized) {
    initialized = true;
    authService.init();
    upiTrackerBridge.init();

    // Sync Supabase session app_metadata claim into Campus RBAC if present
    if (isSupabaseConfigured && supabase) {
      supabase.auth
        .getSession()
        .then(({ data }) => {
          setVerifiedCampusRoleFromClaims(
            data.session?.user?.app_metadata as Record<string, unknown> | undefined
          );
        })
        .catch(() => {});
      supabase.auth.onAuthStateChange((_event, session) => {
        setVerifiedCampusRoleFromClaims(
          session?.user?.app_metadata as Record<string, unknown> | undefined
        );
      });
    }
  }
  return () => {
    // Keep runtime listeners alive across view changes inside LIFE OS
  };
}

export function subscribeFinanceRuntime(listener: () => void): () => void {
  const unsubStore = subscribeToStore(listener);
  const unsubSync = syncEngine.subscribe(() => listener());
  return () => {
    unsubStore();
    unsubSync();
  };
}

export interface FinanceBudgetSummaryItem {
  id: string;
  categoryName: string;
  spent: number;
  limit: number;
  pct: number;
  isExceeded: boolean;
}

export interface FinanceDashboardSummary {
  hasData: boolean;
  userId: string;
  displayName: string;
  authMode: 'supabase-cloud' | 'local-vault' | 'guest-local';
  totalBalance: number;
  accountsCount: number;
  monthlyIncome: number;
  monthlyExpense: number;
  netCashflow: number;
  dailyBudgetLimit: number;
  dailySpent: number;
  dailyRemaining: number;
  budgetUtilizationPct: number;
  activeBudgets: FinanceBudgetSummaryItem[];
  savingsGoals: SavingsGoal[];
  totalSaved: number;
  totalSavingsTarget: number;
  savingsOverallPct: number;
  upcomingBills: RecurringPayment[];
  pendingBillsTotal: number;
  recentTransactions: Transaction[];
  topCategoriesThisMonth: Array<{ name: string; amount: number; pct: number }>;
  monthEndProjectedSpend: number;
  monthEndRiskLevel: string;
}

export function getFinanceDashboardSummary(): FinanceDashboardSummary {
  const user = store.getUser();
  const profile = store.getProfile();
  const notifs = store.getNotificationPreferences();
  const accounts = store.getAccounts();
  const transactions = store.getTransactions();
  const categories = store.getCategories();
  const categoryBudgets = store.getCategoryBudgets();
  const savingsGoals = store.getSavingsGoals();
  const recurring = store.getRecurringPayments();

  const session: AuthSession | null = authService.getCurrentSession();
  const authMode: 'supabase-cloud' | 'local-vault' | 'guest-local' =
    isSupabaseConfigured && session && session.user.auth_provider !== 'guest'
      ? 'supabase-cloud'
      : session && session.user.auth_provider !== 'guest' && !session.user.id.startsWith('usr_me')
      ? 'local-vault'
      : 'guest-local';

  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth() + 1;
  const monthPrefix = `${year}-${String(month).padStart(2, '0')}`;
  const todayStr = todayLocal();

  const monthTxs = transactions.filter((t) =>
    toLocalDateString(new Date(t.transaction_date)).startsWith(monthPrefix)
  );
  const todayTxs = transactions.filter(
    (t) => toLocalDateString(new Date(t.transaction_date)) === todayStr
  );

  const monthlyIncome =
    calculateTotalIncome(monthTxs) || (transactions.length === 0 ? profile.monthly_income : 0);
  const monthlyExpense = calculateTotalSpending(monthTxs);
  const netCashflow = roundPaise(monthlyIncome - monthlyExpense);
  const totalBalance =
    accounts.length > 0
      ? accounts.reduce((acc, a) => addMoney(acc, a.balance || 0), 0)
      : netCashflow;

  const dailySpent = calculateTotalSpending(todayTxs);
  const dailyBudgetLimit = getEffectiveDailyBudget(profile, year, month);
  const report = calculateDailyReport(
    dailyBudgetLimit,
    todayTxs,
    todayStr,
    dailyBudgetLimit,
    notifs.preferred_tone
  );
  const catMap = new Map(categories.map((c) => [c.id, c]));

  const categorySpendMap = new Map<string, number>();
  monthTxs.filter(isSpendingExpense).forEach((t) => {
    categorySpendMap.set(t.category_id, addMoney(categorySpendMap.get(t.category_id) || 0, t.amount));
  });

  const activeBudgets: FinanceBudgetSummaryItem[] = Object.entries(categoryBudgets)
    .filter(([, limit]) => typeof limit === 'number' && limit > 0)
    .map(([categoryId, limit]) => {
      const spent = categorySpendMap.get(categoryId) || 0;
      const pct = limit > 0 ? Math.round((spent / limit) * 100) : 0;
      return {
        id: categoryId,
        categoryName: catMap.get(categoryId)?.name || 'Category',
        spent,
        limit,
        pct,
        isExceeded: spent > limit,
      };
    })
    .sort((a, b) => b.pct - a.pct);

  const monthlySpendCap =
    profile.monthly_spending_target && profile.monthly_spending_target > 0
      ? profile.monthly_spending_target
      : profile.monthly_income > 0
      ? Math.max(0, roundPaise(profile.monthly_income - (profile.savings_target || 0)))
      : activeBudgets.reduce((acc, b) => addMoney(acc, b.limit), 0);

  const budgetUtilizationPct =
    monthlySpendCap > 0 ? Math.min(999, Math.round((monthlyExpense / monthlySpendCap) * 100)) : 0;

  const topCategoriesThisMonth = Array.from(categorySpendMap.entries())
    .map(([catId, amount]) => ({
      name: catMap.get(catId)?.name || 'General',
      amount,
      pct: monthlyExpense > 0 ? Math.round((amount / monthlyExpense) * 100) : 0,
    }))
    .sort((a, b) => b.amount - a.amount);

  const totalSaved = savingsGoals.reduce((acc, g) => addMoney(acc, g.current_amount || 0), 0);
  const totalSavingsTarget = savingsGoals.reduce((acc, g) => addMoney(acc, g.target_amount || 0), 0);
  const savingsOverallPct =
    totalSavingsTarget > 0 ? Math.min(100, Math.round((totalSaved / totalSavingsTarget) * 100)) : 0;

  const upcomingBills = recurring
    .filter((r) => r.is_active)
    .slice()
    .sort((a, b) => a.next_due_date.localeCompare(b.next_due_date));

  const pendingBills = calculatePendingRecurringBills(recurring, year, month, now.getDate());
  const forecast = calculateMonthEndForecast({
    transactions,
    recurringPayments: recurring,
    profile,
    categoryBudgets,
    currentDate: now,
  });

  const hasData =
    transactions.length > 0 ||
    accounts.length > 0 ||
    savingsGoals.length > 0 ||
    recurring.length > 0 ||
    profile.monthly_income > 0;

  return {
    hasData,
    userId: user.id,
    displayName: user.display_name || 'Personal Vault',
    authMode,
    totalBalance,
    accountsCount: accounts.length,
    monthlyIncome,
    monthlyExpense,
    netCashflow,
    dailyBudgetLimit,
    dailySpent,
    dailyRemaining: report.remainingAllowance,
    budgetUtilizationPct,
    activeBudgets,
    savingsGoals,
    totalSaved,
    totalSavingsTarget,
    savingsOverallPct,
    upcomingBills,
    pendingBillsTotal: pendingBills.total,
    recentTransactions: transactions
      .slice()
      .sort((a, b) => b.transaction_date.localeCompare(a.transaction_date))
      .slice(0, 6),
    topCategoriesThisMonth,
    monthEndProjectedSpend: forecast.projectedMonthEndSpent,
    monthEndRiskLevel: forecast.riskLevel,
  };
}

/**
 * Records a confirmed expense or income directly into PAISA's authoritative ledger
 * (used by RIT AI action confirmations so we never split transactions across two ledgers).
 */
export function recordConfirmedPaisaTransaction(params: {
  txType: 'expense' | 'income';
  amount: number;
  description: string;
  categoryLabel: string;
  date: string;
}): Transaction {
  const userId = store.getActiveUserId();
  const categories = store.getCategories();
  const suggestion = suggestCategory(params.description, params.description);
  const exactCat =
    categories.find((c) => c.name.toLowerCase() === params.categoryLabel.toLowerCase()) ||
    categories.find((c) => c.name.toLowerCase().includes(params.categoryLabel.toLowerCase())) ||
    categories.find((c) => c.id === suggestion.categoryId) ||
    categories.find((c) => c.category_type === params.txType) ||
    categories[0];

  const accounts = store.getAccounts(userId);
  const defaultAccount = accounts[0];
  const isoDate = params.date.includes('T') ? params.date : `${params.date}T12:00:00`;

  return store.addTransaction({
    user_id: userId,
    account_id: defaultAccount?.id,
    category_id: exactCat?.id || 'cat_other',
    amount: roundPaise(params.amount),
    transaction_type: params.txType,
    transaction_date: new Date(isoDate).toISOString(),
    merchant: params.description,
    notes: 'Recorded with confirmation via LIFE OS RIT Assistant',
    payment_method: 'UPI',
  });
}

function getImportedLegacyIdSet(): Set<string> {
  try {
    const raw =
      typeof localStorage !== 'undefined' ? localStorage.getItem(LEGACY_IMPORTED_IDS_KEY) : null;
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? new Set(parsed) : new Set();
  } catch {
    return new Set();
  }
}

function saveImportedLegacyIdSet(ids: Set<string>): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(LEGACY_IMPORTED_IDS_KEY, JSON.stringify(Array.from(ids)));
    }
  } catch {
    // Ignore storage errors
  }
}

export function countUnimportedLegacyFinanceRecords(
  legacyTxs: FinanceTransaction[],
  legacyBudgets: FinanceBudget[],
  legacyGoals: LegacySavingsGoal[]
): number {
  const imported = getImportedLegacyIdSet();
  const realTxs = legacyTxs.filter((t) => !t.deletedAt && !t.isDemo && !imported.has(`tx:${t.id}`));
  const realBudgets = legacyBudgets.filter(
    (b) => !b.deletedAt && !b.isDemo && !imported.has(`bd:${b.id}`)
  );
  const realGoals = legacyGoals.filter(
    (g) => !g.deletedAt && !g.isDemo && !imported.has(`sg:${g.id}`)
  );
  return realTxs.length + realBudgets.length + realGoals.length;
}

/**
 * Idempotent one-way import from legacy LifeOS_IndexedDB finance records into PAISA.
 * Prevents duplicate transactions via signature + legacy ID tracking.
 */
export function importLegacyFinanceIntoPaisa(
  legacyTxs: FinanceTransaction[],
  legacyBudgets: FinanceBudget[],
  legacyGoals: LegacySavingsGoal[]
): { importedTransactions: number; importedBudgets: number; importedGoals: number } {
  const userId = store.getActiveUserId();
  const imported = getImportedLegacyIdSet();
  const categories = store.getCategories();
  const existingTxs = store.getTransactions(userId);
  const existingGoals = store.getSavingsGoals(userId);

  let importedTransactions = 0;
  let importedBudgets = 0;
  let importedGoals = 0;

  for (const tx of legacyTxs) {
    if (tx.deletedAt || tx.isDemo) continue;
    const key = `tx:${tx.id}`;
    if (imported.has(key)) continue;

    const alreadyDuplicate = existingTxs.some(
      (e) =>
        roundPaise(e.amount) === roundPaise(tx.amount) &&
        toLocalDateString(new Date(e.transaction_date)) === tx.date &&
        (e.merchant || '').toLowerCase() === (tx.description || '').toLowerCase()
    );

    if (!alreadyDuplicate) {
      const cat =
        categories.find((c) => c.name.toLowerCase() === tx.category.toLowerCase()) ||
        categories.find((c) => c.category_type === tx.type) ||
        categories[0];

      const mapPaymentMethod = (
        m: FinanceTransaction['paymentMethod']
      ): PaymentMethod => {
        if (m === 'Credit Card') return 'Credit card';
        if (m === 'Debit Card') return 'Debit card';
        if (m === 'Bank Transfer') return 'Net banking';
        return m;
      };

      store.addTransaction({
        user_id: userId,
        category_id: cat?.id || 'cat_other',
        amount: roundPaise(tx.amount),
        transaction_type: tx.type,
        transaction_date: new Date(`${tx.date}T12:00:00`).toISOString(),
        merchant: tx.description,
        notes: 'Imported from LIFE OS legacy ledger',
        payment_method: mapPaymentMethod(tx.paymentMethod),
      });
      importedTransactions += 1;
    }

    imported.add(key);
  }

  for (const b of legacyBudgets) {
    if (b.deletedAt || b.isDemo) continue;
    const key = `bd:${b.id}`;
    if (imported.has(key)) continue;
    const cat = categories.find((c) => c.name.toLowerCase() === b.category.toLowerCase());
    if (cat && b.monthlyLimit > 0) {
      store.updateCategoryBudget(cat.id, roundPaise(b.monthlyLimit));
      importedBudgets += 1;
    }
    imported.add(key);
  }

  for (const sg of legacyGoals) {
    if (sg.deletedAt || sg.isDemo) continue;
    const key = `sg:${sg.id}`;
    if (imported.has(key)) continue;
    const dup = existingGoals.some((g) => g.name.toLowerCase() === sg.title.toLowerCase());
    if (!dup && sg.targetAmount > 0) {
      store.addSavingsGoal(
        {
          name: sg.title,
          target_amount: roundPaise(sg.targetAmount),
          current_amount: roundPaise(sg.currentAmount),
          target_date: sg.targetDate || todayLocal(),
          icon: '🎯',
          category: 'general',
        },
        userId
      );
      importedGoals += 1;
    }
    imported.add(key);
  }

  saveImportedLegacyIdSet(imported);
  return { importedTransactions, importedBudgets, importedGoals };
}

export function linkCurrentPaisaAccountToLifeOs(): void {
  const user = store.getUser();
  linkFinanceAccountToLifeOs({
    financeUserId: user.id,
    financeEmail: user.email,
    financeDisplayName: user.display_name,
  });
}

export {
  formatINR,
  calculateDailyIncomeEquivalent,
  store,
  authService,
  syncEngine,
  isSupabaseConfigured,
};
