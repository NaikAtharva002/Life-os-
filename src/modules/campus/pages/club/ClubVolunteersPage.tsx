import React, { useState } from 'react';
import { CheckCircle2, Plus } from 'lucide-react';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Modal } from '../../components/ui/Modal';
import { usePlatform } from '../../context/PlatformContext';
import type { VolunteerMember } from '../../types/domain';

export const ClubVolunteersPage: React.FC = () => {
  const { volunteers, events, addVolunteer, toggleVolunteerCheckIn, pushToast } = usePlatform();
  const approved = events.filter((e) => e.status === 'approved');

  const [openAdd, setOpenAdd] = useState(false);
  const [name, setName] = useState('');
  const [regNo, setRegNo] = useState('');
  const [role, setRole] = useState<VolunteerMember['role']>('Registration Desk');
  const [eventId, setEventId] = useState(approved[0]?.id ?? 'evt-1');
  const [shift, setShift] = useState('Sat 09:00 AM – 02:00 PM');

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !regNo.trim()) {
      pushToast({ title: 'Enter volunteer name and registration number', tone: 'warning' });
      return;
    }
    const ev = approved.find((x) => x.id === eventId);
    addVolunteer({
      name: name.trim(),
      regNo: regNo.trim().toUpperCase(),
      role,
      eventId,
      eventTitle: ev?.title ?? 'Campus Event',
      shift,
      checkedIn: false,
    });
    setName('');
    setRegNo('');
    setOpenAdd(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-[24px] font-semibold tracking-[-0.025em] text-[var(--text-primary)]">
            Volunteer Crew
          </h1>
          <p className="mt-0.5 text-[14px] text-[var(--text-secondary)]">
            Coordinate registration desks, stage operations, AV, and media shifts.
          </p>
        </div>

        <Button
          variant="primary"
          size="sm"
          leftIcon={<Plus className="h-4 w-4" />}
          onClick={() => setOpenAdd(true)}
        >
          Assign Volunteer
        </Button>
      </div>

      <Card padding="none" className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[var(--border)] bg-[var(--bg-subtle)]/50 text-[11.5px] font-semibold uppercase tracking-wider text-[var(--text-tertiary)]">
                <th className="py-3 px-5">Volunteer</th>
                <th className="py-3 px-4">Role</th>
                <th className="py-3 px-4">Assigned Event</th>
                <th className="py-3 px-4">Shift</th>
                <th className="py-3 px-5 text-right">Attendance</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)] text-[13.5px]">
              {volunteers.map((v) => (
                <tr key={v.id} className="hover:bg-[var(--bg-hover)]/45 transition-colors">
                  <td className="py-3.5 px-5">
                    <div className="font-medium text-[var(--text-primary)]">{v.name}</div>
                    <div className="font-mono-tabular text-[12px] text-[var(--text-secondary)]">
                      {v.regNo}
                    </div>
                  </td>
                  <td className="py-3.5 px-4">
                    <Badge tone="neutral">{v.role}</Badge>
                  </td>
                  <td className="py-3.5 px-4 text-[var(--text-primary)]">{v.eventTitle}</td>
                  <td className="py-3.5 px-4 font-mono-tabular text-[12.5px] text-[var(--text-secondary)]">
                    {v.shift}
                  </td>
                  <td className="py-3.5 px-5 text-right">
                    <Button
                      variant={v.checkedIn ? 'subtle' : 'secondary'}
                      size="sm"
                      leftIcon={v.checkedIn ? <CheckCircle2 className="h-3.5 w-3.5" /> : undefined}
                      onClick={() => toggleVolunteerCheckIn(v.id)}
                    >
                      {v.checkedIn ? 'On Duty' : 'Mark On Duty'}
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Modal
        open={openAdd}
        onClose={() => setOpenAdd(false)}
        title="Assign Volunteer"
        subtitle="Add a student coordinator to an event shift"
        maxWidth="sm"
      >
        <form onSubmit={handleAdd} className="p-5 space-y-4">
          <div className="space-y-1.5">
            <label className="text-[12.5px] font-medium text-[var(--text-secondary)]">Full Name</label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Tanvi Kulkarni"
              className="h-10 w-full rounded-[12px] border border-[var(--border)] bg-[var(--bg-surface)] px-3 text-[14px]"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-[12.5px] font-medium text-[var(--text-secondary)]">
              VITB Registration No
            </label>
            <input
              value={regNo}
              onChange={(e) => setRegNo(e.target.value)}
              placeholder="e.g., 24BCE10541"
              className="h-10 w-full rounded-[12px] border border-[var(--border)] bg-[var(--bg-surface)] px-3 font-mono-tabular text-[14px]"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-[12.5px] font-medium text-[var(--text-secondary)]">Role</label>
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as VolunteerMember['role'])}
              className="h-10 w-full rounded-[12px] border border-[var(--border)] bg-[var(--bg-surface)] px-3 text-[14px]"
            >
              <option>Registration Desk</option>
              <option>Stage Operations</option>
              <option>Technical AV</option>
              <option>Media & Photo</option>
              <option>Hospitality</option>
            </select>
          </div>
          <div className="space-y-1.5">
            <label className="text-[12.5px] font-medium text-[var(--text-secondary)]">Event</label>
            <select
              value={eventId}
              onChange={(e) => setEventId(e.target.value)}
              className="h-10 w-full rounded-[12px] border border-[var(--border)] bg-[var(--bg-surface)] px-3 text-[14px]"
            >
              {approved.map((ev) => (
                <option key={ev.id} value={ev.id}>
                  {ev.title}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <label className="text-[12.5px] font-medium text-[var(--text-secondary)]">Shift</label>
            <input
              value={shift}
              onChange={(e) => setShift(e.target.value)}
              className="h-10 w-full rounded-[12px] border border-[var(--border)] bg-[var(--bg-surface)] px-3 text-[14px]"
            />
          </div>
          <Button type="submit" variant="primary" size="md" fullWidth>
            Confirm Assignment
          </Button>
        </form>
      </Modal>
    </div>
  );
};
