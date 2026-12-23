import React, { createContext, useContext } from 'react';
import { createPortal } from 'react-dom';

// Elemento della barra in alto che ospita il periodo della schermata aperta. Lo fornisce App;
// è null finché la barra non è montata. Senza provider (nei test) il contenuto resta sul posto.
export const TopbarSlotContext = createContext(undefined);

export function TopbarSlot({ children }) {
  const slot = useContext(TopbarSlotContext);
  if (slot === undefined) return children;
  return slot && createPortal(children, slot);
}

// Frecce e "Oggi" stanno a sinistra dell'etichetta: così non si spostano quando cambia lunghezza.
// La barra è anche la zona di trascinamento della finestra: i controlli devono uscirne (no-drag).
export function PeriodNav({ label, offset, setOffset }) {
  return (
    <>
      <div className="tb-period-nav">
        <button type="button" aria-label="Periodo precedente" onClick={() => setOffset(o => o - 1)}>‹</button>
        <button type="button" className="tb-period-today" disabled={offset === 0} onClick={() => setOffset(0)}>Oggi</button>
        <button type="button" aria-label="Periodo successivo" onClick={() => setOffset(o => o + 1)}>›</button>
      </div>
      <span aria-live="polite" style={{ fontSize: 13, fontWeight: 700, color: 'var(--tb-topbar-text)', whiteSpace: 'nowrap' }}>{label}</span>
    </>
  );
}

export const dateInputStyle = {
  fontSize: 12, padding: '4px 6px', borderRadius: 5,
  border: '1px solid var(--tb-border-mid)',
  background: 'var(--tb-input-bg)', color: 'var(--tb-text-primary)',
  fontFamily: "'Open Sans', sans-serif",
};
