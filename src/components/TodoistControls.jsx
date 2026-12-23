import React, { useState } from 'react';

export function TodoistControlBar({ children }) {
  return (
    <div style={{
      display: 'flex', alignItems: 'stretch', border: '1px solid var(--tb-border)',
      borderRadius: 6, background: 'var(--tb-panel-bg-soft)', overflow: 'hidden',
    }}>
      <span style={{
        display: 'flex', alignItems: 'center', padding: '0 10px',
        fontSize: 11, fontWeight: 800, letterSpacing: '0.1em', textTransform: 'uppercase',
        color: 'var(--tb-text-faint)',
      }}>Todoist</span>
      {children}
    </div>
  );
}

export function TodoistSyncButton({ onRefresh, lastSyncLabel, title, disabled = false }) {
  const [busy, setBusy] = useState(false);

  async function handleClick() {
    setBusy(true);
    try {
      await onRefresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <button onClick={handleClick} disabled={busy || disabled}
      title={title}
      style={{
        display: 'flex', alignItems: 'center', gap: 6,
        fontSize: 11, fontWeight: 700, padding: '0 10px', height: 28,
        background: 'transparent', border: 'none', borderLeft: '1px solid var(--tb-border)',
        color: 'var(--tb-text-secondary)',
        cursor: busy ? 'wait' : disabled ? 'default' : 'pointer', fontFamily: "'Open Sans', sans-serif",
        opacity: busy || disabled ? 0.6 : 1, transition: 'opacity 0.15s',
      }}>
      <svg width="10" height="10" viewBox="0 0 10 10" fill="none"
        style={{ animation: busy ? 'tbspin 0.8s linear infinite' : 'none', flexShrink: 0 }}>
        <path d="M9 5a4 4 0 1 1-1.2-2.8M9 1.5V3.5H7" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" fill="none"/>
      </svg>
      <span>Aggiorna</span>
      {lastSyncLabel && <span style={{ color: 'var(--tb-text-faint)', fontWeight: 600 }}>{lastSyncLabel}</span>}
      <style>{`@keyframes tbspin { to { transform: rotate(360deg); } }`}</style>
    </button>
  );
}
