import React, { useState } from 'react';
import { Send } from 'lucide-react';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { usePlatform } from '../../context/PlatformContext';

export const ClubAnnouncementsPage: React.FC = () => {
  const { events, announcements, sendAnnouncement, pushToast } = usePlatform();
  const approved = events.filter((e) => e.status === 'approved');

  const [eventId, setEventId] = useState(approved[0]?.id ?? 'evt-1');
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [priority, setPriority] = useState<'normal' | 'urgent'>('normal');

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !message.trim()) {
      pushToast({ title: 'Write a headline and announcement message', tone: 'warning' });
      return;
    }
    sendAnnouncement({ eventId, title: title.trim(), message: message.trim(), priority });
    setTitle('');
    setMessage('');
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-[24px] font-semibold tracking-[-0.025em] text-[var(--text-primary)]">
          Participant Announcements
        </h1>
        <p className="mt-0.5 text-[14px] text-[var(--text-secondary)]">
          Push real-time schedule reminders and gate updates directly to registered students.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <Card padding="lg" className="lg:col-span-5">
          <form onSubmit={handleSend} className="space-y-4">
            <h2 className="text-[16px] font-semibold text-[var(--text-primary)]">
              Compose Broadcast
            </h2>
            <div className="space-y-1.5">
              <label className="text-[12.5px] font-medium text-[var(--text-secondary)]">
                Target Event Audience
              </label>
              <select
                value={eventId}
                onChange={(e) => setEventId(e.target.value)}
                className="h-10 w-full rounded-[12px] border border-[var(--border)] bg-[var(--bg-surface)] px-3 text-[13.5px]"
              >
                {approved.map((ev) => (
                  <option key={ev.id} value={ev.id}>
                    {ev.title} ({ev.registeredCount} recipients)
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="text-[12.5px] font-medium text-[var(--text-secondary)]">
                Headline
              </label>
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Venue gate updated to East Entry"
                className="h-10 w-full rounded-[12px] border border-[var(--border)] bg-[var(--bg-surface)] px-3.5 text-[14px]"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-[12.5px] font-medium text-[var(--text-secondary)]">
                Message
              </label>
              <textarea
                rows={4}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Share crisp instructions for participants..."
                className="w-full rounded-[12px] border border-[var(--border)] bg-[var(--bg-surface)] p-3.5 text-[14px]"
              />
            </div>
            <div className="flex items-center justify-between gap-2">
              <div className="flex gap-2">
                {(['normal', 'urgent'] as const).map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setPriority(p)}
                    className={[
                      'rounded-full px-3 py-1 text-[12px] font-medium capitalize',
                      priority === p
                        ? 'bg-[var(--accent)] text-white'
                        : 'bg-[var(--bg-subtle)] text-[var(--text-secondary)]',
                    ].join(' ')}
                  >
                    {p}
                  </button>
                ))}
              </div>
              <Button type="submit" variant="primary" size="sm" leftIcon={<Send className="h-3.5 w-3.5" />}>
                Broadcast
              </Button>
            </div>
          </form>
        </Card>

        <div className="lg:col-span-7 space-y-3">
          <h2 className="text-[16px] font-semibold text-[var(--text-primary)]">
            Delivered Broadcasts
          </h2>
          {announcements.map((ann) => (
            <Card key={ann.id} padding="md" className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Badge tone={ann.priority === 'urgent' ? 'warning' : 'accent'}>
                    {ann.priority === 'urgent' ? 'Urgent' : 'Update'}
                  </Badge>
                  <span className="text-[12px] text-[var(--text-secondary)]">{ann.eventTitle}</span>
                </div>
                <span className="text-[12px] text-[var(--text-tertiary)]">{ann.sentAt}</span>
              </div>
              <h3 className="text-[15px] font-semibold text-[var(--text-primary)]">{ann.title}</h3>
              <p className="text-[13.5px] text-[var(--text-secondary)] leading-relaxed">
                {ann.message}
              </p>
              <div className="pt-2 border-t border-[var(--border)] flex items-center gap-4 text-[12px] font-mono-tabular text-[var(--text-secondary)]">
                <span>{ann.recipientsCount} recipients</span>
                <span>{ann.openRate}% open rate</span>
              </div>
            </Card>
          ))}
        </div>
      </div>
    </div>
  );
};
