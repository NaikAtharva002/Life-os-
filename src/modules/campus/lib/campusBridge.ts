/**
 * LIFE OS <-> Campus (VITB Events) Read & Integration Bridge
 *
 * Exposes live or local-preview campus event summaries for Dashboard widgets
 * and RIT AI queries without leaking private financial data into Campus views.
 */

import {
  DEFAULT_STUDENT,
  SEED_ANNOUNCEMENTS,
  SEED_CLUBS,
  SEED_DEADLINES,
  SEED_EVENTS,
  SEED_NOTIFICATIONS,
  SEED_REGISTRATIONS,
} from '../data/seedCatalog';
import { getApiHealthInfo } from '../services/apiClient';
import type {
  AnnouncementItem,
  ClubProfile,
  DeadlineItem,
  EventItem,
  NotificationItem,
  RegistrationRecord,
} from '../types/domain';

const STORAGE_KEY = 'vitb-events-platform-v2';

export interface CampusDashboardSummary {
  dataSourceMode: 'remote' | 'local-preview';
  hasDemoSeedData: boolean;
  approvedEventsCount: number;
  upcomingEvents: EventItem[];
  registeredEventsCount: number;
  registeredItems: Array<{ event: EventItem; registration: RegistrationRecord }>;
  savedEventsCount: number;
  savedEvents: EventItem[];
  deadlines: DeadlineItem[];
  recentAnnouncements: AnnouncementItem[];
  unreadNotificationsCount: number;
  notifications: NotificationItem[];
  clubsCount: number;
}

interface StoredCampusShape {
  events?: EventItem[];
  registrations?: RegistrationRecord[];
  bookmarkedIds?: string[];
  clubs?: ClubProfile[];
  announcements?: AnnouncementItem[];
  notifications?: NotificationItem[];
}

export function getCampusDashboardSummary(): CampusDashboardSummary {
  const apiHealth = getApiHealthInfo();
  let parsed: StoredCampusShape | null = null;
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(STORAGE_KEY) : null;
    if (raw) {
      parsed = JSON.parse(raw) as StoredCampusShape;
    }
  } catch {
    parsed = null;
  }

  const events = parsed?.events ?? SEED_EVENTS;
  const registrations = parsed?.registrations ?? SEED_REGISTRATIONS;
  const bookmarkedIds = parsed?.bookmarkedIds ?? ['evt-aerospace', 'evt-gemini-bharat'];
  const announcements = parsed?.announcements ?? SEED_ANNOUNCEMENTS;
  const notifications = parsed?.notifications ?? SEED_NOTIFICATIONS;
  const clubs = parsed?.clubs ?? SEED_CLUBS;

  const approvedEvents = events
    .filter((e) => e.status === 'approved')
    .slice()
    .sort((a, b) => `${a.date}T${a.startTime}`.localeCompare(`${b.date}T${b.startTime}`));

  const studentRegs = registrations.filter(
    (r) => r.studentId === DEFAULT_STUDENT.regNo && r.passStatus !== 'cancelled'
  );

  const registeredItems = studentRegs
    .map((registration) => {
      const event = events.find((e) => e.id === registration.eventId);
      return event ? { event, registration } : null;
    })
    .filter((x): x is { event: EventItem; registration: RegistrationRecord } => Boolean(x));

  const savedEvents = events.filter((e) => bookmarkedIds.includes(e.id));

  const hasDemoSeedData =
    apiHealth.mode === 'local-preview' &&
    events.some((e) => e.id.startsWith('evt-'));

  return {
    dataSourceMode: apiHealth.mode,
    hasDemoSeedData,
    approvedEventsCount: approvedEvents.length,
    upcomingEvents: approvedEvents.slice(0, 5),
    registeredEventsCount: studentRegs.length,
    registeredItems,
    savedEventsCount: savedEvents.length,
    savedEvents,
    deadlines: SEED_DEADLINES,
    recentAnnouncements: announcements.slice(0, 4),
    unreadNotificationsCount: notifications.filter((n) => !n.read).length,
    notifications,
    clubsCount: clubs.length,
  };
}
