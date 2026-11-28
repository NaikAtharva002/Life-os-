import React, { useState } from 'react';
import { FileText, Orbit } from 'lucide-react';
import { SegmentedTabs } from '../components/layout';
import ObsidianPage from './ObsidianPage';
import KnowledgeUniversePage from './KnowledgeUniversePage';

type KnowledgeMode = 'vault' | 'graph';

/**
 * Unified Notes & Knowledge workspace pairing the Markdown Vault and Knowledge Universe graph.
 */
export default function KnowledgePage({ initialMode = 'vault' }: { initialMode?: KnowledgeMode }) {
  const [mode, setMode] = useState<KnowledgeMode>(initialMode);

  if (mode === 'graph') {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', height: '100%', minHeight: '720px' }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '10px 16px',
            borderBottom: '1px solid var(--border-subtle)',
            background: 'var(--bg-surface)',
          }}
        >
          <SegmentedTabs<KnowledgeMode>
            items={[
              { id: 'vault', label: 'Notes Vault', icon: FileText },
              { id: 'graph', label: 'Knowledge Universe', icon: Orbit },
            ]}
            activeId={mode}
            onChange={setMode}
            ariaLabel="Knowledge workspace mode"
          />
        </div>
        <div style={{ flex: 1, minHeight: 0 }}>
          <KnowledgeUniversePage />
        </div>
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
        <SegmentedTabs<KnowledgeMode>
          items={[
            { id: 'vault', label: 'Notes Vault', icon: FileText },
            { id: 'graph', label: 'Knowledge Universe', icon: Orbit },
          ]}
          activeId={mode}
          onChange={setMode}
          ariaLabel="Knowledge workspace mode"
        />
      </div>
      <ObsidianPage />
    </div>
  );
}
