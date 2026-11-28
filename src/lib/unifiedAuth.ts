/**
 * Unified Identity, Account Linking & Role-Based Access Control (RBAC)
 *
 * Architectural guarantees:
 * 1. LIFE OS local identity, PAISA financial authentication (Supabase Auth / local SHA-256 vault),
 *    and VITB Events Campus roles ('student' | 'club' | 'admin') are modeled explicitly.
 * 2. Financial records belong strictly to the active authenticated PAISA identity and are never
 *    exposed to Campus Club or University Admin portals.
 * 3. Production Campus role checks prefer Supabase verified `app_metadata.campus_role` claims
 *    (never mutable `user_metadata`). When no verified role claim is present, LIFE OS runs
 *    Campus RBAC in an explicit, clearly labeled Local Preview mode.
 */

export type CampusRole = 'student' | 'club' | 'admin';

export type FinanceAuthMode = 'supabase-cloud' | 'local-vault' | 'guest-local';

export interface AccountLinkRecord {
  financeUserId: string;
  financeEmail?: string;
  financeDisplayName?: string;
  linkedAt: string;
}

export interface UnifiedAuthSnapshot {
  campusRole: CampusRole;
  campusRoleSource: 'verified-claim' | 'local-preview';
  financeLink: AccountLinkRecord | null;
}

const CAMPUS_ROLE_KEY = 'lifeos_campus_preview_role';
const FINANCE_LINK_KEY = 'lifeos_finance_account_link';

type AuthListener = () => void;
const listeners = new Set<AuthListener>();

let cachedVerifiedRole: CampusRole | null = null;

function notify() {
  listeners.forEach((cb) => cb());
}

export function normalizeCampusRole(raw: unknown): CampusRole | null {
  if (raw === 'student' || raw === 'club' || raw === 'admin') {
    return raw;
  }
  return null;
}

export function canAccessClubWorkspace(role: CampusRole): boolean {
  return role === 'club' || role === 'admin';
}

export function canAccessAdminWorkspace(role: CampusRole): boolean {
  return role === 'admin';
}

/**
 * Private financial data belongs only to the active authenticated Finance identity
 * and must never be leaked into public Campus, Club, or University Admin portals.
 */
export function canAccessPrivateFinanceContext(context: 'personal' | 'club' | 'admin'): boolean {
  return context === 'personal';
}

export function getCampusPreviewRole(): CampusRole {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(CAMPUS_ROLE_KEY) : null;
    return normalizeCampusRole(raw) || 'student';
  } catch {
    return 'student';
  }
}

export function setCampusPreviewRole(role: CampusRole): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(CAMPUS_ROLE_KEY, role);
    }
  } catch {
    // Ignore storage errors in restricted environments
  }
  notify();
}

export function setVerifiedCampusRoleFromClaims(appMetadata?: Record<string, unknown> | null): void {
  const claim = appMetadata ? normalizeCampusRole(appMetadata.campus_role) : null;
  if (cachedVerifiedRole !== claim) {
    cachedVerifiedRole = claim;
    notify();
  }
}

export function getActiveCampusRole(): {
  role: CampusRole;
  source: 'verified-claim' | 'local-preview';
} {
  if (cachedVerifiedRole) {
    return { role: cachedVerifiedRole, source: 'verified-claim' };
  }
  return { role: getCampusPreviewRole(), source: 'local-preview' };
}

export function getFinanceAccountLink(): AccountLinkRecord | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem(FINANCE_LINK_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<AccountLinkRecord>;
    if (!parsed || typeof parsed.financeUserId !== 'string') return null;
    return {
      financeUserId: parsed.financeUserId,
      financeEmail: parsed.financeEmail,
      financeDisplayName: parsed.financeDisplayName,
      linkedAt: parsed.linkedAt || new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

export function linkFinanceAccountToLifeOs(record: Omit<AccountLinkRecord, 'linkedAt'>): AccountLinkRecord {
  const next: AccountLinkRecord = {
    ...record,
    linkedAt: new Date().toISOString(),
  };
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(FINANCE_LINK_KEY, JSON.stringify(next));
    }
  } catch {
    // Ignore storage errors
  }
  notify();
  return next;
}

export function unlinkFinanceAccountFromLifeOs(): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(FINANCE_LINK_KEY);
    }
  } catch {
    // Ignore storage errors
  }
  notify();
}

export function getUnifiedAuthSnapshot(): UnifiedAuthSnapshot {
  const { role, source } = getActiveCampusRole();
  return {
    campusRole: role,
    campusRoleSource: source,
    financeLink: getFinanceAccountLink(),
  };
}

export function subscribeUnifiedAuth(listener: AuthListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
