import type { Priority } from './index';

export type OSDomainId =
  | 'command'
  | 'life'
  | 'intelligence'
  | 'development'
  | 'system';

export type EntityKind =
  | 'task'
  | 'goal'
  | 'habit'
  | 'note'
  | 'subject'
  | 'exam'
  | 'assignment'
  | 'project'
  | 'skill'
  | 'workout'
  | 'transaction'
  | 'review';

export interface EntityRef {
  domain: OSDomainId;
  type: EntityKind;
  id: string;
  title: string;
  route?: string;
}

export interface SystemNotification {
  id: string;
  title: string;
  message: string;
  severity: 'info' | 'warning' | 'critical' | 'success';
  domain: OSDomainId;
  sourceType: 'task' | 'academics' | 'finance' | 'goal' | 'habit' | 'review' | 'system';
  sourceId?: string;
  targetView: string;
  createdAt: string;
  isRead: boolean;
  isDismissed?: boolean;
}

export interface CalendarEvent {
  id: string;
  title: string;
  date: string; // YYYY-MM-DD
  startTime?: string; // HH:mm
  endTime?: string;
  kind: 'task' | 'class' | 'exam' | 'assignment' | 'workout' | 'followup' | 'goal';
  domain: OSDomainId;
  priority?: Priority;
  status?: string;
  locationOrMeta?: string;
  targetView: string;
  sourceId: string;
  color?: string;
}

export interface RagDocument {
  id: string;
  title: string;
  content: string;
  sourceType: 'note' | 'task' | 'goal' | 'subject' | 'project' | 'review';
  sourceId: string;
  domain: OSDomainId;
  targetView: string;
  tags: string[];
  updatedAt?: string;
}

export interface RagSearchResult {
  document: RagDocument;
  score: number;
  snippet: string;
  matchedTerms: string[];
}

export interface CausalInsight {
  id: string;
  causeLabel: string;
  effectLabel: string;
  correlationStrength: number; // -1 to 1
  direction: 'positive' | 'negative';
  confidence: 'high' | 'medium' | 'low';
  sampleSize: number;
  explanation: string;
  domains: [OSDomainId, OSDomainId];
}

export interface PredictiveInsight {
  id: string;
  title: string;
  domain: OSDomainId;
  riskLevel: 'critical' | 'warning' | 'healthy';
  horizonDays: number;
  projectedOutcome: string;
  metricValue: string;
  targetView: string;
}

export interface RecommendationItem {
  id: string;
  title: string;
  rationale: string;
  impact: 'high' | 'medium' | 'low';
  domain: OSDomainId;
  actionLabel: string;
  targetView: string;
  actionPayload?: {
    type: 'navigate' | 'focus_task' | 'create_task' | 'reschedule_overdue';
    id?: string;
    title?: string;
  };
}

export interface PerformanceSnapshot {
  overallScore: number;
  taskExecutionRate: number;
  habitConsistencyRate: number;
  goalVelocity: number;
  academicHealth: number | null;
  financialSavingsRate: number;
  focusMinutesLogged: number;
  streakMomentum: number;
}

export interface SystemIntegrationsConfig {
  geminiEnabled: boolean;
  browserNotifications: boolean;
  obsidianAutoTag: boolean;
  calendarSyncIcs: boolean;
}

export interface SystemSecurityConfig {
  maskApiKey: boolean;
  confirmDestructiveActions: boolean;
  localOnlyMode: boolean;
}
