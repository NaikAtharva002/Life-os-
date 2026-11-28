import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import useStore from '../../../store/useStore';
import { getApiHealthInfo, eventsRepository } from '../services/apiClient';
import {
  DEFAULT_STUDENT,
  SEED_ACTIVITY,
  SEED_ANNOUNCEMENTS,
  SEED_CLUBS,
  SEED_DEADLINES,
  SEED_EVENTS,
  SEED_NOTIFICATIONS,
  SEED_REGISTRATIONS,
  SEED_VENUES,
  SEED_VOLUNTEERS,
} from '../data/seedCatalog';
import type {
  ActivityItem,
  AnnouncementItem,
  ApprovalStatus,
  ClubProfile,
  DataSimulationMode,
  DeadlineItem,
  EventItem,
  NotificationItem,
  RegistrationRecord,
  StudentProfile,
  Venue,
  VolunteerMember,
} from '../types/domain';

export interface ToastMessage {
  id: string;
  title: string;
  description?: string;
  tone?: 'default' | 'success' | 'warning' | 'danger';
}

export interface VenueConflict {
  venueId: string;
  venueName: string;
  date: string;
  eventA: EventItem;
  eventB: EventItem;
}

interface PersistedState {
  events: EventItem[];
  registrations: RegistrationRecord[];
  bookmarkedIds: string[];
  clubs: ClubProfile[];
  volunteers: VolunteerMember[];
  announcements: AnnouncementItem[];
  notifications: NotificationItem[];
  activities: ActivityItem[];
}

const STORAGE_KEY = 'vitb-events-platform-v2';
const PREVIEW_MODE_KEY = 'vitb-events-preview-enabled';

function rewriteSeedImages(ev: EventItem): EventItem {
  if (ev.posterUrl && ev.posterUrl.startsWith('/images/') && !ev.posterUrl.startsWith('/images/campus/')) {
    return { ...ev, posterUrl: ev.posterUrl.replace('/images/', '/images/campus/') };
  }
  return ev;
}

function loadInitialState(): PersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedState>;
      if (parsed.events && parsed.registrations && parsed.clubs) {
        return {
          events: parsed.events.map(rewriteSeedImages),
          registrations: parsed.registrations,
          bookmarkedIds: parsed.bookmarkedIds ?? ['evt-aerospace', 'evt-gemini-bharat'],
          clubs: parsed.clubs,
          volunteers: parsed.volunteers ?? SEED_VOLUNTEERS,
          announcements: parsed.announcements ?? SEED_ANNOUNCEMENTS,
          notifications: parsed.notifications ?? SEED_NOTIFICATIONS,
          activities: parsed.activities ?? SEED_ACTIVITY,
        };
      }
    }
  } catch {
    // ignore corrupted local storage
  }

  return {
    events: SEED_EVENTS,
    registrations: SEED_REGISTRATIONS,
    bookmarkedIds: ['evt-aerospace', 'evt-gemini-bharat'],
    clubs: SEED_CLUBS,
    volunteers: SEED_VOLUNTEERS,
    announcements: SEED_ANNOUNCEMENTS,
    notifications: SEED_NOTIFICATIONS,
    activities: SEED_ACTIVITY,
  };
}

function timeToMinutes(t: string): number {
  const [h = '0', m = '0'] = t.split(':');
  return Number(h) * 60 + Number(m);
}

export function detectVenueConflicts(events: EventItem[]): VenueConflict[] {
  const active = events.filter((e) => e.status !== 'rejected' && e.status !== 'draft');
  const conflicts: VenueConflict[] = [];

  for (let i = 0; i < active.length; i++) {
    for (let j = i + 1; j < active.length; j++) {
      const a = active[i];
      const b = active[j];
      if (a.venueId !== b.venueId || a.date !== b.date) continue;

      const aStart = timeToMinutes(a.startTime);
      const aEnd = timeToMinutes(a.endTime);
      const bStart = timeToMinutes(b.startTime);
      const bEnd = timeToMinutes(b.endTime);

      if (aStart < bEnd && bStart < aEnd) {
        conflicts.push({
          venueId: a.venueId,
          venueName: a.venueName,
          date: a.date,
          eventA: a,
          eventB: b,
        });
      }
    }
  }
  return conflicts;
}

