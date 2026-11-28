import React from 'react';
import { Bell, Calendar, Check, Clock, Megaphone } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { usePlatform } from '../../context/PlatformContext';

export const CampusAnnouncementsPage: React.FC = () => {
  const {
    announcements,
    notifications,
    unreadNotificationsCount,
    markNotificationRead,
    markAllNotificationsRead,
    deadlines,
    events,
  } = usePlatform();

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-[24px] sm:text-[28px] font-semibold tracking-[-0.025em] text-[var(--text-primary)]">
            Campus Announcements, Alerts & Deadlines
          </h1>
          <p className="mt-1 text-[14px] text-[var(--text-secondary)]">
            Official club broadcasts, schedule updates, and upcoming submission cutoffs.
          </p>
        </div>

        {unreadNotificationsCount > 0 && (
          <Button
            variant="secondary"
            size="sm"
            leftIcon={<Check className="h-3.5 w-3.5" />}
            onClick={markAllNotificationsRead}
          >
            Mark All Read ({unreadNotificationsCount})
          </Button>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 space-y-4">
          <h2 className="text-[16px] font-semibold text-[var(--text-primary)] flex items-center gap-2">
            <Megaphone className="h-4 w-4 text-[var(--accent)]" />
            Official Broadcasts
          </h2>

          {announcements.map((ann) => {
            const ev = events.find((e) => e.id === ann.eventId);
            return (
              <Card key={ann.id} padding="md" className="space-y-2.5">
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <Badge tone={ann.priority === 'urgent' ? 'warning' : 'neutral'} dot>
                        {ann.priority === 'urgent' ? 'Urgent Update' : 'Announcement'}
                      </Badge>
                      <span className="text-[12px] text-[var(--text-secondary)]">{ann.sentAt}</span>
                    </div>
                    <h3 className="text-[15.5px] font-semibold text-[var(--text-primary)]">
                      {ann.title}
                    </h3>
                  </div>
                </div>
                <p className="text-[13.5px] text-[var(--text-secondary)] leading-relaxed">
                  {ann.message}
                </p>
                {ev && (
                  <div className="pt-2 border-t border-[var(--border)] flex items-center justify-between text-[12px]">
                    <span className="text-[var(--text-secondary)]">{ann.eventTitle}</span>
                    <Link
                      to={`/campus/events/${ev.slug}`}
                      className="font-semibold text-[var(--accent-text)] hover:underline"
                    >
                      Open Event Details
                    </Link>
                  </div>
                )}
              </Card>
            );
          })}

          <h2 className="text-[16px] font-semibold text-[var(--text-primary)] flex items-center gap-2 pt-2">
            <Bell className="h-4 w-4 text-[var(--accent)]" />
            Recent Campus Notifications
          </h2>
          <Card padding="none" className="divide-y divide-[var(--border)] overflow-hidden">
            {notifications.map((not) => (
              <div
                key={not.id}
                className={`p-4 flex items-start justify-between gap-3 ${
                  !not.read ? 'bg-[var(--accent-soft)]/35' : ''
                }`}
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="text-[13.5px] font-semibold text-[var(--text-primary)]">
                      {not.title}
                    </span>
                    {!not.read && <Badge tone="accent">New</Badge>}
                  </div>
                  <p className="text-[12.5px] text-[var(--text-secondary)]">{not.body}</p>
                  <div className="text-[11px] text-[var(--text-tertiary)]">{not.timestamp}</div>
                </div>
                {!not.read && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => markNotificationRead(not.id)}
                  >
                    Read
                  </Button>
                )}
              </div>
            ))}
          </Card>
        </div>

        <div className="lg:col-span-5 space-y-4">
          <h2 className="text-[16px] font-semibold text-[var(--text-primary)] flex items-center gap-2">
            <Clock className="h-4 w-4 text-[var(--warning)]" />
            Upcoming Campus Deadlines
          </h2>

          <div className="space-y-3">
            {deadlines.map((dl) => {
              const targetEvent = dl.linkSlug ? events.find((e) => e.slug === dl.linkSlug) : null;
              return (
                <Card key={dl.id} padding="md" className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <Badge tone={dl.category === 'Hackathon' ? 'accent' : dl.urgent ? 'warning' : 'neutral'}>
                      {dl.source} · {dl.category}
                    </Badge>
                    <span className="font-mono-tabular text-[12px] font-semibold text-[var(--warning)]">
                      {dl.displayDue}
                    </span>
                  </div>
                  <h3 className="text-[14.5px] font-semibold text-[var(--text-primary)]">
                    {dl.title}
                  </h3>
                  <div className="flex items-center justify-between text-[12px] text-[var(--text-secondary)]">
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="h-3.5 w-3.5" />
                      Due {dl.dueDate}
                    </span>
                    {targetEvent && (
                      <Link
                        to={`/campus/events/${targetEvent.slug}`}
                        className="font-semibold text-[var(--accent-text)] hover:underline"
                      >
                        View Event
                      </Link>
                    )}
                  </div>
                </Card>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
