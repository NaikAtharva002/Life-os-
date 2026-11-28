import React, { useEffect, useState } from 'react';
import {
  ArrowDownUp,
  Bell,
  Landmark,
  LineChart,
  PiggyBank,
  Plus,
  Settings as SettingsIcon,
  ShieldCheck,
  Sparkles,
  Target,
  Upload,
  Wallet,
  CalendarClock,
} from 'lucide-react';
import useStore from '../../store/useStore';
import { Transaction } from './types';
import {
  authService,
  countUnimportedLegacyFinanceRecords,
  importLegacyFinanceIntoPaisa,
  initFinanceRuntime,
  isSupabaseConfigured,
  store,
  subscribeFinanceRuntime,
} from './lib/financeBridge';
import { DashboardPage } from './pages/DashboardPage';
import { TransactionList } from './components/transactions/TransactionList';
import { BudgetManager } from './components/budgets/BudgetManager';
import { SavingsGoalsList } from './components/budgets/SavingsGoalsList';
import { RecurringPage } from './pages/RecurringPage';
import { BankAccountsPage } from './pages/BankAccountsPage';
import { MonthlyReportView } from './components/analytics/MonthlyReportView';
import { AIInsightsView } from './components/analytics/AIInsightsView';
import { SettingsPage as PaisaSettingsPage } from './pages/SettingsPage';
import { TransactionForm } from './components/transactions/TransactionForm';
import { CsvImportModal } from './components/transactions/CsvImportModal';
import { OnboardingWizard } from './components/onboarding/OnboardingWizard';
import { NotificationCenter } from './components/notifications/NotificationCenter';
import { SyncStatusBadge } from './components/common/SyncStatusBadge';
import { Modal } from './components/common/Modal';
import { ToastContainer } from './components/common/Toast';
import { FinanceAuthModal } from './components/auth/FinanceAuthModal';
import { showToast } from './components/common/Toast';

export type FinanceSection =
  | 'dashboard'
  | 'transactions'
  | 'budgets'
  | 'goals'
  | 'recurring'
  | 'accounts'
  | 'analytics'
  | 'insights';

const SECTION_TABS: Array<{
  id: FinanceSection;
  viewId: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'dashboard', viewId: 'finance', label: 'Dashboard', icon: Wallet },
  { id: 'transactions', viewId: 'finance-transactions', label: 'Transactions', icon: ArrowDownUp },
  { id: 'budgets', viewId: 'finance-budgets', label: 'Budgets', icon: Target },
  { id: 'goals', viewId: 'finance-goals', label: 'Savings Goals', icon: PiggyBank },
  { id: 'recurring', viewId: 'finance-recurring', label: 'Recurring', icon: CalendarClock },
  { id: 'accounts', viewId: 'finance-accounts', label: 'Bank Accounts', icon: Landmark },
  { id: 'analytics', viewId: 'finance-analytics', label: 'Analytics', icon: LineChart },
  { id: 'insights', viewId: 'finance-insights', label: 'AI Insights', icon: Sparkles },
];

