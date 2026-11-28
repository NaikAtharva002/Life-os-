import React, { useState, useRef, useEffect } from 'react';
import { Bell, Check, CheckCheck, AlertTriangle, Info, AlertCircle, X, ArrowRight } from 'lucide-react';
import useStore from '../store/useStore';
import { useOSIntelligence } from '../hooks/useOSIntelligence';

/**
 * Global toolbar notification bell + dropdown panel backed by derived SystemNotifications.
 */
export default function NotificationCenterPopover() {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const setActiveView = useStore((s) => s.setActiveView);
  const markNotificationRead = useStore((s) => s.markNotificationRead);
  const markAllNotificationsRead = useStore((s) => s.markAllNotificationsRead);
  const dismissNotification = useStore((s) => s.dismissNotification);

  const { notifications, unreadNotificationCount } = useOSIntelligence();

  useEffect(() => {
    if (!open) return;
    const onOutsideClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    window.addEventListener('mousedown', onOutsideClick);
    return () => window.removeEventListener('mousedown', onOutsideClick);
  }, [open]);

  const iconForSeverity = (severity: string) => {
    if (severity === 'critical') return <AlertCircle size={14} color="var(--status-danger)" />;
    if (severity === 'warning') return <AlertTriangle size={14} color="var(--status-warning)" />;
    return <Info size={14} color="var(--status-info)" />;
  };

  return (
    <div ref={containerRef} style={{ position: 'relative' }}>
      <button
        type="button"
        onClick={() => setOpen((p) => !p)}
        className="btn btn-ghost btn-icon"
        aria-label="System notifications"
        title="System notifications"
        style={{ position: 'relative' }}
      >
        <Bell size={15} />
        {unreadNotificationCount > 0 && (
          <span
            className="font-tabular"
            style={{
              position: 'absolute',
              top: '2px',
              right: '2px',
              minWidth: '14px',
              height: '14px',
              padding: '0 3px',
              borderRadius: '9999px',
              background: 'var(--status-danger)',
              color: '#FFFFFF',
              fontSize: '9px',
              fontWeight: 700,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              lineHeight: 1,
            }}
          >
            {unreadNotificationCount > 9 ? '9+' : unreadNotificationCount}
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="System Notifications Panel"
          style={{
            position: 'absolute',
            top: 'calc(100% + 8px)',
            right: 0,
            width: '360px',
            maxWidth: 'calc(100vw - 24px)',
            maxHeight: '420px',
            overflowY: 'auto',
            background: 'var(--bg-surface)',
            border: '1px solid var(--border-default)',
            borderRadius: 'var(--radius-lg)',
            boxShadow: 'var(--shadow-xl)',
            zIndex: 120,
            padding: '12px',
            display: 'flex',
            flexDirection: 'column',
            gap: '10px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingBottom: '8px', borderBottom: '1px solid var(--border-subtle)' }}>
            <div>
              <div style={{ fontSize: '13px', fontWeight: 700, color: 'var(--text-primary)' }}>
                System Notifications
              </div>
              <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                {unreadNotificationCount} unread across Life OS
              </div>
            </div>
            {notifications.length > 0 && (
              <button
                type="button"
                onClick={() => markAllNotificationsRead(notifications.map((n) => n.id))}
                className="btn btn-ghost btn-sm"
                style={{ fontSize: '11px', padding: '4px 8px' }}
              >
                <CheckCheck size={12} /> Mark all read
              </button>
            )}
          </div>

          {notifications.length === 0 ? (
            <div style={{ padding: '20px 8px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '12.5px' }}>
              All systems nominal. No active alerts.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {notifications.map((n) => (
                <div
                  key={n.id}
                  style={{
                    padding: '10px 12px',
                    borderRadius: 'var(--radius-sm)',
                    background: n.isRead ? 'var(--bg-subtle)' : 'var(--bg-elevated)',
                    border: '1px solid var(--border-default)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '6px',
                    opacity: n.isRead ? 0.78 : 1,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '8px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', minWidth: 0 }}>
                      {iconForSeverity(n.severity)}
                      <span style={{ fontSize: '12.5px', fontWeight: 600, color: 'var(--text-primary)' }}>
                        {n.title}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => dismissNotification(n.id)}
                      className="btn btn-ghost btn-icon"
                      style={{ width: '20px', height: '20px', padding: 0 }}
                      aria-label={`Dismiss ${n.title}`}
                    >
                      <X size={12} />
                    </button>
                  </div>
                  <div style={{ fontSize: '11.5px', color: 'var(--text-secondary)', lineHeight: 1.45 }}>
                    {n.message}
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: '2px' }}>
                    <button
                      type="button"
                      onClick={() => {
                        markNotificationRead(n.id);
                        setActiveView(n.targetView);
                        setOpen(false);
                      }}
                      className="btn btn-ghost btn-sm"
                      style={{ padding: '2px 6px', fontSize: '11px', color: 'var(--accent-light)' }}
                    >
                      Open module <ArrowRight size={11} />
                    </button>
                    {!n.isRead && (
                      <button
                        type="button"
                        onClick={() => markNotificationRead(n.id)}
                        className="btn btn-ghost btn-sm"
                        style={{ padding: '2px 6px', fontSize: '11px', color: 'var(--text-muted)' }}
                      >
                        <Check size={11} /> Read
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
