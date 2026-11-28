import React, { useEffect, useState } from 'react';
import { Compass, Moon, History } from 'lucide-react';
import useStore from '../store/useStore';
import { DomainPageLayout } from '../components/layout';
import FocusModePage from './FocusModePage';
import EveningReviewPage from './EveningReviewPage';
import ReviewHistoryPage from './ReviewHistoryPage';

type CadenceTab = 'focus' | 'review' | 'history';

export default function CadencePage({ initialTab }: { initialTab?: CadenceTab }) {
  const viewTab = useStore((s) => s.viewTabs['cadence']) as CadenceTab | undefined;
  const setViewTab = useStore((s) => s.setViewTab);
  const eveningReviews = useStore((s) => s.eveningReviews);
  const tasks = useStore((s) => s.tasks);

  const [activeTab, setActiveTab] = useState<CadenceTab>(initialTab || viewTab || 'focus');

  useEffect(() => {
    if (initialTab) setActiveTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    if (viewTab && !initialTab) setActiveTab(viewTab);
  }, [viewTab, initialTab]);

  const handleTabChange = (tab: CadenceTab) => {
    setActiveTab(tab);
    setViewTab('cadence', tab);
  };

  const openTasksCount = tasks.filter((t) => !t.isCompleted && !t.isArchived).length;

  return (
    <DomainPageLayout<CadenceTab>
      domain="command"
      title="Focus & Daily Review"
      subtitle="Run distraction-free deep focus sprints, close your day with structured reflection, and inspect review history."
      badge={`${eveningReviews.length} reviews logged`}
      tabs={[
        { id: 'focus', label: 'Deep Focus', icon: Compass, badge: openTasksCount },
        { id: 'review', label: 'Evening Review', icon: Moon },
        { id: 'history', label: 'Review Archive', icon: History, badge: eveningReviews.length },
      ]}
      activeTab={activeTab}
      onTabChange={handleTabChange}
    >
      {activeTab === 'focus' && <FocusModePage />}
      {activeTab === 'review' && <EveningReviewPage />}
      {activeTab === 'history' && <ReviewHistoryPage />}
    </DomainPageLayout>
  );
}
