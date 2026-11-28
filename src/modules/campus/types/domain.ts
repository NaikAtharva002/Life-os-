export type EventCategory =
  | 'Technical'
  | 'Cultural'
  | 'Workshop'
  | 'Design & Media'
  | 'Sports & Esports'
  | 'Literary';

export type ApprovalStatus = 'approved' | 'pending' | 'changes_requested' | 'rejected' | 'draft';

export type PassStatus = 'confirmed' | 'checked_in' | 'pending_payment' | 'cancelled';

export type UserWorkspace = 'student' | 'club' | 'admin';

export type ThemeMode = 'light' | 'dark';

export type DataSimulationMode = 'normal' | 'loading' | 'empty' | 'error';

export interface AgendaItem {
  id: string;
  time: string;
  title: string;
  description: string;
  speaker?: string;
  room?: string;
}

export interface Speaker {
  id: string;
  name: string;
  role: string;
  organization: string;
  topic: string;
  initials: string;
  accentColor?: string;
}

export interface FAQItem {
  id: string;
  question: string;
  answer: string;
}

export interface TicketTier {
  id: string;
  name: string;
  price: number;
  description: string;
  perks: string[];
}

export interface EventItem {
  id: string;
  slug: string;
  title: string;
  tagline: string;
  category: EventCategory;
  clubId: string;
  clubName: string;
  clubVerified: boolean;
  posterUrl: string;
  date: string; // YYYY-MM-DD
  startTime: string; // e.g., "10:00"
  endTime: string; // e.g., "16:00"
  displayDate: string; // e.g., "Fri, Nov 27"
  displayTime: string; // e.g., "10:00 AM – 4:00 PM"
  venueId: string;
  venueName: string;
  venueZone: string;
  registrationDeadline: string; // ISO date YYYY-MM-DD
  displayDeadline: string;
  price: number; // 0 for Free
  capacity: number;
  registeredCount: number;
  checkedInCount: number;
  featured: boolean;
  trending: boolean;
  isTeamEvent: boolean;
  teamSizeLabel?: string;
  status: ApprovalStatus;
  registrationOpen: boolean;
  about: string;
  highlights: string[];
  agenda: AgendaItem[];
  speakers: Speaker[];
  faqs: FAQItem[];
  rules: string[];
  ticketTiers?: TicketTier[];
  budgetRequested?: number;
  submittedAt?: string;
  reviewerNote?: string;
  tags: string[];
}

export interface RegistrationRecord {
  id: string;
  passCode: string;
  eventId: string;
  studentName: string;
  studentId: string; // e.g. 23BCE10428
  studentEmail: string;
  branch: string;
  year: string;
  ticketTierName: string;
  teamName?: string;
  amountPaid: number;
  paymentStatus: 'paid' | 'free' | 'pending' | 'refunded';
  passStatus: PassStatus;
  registeredAt: string;
  checkedInAt?: string;
  seatOrGate: string;
}

export interface ClubProfile {
  id: string;
  name: string;
  shortName: string;
  category: EventCategory;
  description: string;
  facultyAdvisor: string;
  studentLead: string;
  leadEmail: string;
  memberCount: number;
  eventsHosted: number;
  complianceScore: number;
  verified: boolean;
  upiHandle: string;
  autoApproveVolunteers: boolean;
}

export interface Venue {
  id: string;
  name: string;
  building: string;
  capacity: number;
  type: 'Auditorium' | 'Outdoor' | 'Lab' | 'Seminar Hall' | 'Sports Arena';
  amenities: string[];
  status: 'available' | 'maintenance';
}

export interface VolunteerMember {
  id: string;
  name: string;
  regNo: string;
  role: 'Registration Desk' | 'Stage Operations' | 'Technical AV' | 'Media & Photo' | 'Hospitality';
  eventId: string;
  eventTitle: string;
  shift: string;
  checkedIn: boolean;
}

export interface AnnouncementItem {
  id: string;
  eventId: string;
  eventTitle: string;
  title: string;
  message: string;
  sentAt: string;
  recipientsCount: number;
  openRate: number;
  priority: 'normal' | 'urgent';
}

export interface NotificationItem {
  id: string;
  title: string;
  body: string;
  timestamp: string;
  read: boolean;
  type: 'pass' | 'reminder' | 'announcement' | 'approval';
  linkTo?: string;
  eventId?: string;
}

export interface ActivityItem {
  id: string;
  title: string;
  subtitle: string;
  timestamp: string;
  type: 'registration' | 'checkin' | 'bookmark' | 'approval' | 'payment';
}

export interface DeadlineItem {
  id: string;
  title: string;
  source: string;
  dueDate: string; // YYYY-MM-DD
  displayDue: string;
  category: 'Academic' | 'Competition' | 'Hackathon';
  urgent?: boolean;
  linkSlug?: string;
}

export interface StudentProfile {
  name: string;
  regNo: string;
  email: string;
  branch: string;
  year: string;
  interests: EventCategory[];
}
