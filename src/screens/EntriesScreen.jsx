import React, { useState, useEffect, useCallback } from 'react';
import { getToday, fmt, fmtH, parseHHMM, effBillable, isHourly, billingOnSave } from '../utils';
import { groupProjectsByArea, projectsToFilter, projectLabel } from '../project-groups';
import { dateInputStyle } from '../components/TopbarPeriod';
import { EditIcon, TrashIcon } from '../components/icons';

// "mer 7 ott 2026", come nel resto dell'app. L'anno resta: il Registro copre intervalli lunghi.
const dateLabel = dateStr => new Date(`${dateStr}T00:00:00`)
  .toLocaleDateString('it-IT', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });

function defaultFrom() {
  const d = new Date(getToday().getFullYear(), getToday().getMonth(), 1);
  return fmt(d);
}
function defaultTo() {
  return fmt(getToday());
}

export default function EntriesScreen({ clients, projects, onEntryChange }) {
  const [from, setFrom] = useState(defaultFrom);
  const [to, setTo]     = useState(defaultTo);
  const [filterClientId, setFilterClientId] = useState('');
  const [filterProjectId, setFilterProjectId] = useState('');
  const [entries, setEntries] = useState([]);
  const [editingId, setEditingId] = useState(null);
  const [editState, setEditState] = useState({});
  const [confirmDelete, setConfirmDelete] = useState(null);

  const load = useCallback(() => {
    if (from && to && from <= to) {
      window.api.getEntries(from, to).then(setEntries);
    }
  }, [from, to]);

  useEffect(() => { load(); }, [load]);

  function projectOf(e) { return projects.find(p => p.id === e.projectId); }
  function clientOf(e) {
    const p = projectOf(e);
    return p ? clients.find(c => c.id === p.clientId) : null;
  }

  function startEdit(entry) {
    setEditingId(entry.id);
    const billableStr = entry.billableHours == null
      ? fmtH(entry.hours)
      : fmtH(entry.billableHours);
    setEditState({
      date: entry.date,
      hours: fmtH(entry.hours),
      billable: billableStr,
      projectId: entry.projectId,
      billed: entry.billed,
    });
  }

  async function commitEdit(entry) {
    const parsed = parseHHMM(editState.hours);
    if (isNaN(parsed) || parsed < 0) return;
    const entryClient = clients.find(c => {
      const p = projects.find(p2 => p2.id === editState.projectId);
      return p && c.id === p.clientId;
    });
    const updated = {
      ...entry,
      date: editState.date,
      hours: parsed,
      projectId: editState.projectId,
      ...billingOnSave(
        entry,
        { hours: parsed, billableHours: parseHHMM(editState.billable), billed: editState.billed },
        isHourly(entryClient),
      ),
    };
    await window.api.saveEntry(updated);
    setEditingId(null);
    load();
    onEntryChange?.();
  }

  async function handleDelete(id) {
    await window.api.deleteEntry(id);
    setConfirmDelete(null);
    load();
    onEntryChange?.();
  }

  const filterGroups = groupProjectsByArea(clients,
    projectsToFilter(projects, entries, { clientId: filterClientId, projectId: filterProjectId }));

  const filtered = entries.filter(e => {
    if (filterClientId) {
      const p = projects.find(p2 => p2.id === e.projectId);
      if (!p || p.clientId !== filterClientId) return false;
    }
    if (filterProjectId && e.projectId !== filterProjectId) return false;
    return true;
  });

  const sorted = [...filtered].sort((a, b) => b.date.localeCompare(a.date));

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>

      {/* Filters */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
        <input type="date" aria-label="Dal" value={from} onChange={e => setFrom(e.target.value)} style={inputStyle} />
        <span style={{ fontSize: 11, color: 'var(--tb-text-faint)' }}>–</span>
        <input type="date" aria-label="Al" value={to} onChange={e => setTo(e.target.value)} style={inputStyle} />

        <select aria-label="Area" value={filterClientId}
          onChange={e => { setFilterClientId(e.target.value); setFilterProjectId(''); }}
          style={selectStyle}>
          <option value="">Tutte le aree</option>
          {clients.map(c => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>

        <select aria-label="Progetto" value={filterProjectId}
          onChange={e => setFilterProjectId(e.target.value)}
          style={selectStyle}>
          <option value="">Tutti i progetti</option>
          {filterGroups.map(g => (
            <optgroup key={g.id} label={g.name}>
              {g.projects.map(p => <option key={p.id} value={p.id}>{projectLabel(p)}</option>)}
            </optgroup>
          ))}
        </select>

        <span style={{ fontSize: 11, color: 'var(--tb-text-secondary)', marginLeft: 'auto' }}>
          {filtered.length} registrazion{filtered.length === 1 ? 'e' : 'i'} · {fmtH(filtered.reduce((s, e) => s + e.hours, 0))}
          {(() => {
            const totBill = filtered.reduce((s, e) => {
              const cli = clientOf(e);
              if (!isHourly(cli)) return s;
              return s + effBillable(e);
            }, 0);
            const totTracked = filtered.reduce((s, e) => s + e.hours, 0);
            if (Math.abs(totBill - totTracked) < 0.001) return null;
            return <> · <span className="tb-divergent">◇</span> <span style={{ color: 'var(--tb-text-secondary)' }}>{fmtH(totBill)} fatt.</span></>;
          })()}
        </span>
      </div>

      {/* Table */}
      {sorted.length === 0 ? (
        <div style={{ padding: '40px 0', textAlign: 'center', color: 'var(--tb-text-muted)', fontSize: 13 }}>
          Nessuna registrazione nel periodo selezionato.
        </div>
      ) : (
        <div style={{ background: 'var(--tb-panel-bg)', border: '1px solid var(--tb-panel-border)', borderRadius: 8, overflow: 'hidden' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
            <thead>
              <tr style={{ background: 'var(--tb-sidebar-bg)' }}>
                {[['Data'], ['Area'], ['Progetto'], ['Ore', 'right'], ['Fatturabili', 'right'], ['Fatturato', 'center'], ['']].map(([h, textAlign = 'left']) => (
                  <th key={h} style={{ ...thStyle, textAlign }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {sorted.map(entry => {
                const client = clientOf(entry);
                const project = projectOf(entry);
                const isEditing = editingId === entry.id;
                const isConfirm = confirmDelete === entry.id;

                return (
                  <tr key={entry.id}
                    style={{
                      background: isEditing ? 'var(--tb-panel-bg-soft)' : 'transparent',
                      borderTop: '1px solid var(--tb-border-soft)',
                    }}>

                    {/* Date */}
                    <td style={tdStyle}>
                      {isEditing
                        ? <input type="date" value={editState.date}
                            onChange={e => setEditState(s => ({ ...s, date: e.target.value }))}
                            style={{ ...inputStyle, width: 130 }} />
                        : <span style={{ fontVariantNumeric: 'tabular-nums' }}>{dateLabel(entry.date)}</span>
                      }
                    </td>

                    {/* Client */}
                    <td style={tdStyle}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        {client && <div style={{ width: 7, height: 7, borderRadius: '50%',
                          background: client.color, flexShrink: 0 }} />}
                        <span style={{ color: 'var(--tb-text-secondary)' }}>{client?.name ?? '—'}</span>
                      </div>
                    </td>

                    {/* Project */}
                    <td style={tdStyle}>
                      {isEditing
                        ? <select aria-label="Progetto della registrazione" value={editState.projectId}
                            onChange={e => setEditState(s => ({ ...s, projectId: e.target.value }))}
                            style={selectStyle}>
                            {groupProjectsByArea(clients, projects).map(g => (
                              <optgroup key={g.id} label={g.name}>
                                {g.projects.map(p => (
                                  <option key={p.id} value={p.id}>{g.id ? `${g.name} / ` : ''}{projectLabel(p)}</option>
                                ))}
                              </optgroup>
                            ))}
                          </select>
                        : <span style={{ color: 'var(--tb-text-primary)' }}>{project?.name ?? '—'}</span>
                      }
                    </td>

                    {/* Hours */}
                    <td style={{ ...tdStyle, textAlign: 'right', fontVariantNumeric: 'tabular-nums', fontWeight: 600 }}>
                      {isEditing
                        ? <input value={editState.hours}
                            onChange={e => setEditState(s => ({ ...s, hours: e.target.value }))}
                            onKeyDown={e => {
                              if (e.key === 'Enter') commitEdit(entry);
                              if (e.key === 'Escape') setEditingId(null);
                            }}
                            style={{ ...inputStyle, width: 70, textAlign: 'right' }} />
                        : fmtH(entry.hours)
                      }
                    </td>

                    {/* Billable hours */}
                    <td style={{ ...tdStyle, textAlign: 'right', fontVariantNumeric: 'tabular-nums', fontWeight: 600 }}>
                      {!isHourly(client) ? (
                        <span style={{ color: 'var(--tb-text-faint)' }}>—</span>
                      ) : isEditing ? (
                        <input value={editState.billable}
                          onChange={e => setEditState(s => ({ ...s, billable: e.target.value }))}
                          onKeyDown={e => {
                            if (e.key === 'Enter') commitEdit(entry);
                            if (e.key === 'Escape') setEditingId(null);
                          }}
                          style={{ ...inputStyle, width: 70, textAlign: 'right' }} />
                      ) : (() => {
                        const eff = effBillable(entry);
                        const diverges = entry.billableHours != null && Math.abs(entry.billableHours - entry.hours) > 0.001;
                        return (
                          <span title={diverges ? `Lavorate: ${fmtH(entry.hours)}` : undefined}>
                            {fmtH(eff)}
                            {diverges && <span className="tb-divergent" style={{ marginLeft: 5 }}>◇</span>}
                          </span>
                        );
                      })()}
                    </td>

                    {/* Billed */}
                    <td style={{ ...tdStyle, textAlign: 'center' }}>
                      {isHourly(client)
                        ? isEditing
                          ? <input type="checkbox" checked={editState.billed}
                              onChange={e => setEditState(s => ({ ...s, billed: e.target.checked }))} />
                          : entry.billed
                            ? <span className="tb-glyph" style={{ fontSize: 11 }}>✓</span>
                            : <span style={{ color: 'var(--tb-text-muted)', fontSize: 11 }}>○</span>
                        : <span style={{ color: 'var(--tb-text-muted)', fontSize: 11 }}>—</span>
                      }
                    </td>

                    {/* Actions */}
                    <td style={{ ...tdStyle, whiteSpace: 'nowrap' }}>
                      <span style={{ display: 'flex', gap: 6, alignItems: 'center', justifyContent: 'flex-end' }}>
                        {isConfirm ? (
                          <>
                            <span style={{ fontSize: 11, color: 'var(--tb-text-muted)' }}>Eliminare?</span>
                            <ActionBtn onClick={() => handleDelete(entry.id)}><WarningIcon />Sì</ActionBtn>
                            <ActionBtn onClick={() => setConfirmDelete(null)}>No</ActionBtn>
                          </>
                        ) : isEditing ? (
                          <>
                            <ActionBtn primary label="Salva" onClick={() => commitEdit(entry)}>✓</ActionBtn>
                            <ActionBtn label="Annulla" onClick={() => setEditingId(null)}>×</ActionBtn>
                          </>
                        ) : (
                          <>
                            <ActionBtn label="Modifica" onClick={() => startEdit(entry)}><EditIcon /></ActionBtn>
                            <ActionBtn label="Elimina" onClick={() => setConfirmDelete(entry.id)}><TrashIcon /></ActionBtn>
                          </>
                        )}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

const inputStyle = dateInputStyle;

const selectStyle = { ...dateInputStyle, maxWidth: 200 };

const thStyle = {
  padding: '8px 12px', fontSize: 11,
  fontWeight: 800, letterSpacing: '0.08em', textTransform: 'uppercase',
  color: 'var(--tb-text-muted)',
};

const tdStyle = {
  padding: '8px 12px', verticalAlign: 'middle',
  color: 'var(--tb-text-primary)',
};

// Nessun rosso/verde: la conferma di eliminazione si distingue per l'icona di avviso.
function WarningIcon() {
  return (
    <svg width="10" height="10" viewBox="0 0 14 14" fill="none" style={{ flexShrink: 0 }}>
      <path d="M7 1.5 13 12.5H1L7 1.5Z" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" />
      <path d="M7 5.5v3.2" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
      <circle cx="7" cy="10.8" r="0.9" fill="currentColor" />
    </svg>
  );
}

// Con `label` il contenuto è un'icona: il nome va nel title e per gli screen reader.
function ActionBtn({ onClick, children, label, primary }) {
  const [hover, setHover] = useState(false);
  const filled = primary || hover;
  return (
    <button type="button" onClick={onClick} title={label} aria-label={label}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      style={{
        display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 4,
        minWidth: 28, height: 24, padding: label ? 0 : '0 8px', borderRadius: 4,
        fontSize: 11, fontWeight: 600, fontFamily: "'Open Sans', sans-serif",
        border: `1px solid ${filled ? 'var(--tb-text-primary)' : 'var(--tb-border-mid)'}`,
        background: filled ? 'var(--tb-text-primary)' : 'transparent',
        color: filled ? 'var(--tb-panel-bg)' : 'var(--tb-text-secondary)',
        cursor: 'pointer', transition: 'all 0.1s',
      }}>
      {children}
    </button>
  );
}
