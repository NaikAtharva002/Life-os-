import React, { useState } from 'react';
import { Mail, Search, ShieldCheck } from 'lucide-react';
import { Badge } from '../../components/ui/Badge';
import { Card } from '../../components/ui/Card';
import { Modal } from '../../components/ui/Modal';
import { usePlatform } from '../../context/PlatformContext';
import type { ClubProfile } from '../../types/domain';

export const AdminClubsPage: React.FC = () => {
  const { clubs } = usePlatform();
  const [query, setQuery] = useState('');
  const [selectedClub, setSelectedClub] = useState<ClubProfile | null>(null);

  const filtered = clubs.filter(
    (c) =>
      !query.trim() ||
      c.name.toLowerCase().includes(query.toLowerCase()) ||
      c.category.toLowerCase().includes(query.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-[24px] font-semibold tracking-[-0.025em] text-[var(--text-primary)]">
            Official Club Directory
          </h1>
          <p className="mt-0.5 text-[14px] text-[var(--text-secondary)]">
            Registered student organizations, faculty advisors, and compliance scores.
          </p>
        </div>

        <div className="relative w-full sm:w-[260px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--text-tertiary)]" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search clubs..."
            className="h-9 w-full rounded-[10px] border border-[var(--border)] bg-[var(--bg-surface)] pl-9 pr-3 text-[13.5px]"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {filtered.map((club) => (
          <Card
            key={club.id}
            interactive
            padding="md"
            onClick={() => setSelectedClub(club)}
            className="cursor-pointer flex flex-col justify-between space-y-4"
          >
            <div className="space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-10 w-10 items-center justify-center rounded-[12px] bg-[var(--accent-soft)] text-[13px] font-semibold text-[var(--accent-text)]">
                    {club.shortName.slice(0, 2).toUpperCase()}
                  </div>
                  <div>
                    <div className="flex items-center gap-1.5">
                      <h2 className="text-[15.5px] font-semibold text-[var(--text-primary)]">
                        {club.name}
                      </h2>
                      {club.verified && <ShieldCheck className="h-4 w-4 text-[var(--accent)]" />}
                    </div>
                    <div className="text-[12px] text-[var(--text-secondary)]">{club.category}</div>
                  </div>
                </div>
              </div>

              <p className="text-[13px] text-[var(--text-secondary)] leading-relaxed line-clamp-2">
                {club.description}
              </p>
            </div>

            <div className="pt-3 border-t border-[var(--border)] flex items-center justify-between text-[12px]">
              <div className="text-[var(--text-secondary)]">
                Lead: <span className="font-medium text-[var(--text-primary)]">{club.studentLead}</span>
              </div>
              <Badge tone="success">
                <span className="font-mono-tabular">{club.complianceScore}%</span>
              </Badge>
            </div>
          </Card>
        ))}
      </div>

      <Modal
        open={Boolean(selectedClub)}
        onClose={() => setSelectedClub(null)}
        title={selectedClub?.name}
        subtitle={selectedClub?.category}
        maxWidth="sm"
      >
        {selectedClub && (
          <div className="p-5 space-y-4 text-[13.5px]">
            <p className="text-[var(--text-secondary)] leading-relaxed">{selectedClub.description}</p>
            <div className="rounded-[14px] border border-[var(--border)] bg-[var(--bg-subtle)]/50 p-4 space-y-2">
              <div className="flex justify-between">
                <span className="text-[var(--text-secondary)]">Faculty Advisor</span>
                <span className="font-medium text-[var(--text-primary)]">
                  {selectedClub.facultyAdvisor}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[var(--text-secondary)]">Student President</span>
                <span className="font-medium text-[var(--text-primary)]">
                  {selectedClub.studentLead}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[var(--text-secondary)]">Active Members</span>
                <span className="font-mono-tabular font-medium text-[var(--text-primary)]">
                  {selectedClub.memberCount}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[var(--text-secondary)]">Events Hosted (’26)</span>
                <span className="font-mono-tabular font-medium text-[var(--text-primary)]">
                  {selectedClub.eventsHosted}
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-[var(--text-secondary)]">Official Email</span>
                <span className="inline-flex items-center gap-1 font-mono-tabular text-[12px] text-[var(--accent-text)]">
                  <Mail className="h-3.5 w-3.5" /> {selectedClub.leadEmail}
                </span>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