interface RegisterPayload {
  eventId: string;
  ticketTierName: string;
  amountPaid: number;
  teamName?: string;
}

interface PlatformContextValue {
  student: StudentProfile;
  events: EventItem[];
  approvedEvents: EventItem[];
  registrations: RegistrationRecord[];
  studentRegistrations: RegistrationRecord[];
  bookmarkedIds: string[];
  clubs: ClubProfile[];
  activeClub: ClubProfile;
  venues: Venue[];
  volunteers: VolunteerMember[];
  announcements: AnnouncementItem[];
  notifications: NotificationItem[];
  unreadNotificationsCount: number;
  activities: ActivityItem[];
  deadlines: DeadlineItem[];
  conflicts: VenueConflict[];
  dataSourceMode: 'remote' | 'local-preview';
  previewCatalogActive: boolean;
  clearPreviewSeedData: () => void;
  simulationMode: DataSimulationMode;
  setSimulationMode: (mode: DataSimulationMode) => void;
  toasts: ToastMessage[];
  pushToast: (toast: Omit<ToastMessage, 'id'>) => void;
  dismissToast: (id: string) => void;
  activePassRegId: string | null;
  openPassModal: (registrationId: string) => void;
  closePassModal: () => void;
  registerModalEvent: EventItem | null;
  openRegisterModal: (event: EventItem) => void;
  closeRegisterModal: () => void;
  commandOpen: boolean;
  setCommandOpen: (open: boolean) => void;
  getStudentRegistrationForEvent: (eventId: string) => RegistrationRecord | undefined;
  registerForEvent: (payload: RegisterPayload) => RegistrationRecord;
  cancelRegistration: (registrationId: string) => void;
  toggleBookmark: (eventId: string) => void;
  createClubEvent: (event: EventItem) => void;
  toggleEventRegistrationOpen: (eventId: string) => void;
  updateEventApproval: (eventId: string, status: ApprovalStatus, note?: string) => void;
  rescheduleEventSlot: (eventId: string, date: string, startTime: string, endTime: string, venueId: string) => void;
  checkInByCode: (passCodeOrRegNo: string, eventId?: string) => { ok: boolean; message: string; record?: RegistrationRecord };
  verifyPayment: (registrationId: string) => void;
  addVolunteer: (vol: Omit<VolunteerMember, 'id'>) => void;
  toggleVolunteerCheckIn: (volunteerId: string) => void;
  sendAnnouncement: (payload: { eventId: string; title: string; message: string; priority: 'normal' | 'urgent' }) => void;
  updateClubSettings: (clubId: string, patch: Partial<ClubProfile>) => void;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  resetDemoData: () => void;
}

const PlatformContext = createContext<PlatformContextValue | null>(null);