export const FinanceModulePage: React.FC<{ section: FinanceSection }> = ({ section }) => {
  const setActiveView = useStore((s) => s.setActiveView);
  const legacyTxs = useStore((s) => s.financeTransactions);
  const legacyBudgets = useStore((s) => s.financeBudgets);
  const legacyGoals = useStore((s) => s.savingsGoals);
  const addToast = useStore((s) => s.addToast);

  const [, setTick] = useState(0);
  const [isTxFormOpen, setIsTxFormOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [isImportOpen, setIsImportOpen] = useState(false);
  const [isNotifOpen, setIsNotifOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [isOnboardingOpen, setIsOnboardingOpen] = useState(false);

  useEffect(() => {
    initFinanceRuntime();
    return subscribeFinanceRuntime(() => setTick((t) => t + 1));
  }, []);

  const notifs = store.getNotificationPreferences();
  const user = store.getUser();
  const session = authService.getCurrentSession();
  const unimportedLegacyCount = countUnimportedLegacyFinanceRecords(
    legacyTxs,
    legacyBudgets,
    legacyGoals
  );

  const handleOpenAdd = () => {
    setEditingTx(null);
    setIsTxFormOpen(true);
  };

  const handleEditTx = (tx: Transaction) => {
    setEditingTx(tx);
    setIsTxFormOpen(true);
  };

  const handleImportLegacy = () => {
    const res = importLegacyFinanceIntoPaisa(legacyTxs, legacyBudgets, legacyGoals);
    addToast({
      type: 'success',
      title: 'Legacy Records Imported',
      message: `Imported ${res.importedTransactions} transactions, ${res.importedBudgets} budgets, and ${res.importedGoals} savings goals into PAISA.`,
    });
    setTick((t) => t + 1);
  };

  return (
    <div className="finance-scope space-y-5 animate-fade-in">
      {/* Unified Inline Finance Header & Navigation Strip (No duplicate app shell/sidebar) */}
      <div className="paisa-card p-3 sm:p-4 flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 flex-wrap">
            <span className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
              PAISA Finance
            </span>
            <SyncStatusBadge />
            <button
              type="button"
              onClick={() => setIsAuthModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[var(--bg-subtle)] border border-[var(--border-default)] text-[var(--text-primary)] hover:border-[var(--border-light)] transition-colors"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-[var(--status-success)]" />
              <span>
                {isSupabaseConfigured && session && session.user.id !== 'usr_me'
                  ? `Cloud: ${user.display_name}`
                  : session && session.user.id !== 'usr_me'
                  ? `Vault: ${user.display_name}`
                  : 'Local Vault'}
              </span>
            </button>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => setIsImportOpen(true)}
              className="btn btn-secondary btn-sm"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Import</span>
            </button>
            <button
              type="button"
              onClick={handleOpenAdd}
              className="btn btn-primary btn-sm"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Entry</span>
            </button>
            <div className="relative">
              <button
                type="button"
                onClick={() => setIsNotifOpen((prev) => !prev)}
                aria-label="Finance Notifications"
                className="btn btn-secondary btn-icon"
              >
                <Bell className="w-4 h-4" />
              </button>
              {isNotifOpen && <NotificationCenter onClose={() => setIsNotifOpen(false)} />}
            </div>
            <button
              type="button"
              onClick={() => setIsSettingsOpen(true)}
              aria-label="Finance Preferences"
              className="btn btn-secondary btn-icon"
            >
              <SettingsIcon className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Sub-view Pill Tabs */}
        <div
          className="flex items-center gap-1.5 overflow-x-auto pb-0.5"
          role="tablist"
          aria-label="Finance sections"
        >
          {SECTION_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = section === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveView(tab.viewId)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors ${
                  active
                    ? 'bg-[var(--accent-primary)] text-white shadow-xs'
                    : 'bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Non-destructive Legacy LIFE OS Finance Import Prompt (only if real unimported records exist) */}
      {unimportedLegacyCount > 0 && (
        <div className="paisa-card p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-[var(--accent-border)]">
          <div className="text-xs text-[var(--text-secondary)]">
            <strong className="text-[var(--text-primary)]">
              {unimportedLegacyCount} legacy LIFE OS finance record(s) detected
            </strong>{' '}
            in local IndexedDB. Import them once without duplicates into PAISA?
          </div>
          <button type="button" onClick={handleImportLegacy} className="btn btn-secondary btn-sm shrink-0">
            Import into PAISA
          </button>
        </div>
      )}

      {/* Active Finance Section */}
      {section === 'dashboard' && (
        <DashboardPage
          onOpenAddExpense={handleOpenAdd}
          onOpenAddIncome={handleOpenAdd}
          onOpenImport={() => setIsImportOpen(true)}
          onOpenInsights={() => setActiveView('finance-insights')}
          onEditTransaction={handleEditTx}
          onNavigateToBills={() => setActiveView('finance-recurring')}
          onNavigateToBudgets={() => setActiveView('finance-budgets')}
          onNavigateToGoals={() => setActiveView('finance-goals')}
          currentTone={notifs.preferred_tone}
        />
      )}

      {section === 'transactions' && (
        <TransactionList
          onAddTransaction={handleOpenAdd}
          onEditTransaction={handleEditTx}
          onOpenCsvImport={() => setIsImportOpen(true)}
        />
      )}

      {section === 'budgets' && <BudgetManager />}

      {section === 'goals' && <SavingsGoalsList />}

      {section === 'recurring' && <RecurringPage />}

      {section === 'accounts' && <BankAccountsPage />}

      {section === 'analytics' && <MonthlyReportView />}

      {section === 'insights' && (
        <AIInsightsView
          onNavigateToBudgets={() => setActiveView('finance-budgets')}
          onNavigateToGoals={() => setActiveView('finance-goals')}
          onNavigateToBills={() => setActiveView('finance-recurring')}
          onNavigateToSettings={() => setIsSettingsOpen(true)}
          onNavigateToAnalytics={() => setActiveView('finance-analytics')}
        />
      )}

      {/* Modals */}
      <Modal
        isOpen={isTxFormOpen}
        onClose={() => {
          setIsTxFormOpen(false);
          setEditingTx(null);
        }}
        title={editingTx ? 'Edit Transaction' : 'New Financial Transaction'}
        maxWidth="max-w-lg"
      >
        <TransactionForm
          initialData={editingTx}
          onSuccess={() => {
            setIsTxFormOpen(false);
            setEditingTx(null);
            setTick((t) => t + 1);
          }}
          onCancel={() => {
            setIsTxFormOpen(false);
            setEditingTx(null);
          }}
        />
      </Modal>

      <Modal
        isOpen={isImportOpen}
        onClose={() => setIsImportOpen(false)}
        title="Import Bank Statements (CSV / XLSX / JSON / PDF)"
        maxWidth="max-w-2xl"
      >
        <CsvImportModal
          onSuccess={(count) => {
            setIsImportOpen(false);
            showToast({
              type: 'success',
              title: 'Statement Imported',
              message: `${count} new transactions added to PAISA.`,
            });
            setTick((t) => t + 1);
          }}
          onClose={() => setIsImportOpen(false)}
        />
      </Modal>

      <Modal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        title="PAISA Engine & UPI Tracker Settings"
        maxWidth="max-w-3xl"
      >
        <div className="space-y-4">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => {
                setIsSettingsOpen(false);
                setIsOnboardingOpen(true);
              }}
              className="btn btn-secondary btn-sm"
            >
              Launch Daily Budget Calibration Wizard
            </button>
          </div>
          <PaisaSettingsPage />
        </div>
      </Modal>

      <Modal
        isOpen={isOnboardingOpen}
        onClose={() => setIsOnboardingOpen(false)}
        title="Calibrate Monthly & Daily Reality Budget"
        maxWidth="max-w-2xl"
      >
        <OnboardingWizard
          onComplete={() => {
            setIsOnboardingOpen(false);
            setTick((t) => t + 1);
          }}
        />
      </Modal>

      <FinanceAuthModal
        isOpen={isAuthModalOpen}
        onClose={() => setIsAuthModalOpen(false)}
        onAuthChanged={() => setTick((t) => t + 1)}
      />

      <ToastContainer />
    </div>
  );
};

export default FinanceModulePage;
