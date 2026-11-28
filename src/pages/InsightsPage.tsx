import React, { useState } from 'react';
import {
  BrainCircuit,
  TrendingUp,
  Lightbulb,
  ArrowRight,
  GitCompare,
  AlertTriangle,
  CheckCircle2,
  ShieldAlert,
} from 'lucide-react';
import useStore from '../store/useStore';
import { DomainPageLayout, EntityLinkChip } from '../components/layout';
import { useOSIntelligence } from '../hooks/useOSIntelligence';
import { EmptyState } from '../components/ui';
import type { RecommendationItem } from '../types';

type InsightsTab = 'all' | 'causal' | 'predictive' | 'recommendations';

export default function InsightsPage() {
  const setActiveView = useStore((s) => s.setActiveView);
  const startTaskFocusSession = useStore((s) => s.startTaskFocusSession);

  const {
    performance,
    causalInsights,
    predictiveInsights,
    recommendations,
  } = useOSIntelligence();

  const [activeTab, setActiveTab] = useState<InsightsTab>('all');

  const handleRecommendationAction = (rec: RecommendationItem) => {
    if (rec.actionPayload?.type === 'focus_task' && rec.actionPayload.id) {
      startTaskFocusSession(rec.actionPayload.id);
      setActiveView('cadence', 'focus');
      return;
    }
    setActiveView(rec.targetView);
  };

  return (
    <DomainPageLayout<InsightsTab>
      domain="intelligence"
      title="Causal, Predictive & Recommendation Engine"
      subtitle="Cross-domain pattern detection, forward risk forecasts, and prioritized next actions synthesized from your local state."
      badge={`${causalInsights.length + predictiveInsights.length + recommendations.length} signals`}
      metrics={[
        {
          id: 'perf-score',
          label: 'Performance Index',
          value: `${performance.overallScore}%`,
          sublabel: 'composite score',
          icon: BrainCircuit,
          tone: performance.overallScore >= 70 ? 'success' : 'accent',
        },
        {
          id: 'causal-count',
          label: 'Causal Signals',
          value: causalInsights.length,
          sublabel: 'cross-domain links',
          icon: GitCompare,
        },
        {
          id: 'forecast-count',
          label: 'Risk Forecasts',
          value: predictiveInsights.filter((p) => p.riskLevel !== 'healthy').length,
          sublabel: 'attention items',
          icon: TrendingUp,
          tone: predictiveInsights.some((p) => p.riskLevel === 'critical') ? 'danger' : 'default',
        },
        {
          id: 'rec-count',
          label: 'Recommendations',
          value: recommendations.length,
          sublabel: 'actionable steps',
          icon: Lightbulb,
          tone: 'warning',
        },
      ]}
      tabs={[
        { id: 'all', label: 'All Signals' },
        { id: 'causal', label: 'Causal Intelligence', icon: GitCompare, badge: causalInsights.length },
        { id: 'predictive', label: 'Predictive Insights', icon: TrendingUp, badge: predictiveInsights.length },
        { id: 'recommendations', label: 'Recommendations', icon: Lightbulb, badge: recommendations.length },
      ]}
      activeTab={activeTab}
      onTabChange={setActiveTab}
    >
      {(activeTab === 'all' || activeTab === 'recommendations') && (
        <section className="editorial-island">
          <div className="editorial-island-header">
            <div>
              <span className="section-eyebrow">Recommendation Engine</span>
              <h2 className="text-heading-section" style={{ color: 'var(--text-primary)', marginTop: '2px' }}>
                Prioritized Next Actions
              </h2>
            </div>
          </div>
          {recommendations.length === 0 ? (
            <EmptyState
              illustration="goals"
              badge="Aligned"
              title="No urgent interventions needed."
              description="Your tasks, habits, attendance, and goals are balanced."
            />
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {recommendations.map((rec) => (
                <div
                  key={rec.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: '12px',
                    padding: '12px 14px',
                    borderRadius: 'var(--radius-sm)',
                    background: 'var(--bg-elevated)',
                    border: '1px solid var(--border-default)',
                  }}
                >
                  <div style={{ flex: '1 1 260px', minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                      <span
                        className={`badge ${
                          rec.impact === 'high'
                            ? 'badge-danger'
                            : rec.impact === 'medium'
                            ? 'badge-warning'
                            : 'badge-silver'
                        }`}
                      >
                        {rec.impact} impact
                      </span>
                      <span style={{ fontSize: '13.5px', fontWeight: 600, color: 'var(--text-primary)' }}>
                        {rec.title}
                      </span>
                    </div>
                    <div style={{ fontSize: '12px', color: 'var(--text-secondary)', lineHeight: 1.45 }}>
                      {rec.rationale}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRecommendationAction(rec)}
                    className="btn btn-primary btn-sm"
                  >
                    {rec.actionLabel} <ArrowRight size={13} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {(activeTab === 'all' || activeTab === 'predictive') && (
        <section className="editorial-island">
          <div className="editorial-island-header">
            <div>
              <span className="section-eyebrow">Predictive Insights</span>
              <h2 className="text-heading-section" style={{ color: 'var(--text-primary)', marginTop: '2px' }}>
                Forward Trajectories & Risk Forecasts
              </h2>
            </div>
          </div>
          {predictiveInsights.length === 0 ? (
            <p style={{ margin: 0, fontSize: '13px', color: 'var(--text-muted)' }}>
              Add subjects, goal deadlines, or monthly budgets to unlock trajectory forecasts.
            </p>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '12px' }}>
              {predictiveInsights.map((pred) => (
                <div
                  key={pred.id}
                  className="card card-sm"
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '8px',
                    borderLeft: `3px solid ${
                      pred.riskLevel === 'critical'
                        ? 'var(--status-danger)'
                        : pred.riskLevel === 'warning'
                        ? 'var(--status-warning)'
                        : 'var(--status-success)'
                    }`,
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                    <span style={{ fontSize: '13px', fontWeight: 700, color: 'var(--text-primary)' }}>
                      {pred.title}
                    </span>
                    <span className="font-tabular badge badge-silver">{pred.metricValue}</span>
                  </div>
                  <div style={{ fontSize: '12px', color: 'var(--text-secondary)', lineHeight: 1.45 }}>
                    {pred.projectedOutcome}
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 'auto' }}>
                    <span style={{ fontSize: '11px', color: 'var(--text-muted)', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                      {pred.riskLevel === 'critical' ? (
                        <ShieldAlert size={12} color="var(--status-danger)" />
                      ) : pred.riskLevel === 'warning' ? (
                        <AlertTriangle size={12} color="var(--status-warning)" />
                      ) : (
                        <CheckCircle2 size={12} color="var(--status-success)" />
                      )}
                      {pred.horizonDays}d horizon
                    </span>
                    <EntityLinkChip label="Inspect" targetView={pred.targetView} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {(activeTab === 'all' || activeTab === 'causal') && (
        <section className="editorial-island">
          <div className="editorial-island-header">
            <div>
              <span className="section-eyebrow">Causal Intelligence</span>
              <h2 className="text-heading-section" style={{ color: 'var(--text-primary)', marginTop: '2px' }}>
                Cross-Domain Cause & Effect Analysis
              </h2>
            </div>
          </div>
          {causalInsights.length === 0 ? (
            <p style={{ margin: 0, fontSize: '13px', color: 'var(--text-muted)' }}>
              Log workouts, evening reviews, and goal-linked tasks to compute cross-domain correlations.
            </p>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '12px' }}>
              {causalInsights.map((c) => (
                <div key={c.id} className="card card-sm" style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                    <span style={{ fontSize: '13px', fontWeight: 700, color: 'var(--text-primary)' }}>
                      {c.causeLabel} → {c.effectLabel}
                    </span>
                    <span className={`badge font-tabular ${c.direction === 'positive' ? 'badge-success' : 'badge-warning'}`}>
                      r = {c.correlationStrength > 0 ? `+${c.correlationStrength}` : c.correlationStrength}
                    </span>
                  </div>
                  <p style={{ margin: 0, fontSize: '12px', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                    {c.explanation}
                  </p>
                  <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                    Confidence: {c.confidence} · Sample size: {c.sampleSize}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </DomainPageLayout>
  );
}