export const PlatformProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const settings = useStore((s) => s.settings);
  const addLifeOsToast = useStore((s) => s.addToast);

  const [state, setState] = useState<PersistedState>(loadInitialState);
  const [simulationMode, setSimulationMode] = useState<DataSimulationMode>('normal');
  const [previewCatalogActive, setPreviewCatalogActive] = useState<boolean>(() => {
    try {
      return localStorage.getItem(PREVIEW_MODE_KEY) !== 'false';
    } catch {
      return true;
    }
  });
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [activePassRegId, setActivePassRegId] = useState<string | null>(null);
  const [registerModalEvent, setRegisterModalEvent] = useState<EventItem | null>(null);
  const [commandOpen, setCommandOpen] = useState(false);

  const apiHealth = useMemo(() => getApiHealthInfo(), []);

  const studentProfile = useMemo<StudentProfile>(
    () => ({
      ...DEFAULT_STUDENT,
      name: settings.userName?.trim() ? settings.userName : DEFAULT_STUDENT.name,
      email: settings.userEmail?.trim() ? settings.userEmail : DEFAULT_STUDENT.email,
    }),
    [settings.userName, settings.userEmail]
  );

  // Sync to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore quota issues
    }
  }, [state]);

  // Attempt live backend fetch if VITE_API_BASE_URL is configured
  useEffect(() => {
    let active = true;
    eventsRepository.fetchEvents().then((remoteEvents) => {
      if (active && remoteEvents && remoteEvents.length > 0) {
        setState((prev) => ({ ...prev, events: remoteEvents }));
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const pushToast = useCallback(
    (toast: Omit<ToastMessage, 'id'>) => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev.slice(-3), { ...toast, id }]);
      const mappedType =
        toast.tone === 'danger'
          ? 'error'
          : toast.tone === 'warning'
          ? 'warning'
          : toast.tone === 'success'
          ? 'success'
          : 'info';
      addLifeOsToast({
        type: mappedType,
        title: toast.title,
        message: toast.description,
      });
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3600);
    },
    [addLifeOsToast]
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const openPassModal = useCallback((registrationId: string) => {
    setActivePassRegId(registrationId);
  }, []);

  const closePassModal = useCallback(() => {
    setActivePassRegId(null);
  }, []);

  const openRegisterModal = useCallback((event: EventItem) => {
    setRegisterModalEvent(event);
  }, []);

  const closeRegisterModal = useCallback(() => {
    setRegisterModalEvent(null);
  }, []);

  const approvedEvents = useMemo(
    () => state.events.filter((e) => e.status === 'approved'),
    [state.events, studentProfile]
  );

  const studentRegistrations = useMemo(
    () =>
      state.registrations.filter(
        (r) => r.studentId === DEFAULT_STUDENT.regNo && r.passStatus !== 'cancelled'
      ),
    [state.registrations]
  );

  const activeClub = useMemo(
    () => state.clubs.find((c) => c.id === 'club-samvitya') ?? state.clubs[0],
    [state.clubs]
  );

  const unreadNotificationsCount = useMemo(
    () => state.notifications.filter((n) => !n.read).length,
    [state.notifications]
  );

  const conflicts = useMemo(() => detectVenueConflicts(state.events), [state.events]);

  const getStudentRegistrationForEvent = useCallback(
    (eventId: string) =>
      state.registrations.find(
        (r) =>
          r.eventId === eventId &&
          r.studentId === DEFAULT_STUDENT.regNo &&
          r.passStatus !== 'cancelled'
      ),
    [state.registrations]
  );

  const registerForEvent = useCallback(
    (payload: RegisterPayload): RegistrationRecord => {
      const targetEvent = state.events.find((e) => e.id === payload.eventId);
      const randomToken = Math.random().toString(36).substring(2, 6).toUpperCase();
      const newReg: RegistrationRecord = {
        id: `reg-${Date.now()}`,
        passCode: `VITB-2026-${randomToken}-10428`,
        eventId: payload.eventId,
        studentName: studentProfile.name,
        studentId: studentProfile.regNo,
        studentEmail: studentProfile.email,
        branch: studentProfile.branch,
        year: studentProfile.year,
        ticketTierName: payload.ticketTierName,
        teamName: payload.teamName,
        amountPaid: payload.amountPaid,
        paymentStatus: payload.amountPaid > 0 ? 'paid' : 'free',
        passStatus: 'confirmed',
        registeredAt: 'Just now',
        seatOrGate: targetEvent?.venueName.includes('Auditorium')
          ? 'AB-1 Aud · Row C'
          : targetEvent?.venueName.includes('Amphitheatre')
          ? 'Tier 2 · East Gate'
          : 'Main Desk · Gate 1',
      };

      setState((prev) => ({
        ...prev,
        registrations: [newReg, ...prev.registrations],
        events: prev.events.map((ev) =>
          ev.id === payload.eventId
            ? { ...ev, registeredCount: Math.min(ev.capacity, ev.registeredCount + 1) }
            : ev
        ),
        notifications: [
          {
            id: `not-${Date.now()}`,
            title: `Pass confirmed · ${targetEvent?.title ?? 'Campus Event'}`,
            body: `Digital Pass ${newReg.passCode} is ready for gate check-in.`,
            timestamp: 'Just now',
            read: false,
            type: 'pass',
            linkTo: '/campus',
            eventId: payload.eventId,
          },
          ...prev.notifications,
        ],
        activities: [
          {
            id: `act-${Date.now()}`,
            title: `Registered for ${targetEvent?.title ?? 'Event'}`,
            subtitle: `${targetEvent?.venueName ?? 'VIT Bhopal'} · ${payload.ticketTierName}`,
            timestamp: 'Just now',
            type: 'registration',
          },
          ...prev.activities,
        ],
      }));

      void eventsRepository.submitRegistration(newReg);
      return newReg;
    },
    [state.events, studentProfile]
  );

  const cancelRegistration = useCallback(
    (registrationId: string) => {
      const target = state.registrations.find((r) => r.id === registrationId);
      if (!target) return;
      const ev = state.events.find((e) => e.id === target.eventId);

      setState((prev) => ({
        ...prev,
        registrations: prev.registrations.map((r) =>
          r.id === registrationId ? { ...r, passStatus: 'cancelled' } : r
        ),
        events: prev.events.map((e) =>
          e.id === target.eventId
            ? { ...e, registeredCount: Math.max(0, e.registeredCount - 1) }
            : e
        ),
        activities: [
          {
            id: `act-${Date.now()}`,
            title: `Cancelled registration for ${ev?.title ?? 'event'}`,
            subtitle: `Pass ${target.passCode} released`,
            timestamp: 'Just now',
            type: 'registration',
          },
          ...prev.activities,
        ],
      }));

      pushToast({
        title: 'Registration cancelled',
        description: `Your seat for ${ev?.title ?? 'the event'} has been released.`,
        tone: 'default',
      });
    },
    [state.registrations, state.events, pushToast]
  );

  const toggleBookmark = useCallback(
    (eventId: string) => {
      const isSaved = state.bookmarkedIds.includes(eventId);
      const ev = state.events.find((e) => e.id === eventId);
      setState((prev) => ({
        ...prev,
        bookmarkedIds: isSaved
          ? prev.bookmarkedIds.filter((id) => id !== eventId)
          : [eventId, ...prev.bookmarkedIds],
      }));
      pushToast({
        title: isSaved ? 'Removed from saved' : 'Saved for later',
        description: ev?.title,
        tone: 'default',
      });
    },
    [state.bookmarkedIds, state.events, pushToast]
  );

  const createClubEvent = useCallback(
    (newEvent: EventItem) => {
      setState((prev) => ({
        ...prev,
        events: [newEvent, ...prev.events],
        notifications: [
          {
            id: `not-${Date.now()}`,
            title: 'Proposal submitted to Student Welfare',
            body: `${newEvent.title} is now queued for venue and institutional approval.`,
            timestamp: 'Just now',
            read: false,
            type: 'approval',
            linkTo: '/campus/admin/approvals',
            eventId: newEvent.id,
          },
          ...prev.notifications,
        ],
      }));
      void eventsRepository.createEvent(newEvent);
      pushToast({
        title: newEvent.status === 'draft' ? 'Saved as draft' : 'Event submitted for approval',
        description:
          newEvent.status === 'draft'
            ? 'You can publish it anytime from Club Events.'
            : 'Visible in University Administration → Approval Queue.',
        tone: 'success',
      });
    },
    [pushToast]
  );

  const toggleEventRegistrationOpen = useCallback(
    (eventId: string) => {
      setState((prev) => ({
        ...prev,
        events: prev.events.map((e) =>
          e.id === eventId ? { ...e, registrationOpen: !e.registrationOpen } : e
        ),
      }));
      pushToast({ title: 'Registration status updated', tone: 'default' });
    },
    [pushToast]
  );

  const updateEventApproval = useCallback(
    (eventId: string, status: ApprovalStatus, note?: string) => {
      const ev = state.events.find((e) => e.id === eventId);
      setState((prev) => ({
        ...prev,
        events: prev.events.map((e) =>
          e.id === eventId
            ? {
                ...e,
                status,
                registrationOpen: status === 'approved' ? true : false,
                reviewerNote: note ?? e.reviewerNote,
              }
            : e
        ),
        notifications: [
          {
            id: `not-${Date.now()}`,
            title:
              status === 'approved'
                ? `Approved: ${ev?.title ?? 'Event'}`
                : status === 'changes_requested'
                ? `Changes requested: ${ev?.title ?? 'Event'}`
                : `Declined: ${ev?.title ?? 'Event'}`,
            body:
              note ||
              (status === 'approved'
                ? 'Event is now live on Student Discover.'
                : 'Please review the institutional feedback in Club Command Center.'),
            timestamp: 'Just now',
            read: false,
            type: 'approval',
            eventId,
          },
          ...prev.notifications,
        ],
      }));

      pushToast({
        title:
          status === 'approved'
            ? 'Event approved & published'
            : status === 'changes_requested'
            ? 'Requested revisions from club'
            : 'Proposal declined',
        description: ev?.title,
        tone: status === 'approved' ? 'success' : status === 'changes_requested' ? 'warning' : 'danger',
      });
    },
    [state.events, pushToast]
  );

  const rescheduleEventSlot = useCallback(
    (eventId: string, date: string, startTime: string, endTime: string, venueId: string) => {
      const venue = SEED_VENUES.find((v) => v.id === venueId);
      const formattedDate = new Date(`${date}T12:00:00`).toLocaleDateString('en-US', {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
      });
      const formatHour = (hhmm: string) => {
        const [hStr, mStr] = hhmm.split(':');
        const h = Number(hStr);
        const suffix = h >= 12 ? 'PM' : 'AM';
        const h12 = h % 12 === 0 ? 12 : h % 12;
        return `${h12.toString().padStart(2, '0')}:${mStr} ${suffix}`;
      };

      setState((prev) => ({
        ...prev,
        events: prev.events.map((e) =>
          e.id === eventId
            ? {
                ...e,
                date,
                startTime,
                endTime,
                displayDate: formattedDate,
                displayTime: `${formatHour(startTime)} – ${formatHour(endTime)}`,
                venueId,
                venueName: venue?.name ?? e.venueName,
                venueZone: venue?.building ?? e.venueZone,
              }
            : e
        ),
      }));

      pushToast({
        title: 'Event slot rescheduled',
        description: `${formattedDate} · ${venue?.name ?? 'Updated venue'}`,
        tone: 'success',
      });
    },
    [pushToast]
  );

  const checkInByCode = useCallback(
    (
      passCodeOrRegNo: string,
      eventId?: string
    ): { ok: boolean; message: string; record?: RegistrationRecord } => {
      const query = passCodeOrRegNo.trim().toLowerCase();
      if (!query) {
        return { ok: false, message: 'Enter a Pass ID or student registration number.' };
      }

      const match = state.registrations.find((r) => {
        const eventMatches = !eventId || r.eventId === eventId;
        const textMatches =
          r.passCode.toLowerCase() === query ||
          r.studentId.toLowerCase() === query ||
          r.studentName.toLowerCase().includes(query);
        return eventMatches && textMatches && r.passStatus !== 'cancelled';
      });

      if (!match) {
        return {
          ok: false,
          message: 'No matching registration found for this event.',
        };
      }

      if (match.passStatus === 'pending_payment') {
        return {
          ok: false,
          message: `${match.studentName} has a pending payment of ₹${match.amountPaid}. Verify payment first.`,
          record: match,
        };
      }

      if (match.passStatus === 'checked_in') {
        return {
          ok: true,
          message: `${match.studentName} (${match.studentId}) is already checked in.`,
          record: match,
        };
      }

      setState((prev) => ({
        ...prev,
        registrations: prev.registrations.map((r) =>
          r.id === match.id
            ? { ...r, passStatus: 'checked_in', checkedInAt: 'Just now' }
            : r
        ),
        events: prev.events.map((e) =>
          e.id === match.eventId ? { ...e, checkedInCount: e.checkedInCount + 1 } : e
        ),
      }));

      pushToast({
        title: `Checked in · ${match.studentName}`,
        description: `${match.studentId} · ${match.seatOrGate}`,
        tone: 'success',
      });

      return {
        ok: true,
        message: `Verified & checked in ${match.studentName} (${match.studentId}).`,
        record: { ...match, passStatus: 'checked_in', checkedInAt: 'Just now' },
      };
    },
    [state.registrations, pushToast]
  );

  const verifyPayment = useCallback(
    (registrationId: string) => {
      const target = state.registrations.find((r) => r.id === registrationId);
      setState((prev) => ({
        ...prev,
        registrations: prev.registrations.map((r) =>
          r.id === registrationId
            ? { ...r, paymentStatus: 'paid', passStatus: 'confirmed' }
            : r
        ),
      }));
      pushToast({
        title: 'Payment verified',
        description: target ? `${target.studentName}'s Digital Pass is now active.` : undefined,
        tone: 'success',
      });
    },
    [state.registrations, pushToast]
  );

  const addVolunteer = useCallback(
    (vol: Omit<VolunteerMember, 'id'>) => {
      const created: VolunteerMember = { ...vol, id: `vol-${Date.now()}` };
      setState((prev) => ({
        ...prev,
        volunteers: [created, ...prev.volunteers],
      }));
      pushToast({
        title: 'Volunteer assigned',
        description: `${vol.name} added to ${vol.role}.`,
        tone: 'success',
      });
    },
    [pushToast]
  );

  const toggleVolunteerCheckIn = useCallback((volunteerId: string) => {
    setState((prev) => ({
      ...prev,
      volunteers: prev.volunteers.map((v) =>
        v.id === volunteerId ? { ...v, checkedIn: !v.checkedIn } : v
      ),
    }));
  }, []);

  const sendAnnouncement = useCallback(
    (payload: { eventId: string; title: string; message: string; priority: 'normal' | 'urgent' }) => {
      const ev = state.events.find((e) => e.id === payload.eventId);
      const newAnn: AnnouncementItem = {
        id: `ann-${Date.now()}`,
        eventId: payload.eventId,
        eventTitle: ev?.title ?? 'Campus Event',
        title: payload.title,
        message: payload.message,
        sentAt: 'Just now',
        recipientsCount: ev?.registeredCount ?? 120,
        openRate: 100,
        priority: payload.priority,
      };
      setState((prev) => ({
        ...prev,
        announcements: [newAnn, ...prev.announcements],
        notifications: [
          {
            id: `not-${Date.now()}`,
            title: payload.title,
            body: payload.message,
            timestamp: 'Just now',
            read: false,
            type: 'announcement',
            linkTo: ev ? `/campus/events/${ev.slug}` : '/campus',
            eventId: payload.eventId,
          },
          ...prev.notifications,
        ],
      }));
      pushToast({
        title: 'Announcement broadcasted',
        description: `Delivered to ${ev?.registeredCount ?? 120} registered participants.`,
        tone: 'success',
      });
    },
    [state.events, pushToast]
  );

  const updateClubSettings = useCallback(
    (clubId: string, patch: Partial<ClubProfile>) => {
      setState((prev) => ({
        ...prev,
        clubs: prev.clubs.map((c) => (c.id === clubId ? { ...c, ...patch } : c)),
      }));
      pushToast({ title: 'Club settings saved', tone: 'success' });
    },
    [pushToast]
  );

  const markNotificationRead = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)),
    }));
  }, []);

  const markAllNotificationsRead = useCallback(() => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => ({ ...n, read: true })),
    }));
  }, []);

  const clearPreviewSeedData = useCallback(() => {
    try {
      localStorage.setItem(PREVIEW_MODE_KEY, 'false');
    } catch {
      // ignore
    }
    setPreviewCatalogActive(false);
    setState((prev) => ({
      ...prev,
      events: prev.events.filter((e) => !e.id.startsWith('evt-')),
      registrations: prev.registrations.filter((r) => !r.id.startsWith('reg-seed-')),
      bookmarkedIds: prev.bookmarkedIds.filter((id) => !id.startsWith('evt-')),
      announcements: prev.announcements.filter((a) => !a.id.startsWith('ann-')),
      notifications: prev.notifications.filter((n) => !n.id.startsWith('not-')),
      activities: prev.activities.filter((a) => !a.id.startsWith('act-')),
    }));
    pushToast({
      title: 'Demo catalog cleared',
      description: 'Showing only custom local or remote campus records.',
      tone: 'default',
    });
  }, [pushToast]);

  const resetDemoData = useCallback(() => {
    localStorage.removeItem(STORAGE_KEY);
    try {
      localStorage.setItem(PREVIEW_MODE_KEY, 'true');
    } catch {
      // ignore
    }
    setPreviewCatalogActive(true);
    setState({
      events: SEED_EVENTS,
      registrations: SEED_REGISTRATIONS,
      bookmarkedIds: ['evt-aerospace', 'evt-gemini-bharat'],
      clubs: SEED_CLUBS,
      volunteers: SEED_VOLUNTEERS,
      announcements: SEED_ANNOUNCEMENTS,
      notifications: SEED_NOTIFICATIONS,
      activities: SEED_ACTIVITY,
    });
    setSimulationMode('normal');
    pushToast({ title: 'Demo preview catalog restored', tone: 'default' });
  }, [pushToast]);

  const value: PlatformContextValue = {
    student: studentProfile,
    events: state.events,
    approvedEvents,
    registrations: state.registrations,
    studentRegistrations,
    bookmarkedIds: state.bookmarkedIds,
    clubs: state.clubs,
    activeClub,
    venues: SEED_VENUES,
    volunteers: state.volunteers,
    announcements: state.announcements,
    notifications: state.notifications,
    unreadNotificationsCount,
    activities: state.activities,
    deadlines: SEED_DEADLINES,
    conflicts,
    dataSourceMode: apiHealth.mode,
    previewCatalogActive,
    clearPreviewSeedData,
    simulationMode,
    setSimulationMode,
    toasts,
    pushToast,
    dismissToast,
    activePassRegId,
    openPassModal,
    closePassModal,
    registerModalEvent,
    openRegisterModal,
    closeRegisterModal,
    commandOpen,
    setCommandOpen,
    getStudentRegistrationForEvent,
    registerForEvent,
    cancelRegistration,
    toggleBookmark,
    createClubEvent,
    toggleEventRegistrationOpen,
    updateEventApproval,
    rescheduleEventSlot,
    checkInByCode,
    verifyPayment,
    addVolunteer,
    toggleVolunteerCheckIn,
    sendAnnouncement,
    updateClubSettings,
    markNotificationRead,
    markAllNotificationsRead,
    resetDemoData,
  };

  return <PlatformContext.Provider value={value}>{children}</PlatformContext.Provider>;
};

export function usePlatform(): PlatformContextValue {
  const ctx = useContext(PlatformContext);
  if (!ctx) throw new Error('usePlatform must be used inside PlatformProvider');
  return ctx;
}
