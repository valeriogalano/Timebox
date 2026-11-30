import React, { useState, useEffect, useMemo, useRef } from 'react';
import { doneCutoff, isDone } from '../week-done';
import { billableTotals, hourlyRate } from '../billable-totals';
import { getToday, MONTHS_IT, getMondayOfWeek, addDays, fmt, fmtH, parseHHMM, effBillable, isHourly, SLOTS } from '../utils';
import { getEffectiveBlocks } from '../dayPlanning';
import { forecastTodayIndex, forecastUsage } from '../week-forecast';
import { areaGaps, gapWithinTolerance, referenceHoursByArea, templateHoursByArea, targetWarnings, weekTargets } from '../area-targets';
import { withAreaStatus } from './WeeklyView';
import { areaMix } from '../area-colors';
import { sumByProject, usageMaps, usageOf, kindNote, fmtUsage, loadProjectTotals } from '../cap-usage';
import { capRunway, runwaySummary, statusFor, templateActionLabel, templateCalibration, PERSIST_WINDOW, MIN_HISTORY, MOST_RATIO, RUNWAY_ORDER, RUNWAY_WINDOW, TOLERANCE_LABEL } from '../progress-insights';
import OverCapacityBar from '../components/OverCapacityBar';
import Glyph from '../components/Glyph';
import HelpDot from '../components/HelpDot';

// Redesign: nessun colore di stato. L'identità è solo l'area (client.color).
// over/under/in-line si leggono per posizione/glyph, non per verde/arancio/rosso.
const COL_OVER  = 'var(--tb-text-primary)';

const TREND_WEEKS  = 8;
const TREND_MONTHS = 6;
const PLANNING_DAYS = 7;
const SMALL_MULT_WEEKS = TREND_WEEKS;

function fmtEur(n) {
  if (n == null) return '—';
  return '€' + Math.round(n).toLocaleString('it-IT');
}

function clientWeeklyCapacity(clientId, recurring) {
  return recurring
    .filter(r => r.clientId === clientId)
    .reduce((s, r) => s + r.hours, 0);
}

// Returns the monday and sunday (as fmt strings) for a week at offset from current
function weekRange(offset) {
  const monday = getMondayOfWeek(getToday());
  const start  = addDays(monday, offset * 7);
  const end    = addDays(start, 6);
  return { start, end, startStr: fmt(start), endStr: fmt(end) };
}

function periodLabel(offset) {
  const { start, end } = weekRange(offset);
  const sm = start.getDate();
  const em = end.getDate();
  const startMonth = MONTHS_IT[start.getMonth()].slice(0, 3);
  const endMonth   = MONTHS_IT[end.getMonth()].slice(0, 3);
  if (start.getMonth() === end.getMonth()) {
    return `${sm} – ${em} ${endMonth} ${end.getFullYear()}`;
  }
  return `${sm} ${startMonth} – ${em} ${endMonth} ${end.getFullYear()}`;
}

// ── Main component ────────────────────────────────────────────────────────────
export default function ProgressScreen({ clients, projects, recurring, screen, initialLens, onLensConsumed, weekOffset, setWeekOffset, externalRefreshTick }) {
  // Settimana condivisa con la vista Settimana (stato sollevato in App), così la
  // selezione si mantiene passando da una schermata all'altra.
  const periodOffset = weekOffset;
  const setPeriodOffset = setWeekOffset;
  const [entries, setEntries]           = useState([]);
  const [projectTotals, setProjectTotals] = useState({});
  const [overridesByWeek, setOverridesByWeek] = useState({});
  const [trendLens, setTrendLens] = useState(initialLens || 'settimana'); // settimana | trend | prospettiva
  const [targetRows, setTargetRows] = useState([]);
  const [areaStatuses, setAreaStatuses] = useState({});
  const [calibRows, setCalibRows] = useState(null);   // { weekKey: righe degli obiettivi }

  // Deep-link (es. dallo specchietto in Settimana → Andamento/Settimana): consuma
  // l'intento una volta, così le aperture successive tornano al default.
  useEffect(() => { if (initialLens) onLensConsumed?.(); }, []);

  const currentWeekKey = fmt(addDays(getMondayOfWeek(getToday()), periodOffset * 7));

  // Fetch range covers current week + trend history
  const fetchRange = useMemo(() => {
    const monday = addDays(getMondayOfWeek(getToday()), periodOffset * 7);
    const trendStart = addDays(getMondayOfWeek(getToday()), -(TREND_WEEKS - 1) * 7 + periodOffset * 7);
    // La taratura del template guarda le ultime PERSIST_WINDOW settimane chiuse da oggi,
    // qualunque sia la settimana scelta: il fetch deve arrivare fin lì.
    const calibStart = addDays(getMondayOfWeek(getToday()), -PERSIST_WINDOW * 7);
    return { from: fmt(calibStart < trendStart ? calibStart : trendStart), to: fmt(addDays(monday, 6)) };
  }, [periodOffset]);

  useEffect(() => {
    if (screen !== 'progress') return;
    window.api.getEntries(fetchRange.from, fetchRange.to).then(setEntries);
    loadProjectTotals().then(setProjectTotals);
    // week_overrides storicizza il pianificato effettivo delle settimane passate
    // (freezeWeeksBeforeRecurringChange lo scrive ad ogni modifica del template
    // ricorrente): usarlo al posto del template corrente rende "Nel tempo" accurato
    // anche quando la ricorrenza cambia nel frattempo.
    window.api.getWeekOverridesRange(fetchRange.from, fetchRange.to).then(rows => {
      const byWeek = {};
      rows.forEach(r => {
        const week = byWeek[r.weekKey] ?? (byWeek[r.weekKey] = {});
        const day = week[r.dayIndex] ?? (week[r.dayIndex] = {});
        day[r.slot] = r.blocks;
      });
      setOverridesByWeek(byWeek);
    });
  }, [screen, fetchRange.from, fetchRange.to]);

  const loadTargets = () => window.api.getWeekAreaTargets(currentWeekKey).then(setTargetRows);
  useEffect(() => {
    if (screen !== 'progress') return;
    loadTargets();
  }, [screen, currentWeekKey]);

  useEffect(() => {
    let live = true;
    window.api.getWeekAreaStatuses(currentWeekKey).then(rows => {
      if (live) setAreaStatuses(Object.fromEntries(rows.map(r => [r.areaId, r.status])));
    });
    return () => { live = false; };
  }, [currentWeekKey, externalRefreshTick]);

  // Taratura del template: le settimane chiuse, dalla più vecchia, e i loro obiettivi salvati.
  const calibWeeks = useMemo(() => Array.from({ length: PERSIST_WINDOW }, (_, i) =>
    fmt(addDays(getMondayOfWeek(getToday()), (i - PERSIST_WINDOW) * 7))), []);
  useEffect(() => {
    if (screen !== 'progress' || trendLens !== 'trend') return;
    let live = true;
    Promise.all(calibWeeks.map(wk => window.api.getWeekAreaTargets(wk)))
      .then(all => live && setCalibRows(Object.fromEntries(calibWeeks.map((wk, i) => [wk, all[i]]))))
      .catch(err => console.error('Obiettivi delle settimane chiuse non letti', err));
    return () => { live = false; };
  }, [screen, trendLens, calibWeeks]);

  // Restituisce se il salvataggio è riuscito: se no, il campo torna al valore di prima.
  async function saveTarget(areaId, hours) {
    try {
      await window.api.addWeekAreaTarget({ weekKey: currentWeekKey, areaId, hours });
    } catch (err) {
      console.error('Obiettivo non salvato', err);
      return false;
    }
    await loadTargets();
    return true;
  }

  // Build a lookup: projectId → clientId
  const projectClientMap = useMemo(() => {
    const m = {};
    projects.forEach(p => { m[p.id] = p.clientId; });
    return m;
  }, [projects]);

  // Effective planned hours per client for a given week: prefers the frozen
  // historical snapshot (week_overrides), falls back to the current recurring
  // template for weeks that never diverged from it.
  function plannedByClientForWeek(weekKey) {
    const result = {};
    clients.forEach(c => { result[c.id] = 0; });
    const weekOverride = overridesByWeek[weekKey];
    for (let dayIndex = 0; dayIndex < PLANNING_DAYS; dayIndex++) {
      for (const slot of SLOTS) {
        const dayOverride = weekOverride && weekOverride[dayIndex];
        const blocks = dayOverride && dayOverride[slot] !== undefined
          ? dayOverride[slot]
          : recurring.filter(r => r.day === dayIndex && r.slot === slot).map(r => ({ clientId: r.clientId, hours: r.hours }));
        blocks.forEach(b => {
          if (b.clientId in result) result[b.clientId] += b.hours;
        });
      }
    }
    return result;
  }

  const plannedByClientEffective = useMemo(
    () => plannedByClientForWeek(currentWeekKey),
    [overridesByWeek, recurring, clients, currentWeekKey],
  );

  // Compute stats for the current week
  const stats = useMemo(() => {
    const { startStr, endStr } = weekRange(periodOffset);
    const periodEntries = entries.filter(e => e.date >= startStr && e.date <= endStr);

    // Settimana in corso: il consuntivo è "fino al giorno corrente" (esclude
    // eventuali entry datate in avanti), con la stessa regola del riepilogo di
    // Settimana (../week-done). La proiezione fine settimana parte da qui.
    const todayStr = fmt(getToday());
    const cutoff = doneCutoff(startStr, endStr, todayStr);
    const consuntivoEntries = periodEntries.filter(e => isDone(e.date, cutoff));

    const actualByClient = {};
    const billableByClient = {};
    clients.forEach(c => { actualByClient[c.id] = 0; billableByClient[c.id] = 0; });
    consuntivoEntries.forEach(e => {
      const cid = projectClientMap[e.projectId];
      if (cid != null) {
        actualByClient[cid] = (actualByClient[cid] ?? 0) + e.hours;
        const cli = clients.find(c => c.id === cid);
        if (cli && isHourly(cli)) {
          billableByClient[cid] = (billableByClient[cid] ?? 0) + effBillable(e);
        }
      }
    });

    const plannedByClient = plannedByClientEffective;

    const capacity  = Object.values(plannedByClient).reduce((s, v) => s + v, 0);
    const totalDone = Object.values(actualByClient).reduce((s, v) => s + v, 0);

    const { eur: billedDoneEur, hours: billableDoneHours } = billableTotals(clients, billableByClient);

    // Uso dei tetti settimanali, su ore lavorate e ore fatturabili (vedi ../cap-usage).
    const weekUsage = usageMaps(sumByProject(consuntivoEntries), projects, clients);

    // Previsto a fine settimana (vedi ../week-forecast): fatto fino a ieri, da oggi in
    // avanti almeno il piano. Oggi include quindi il suo residuo. Sulle settimane chiuse
    // coincide con il fatto: il verdetto si dà sempre sul Previsto.
    const todayIdx = forecastTodayIndex(startStr, todayStr);
    const known = new Set(clients.map(c => c.id));
    const plannedByDay = Array.from({ length: PLANNING_DAYS }, (_, d) => {
      const day = {};
      for (const slot of SLOTS) {
        getEffectiveBlocks(recurring, overridesByWeek, startStr, d, slot).forEach(b => {
          if (known.has(b.clientId)) day[b.clientId] = (day[b.clientId] ?? 0) + b.hours;
        });
      }
      return day;
    });
    const doneByDay = Array.from({ length: PLANNING_DAYS }, () => ({}));
    consuntivoEntries.forEach(e => {
      const cid = projectClientMap[e.projectId];
      // un'ora datata dopo oggi non è ancora fatta (anche in una settimana futura)
      if (!known.has(cid) || e.date > todayStr) return;
      const day = doneByDay[forecastTodayIndex(startStr, e.date)];
      day[cid] = (day[cid] ?? 0) + e.hours;
    });
    // Obiettivo e scarto per area (vedi ../area-targets): scarto = obiettivo − fatto −
    // blocchi rimasti. I blocchi rimasti sono anche il piano che resta per il Previsto dei
    // limiti settimanali: fatto + blocchi rimasti.
    const targets = weekTargets({
      areaIds: clients.map(c => c.id), rows: targetRows,
      templateByArea: referenceHoursByArea({ recurring, plannedByDay, todayIdx }),
    });
    const gaps = areaGaps({
      targets: Object.fromEntries(clients.map(c => [c.id, targets[c.id].target])),
      plannedByDay, doneByDay, todayIdx,
    });
    const remainingByClient = {};
    clients.forEach(c => { remainingByClient[c.id] = gaps.byArea[c.id].remaining; });

    // Fatturabile a consumo, stessa definizione: fatto fatturabile + piano che resta.
    const projectionEur = billableTotals(clients,
      Object.fromEntries(clients.map(c => [c.id, (billableByClient[c.id] ?? 0) + (remainingByClient[c.id] ?? 0)]))).eur;

    return {
      actualByClient, plannedByClient, remainingByClient, weekUsage, targets, gaps,
      capacity, totalDone, isOpen: todayIdx <= 6,
      billedDoneEur, projectionEur, billableDoneHours,
    };
  }, [entries, periodOffset, clients, projects, projectClientMap, plannedByClientEffective, recurring, overridesByWeek, currentWeekKey, targetRows]);

  // Build trend data (weekly)
  const trendData = useMemo(() => {
    return Array.from({ length: TREND_WEEKS }, (_, i) => {
      const weekIdx  = i - (TREND_WEEKS - 1) + periodOffset;
      const monday   = addDays(getMondayOfWeek(getToday()), weekIdx * 7);
      const sunday   = addDays(monday, 6);
      const startStr = fmt(monday);
      const endStr   = fmt(sunday);
      const isCurrent = startStr === currentWeekKey;

      const wEntries = entries.filter(e => e.date >= startStr && e.date <= endStr);
      const planned = plannedByClientForWeek(startStr);
      const done = {};
      clients.forEach(c => { done[c.id] = 0; });
      wEntries.forEach(e => {
        const cid = projectClientMap[e.projectId];
        if (cid) done[cid] = (done[cid] ?? 0) + e.hours;
      });

      const d = monday.getDate();
      const m = MONTHS_IT[monday.getMonth()].slice(0, 3);
      return {
        label: `${d} ${m}`,
        planned: Object.values(planned).reduce((s, v) => s + v, 0),
        done:    Object.values(done).reduce((s, v) => s + v, 0),
        current: isCurrent,
      };
    });
  }, [entries, periodOffset, clients, recurring, overridesByWeek, projectClientMap, currentWeekKey]);

  // Small-multiples per area (lente Trend, grid 3 colonne, SMALL_MULT_WEEKS settimane).
  // planned per settimana usa lo storicizzato (week_overrides) quando disponibile.
  // `isCurrent` è la settimana selezionata; `isClosed` una settimana già finita, prima
  // della settimana di oggi: solo quelle contano per il glifo del mini-grafico.
  const perAreaWeekly = useMemo(() => {
    const thisMonday = fmt(getMondayOfWeek(getToday()));
    return clients.map(c => {
      const weeks = Array.from({ length: SMALL_MULT_WEEKS }, (_, i) => {
        const weekIdx  = i - (SMALL_MULT_WEEKS - 1) + periodOffset;
        const monday   = addDays(getMondayOfWeek(getToday()), weekIdx * 7);
        const sunday   = addDays(monday, 6);
        const startStr = fmt(monday);
        const endStr   = fmt(sunday);
        const done = entries
          .filter(e => e.date >= startStr && e.date <= endStr && projectClientMap[e.projectId] === c.id)
          .reduce((s, e) => s + e.hours, 0);
        const weekPlanned = plannedByClientForWeek(startStr)[c.id] ?? 0;
        return { week: startStr, done, planned: weekPlanned, isCurrent: startStr === currentWeekKey, isClosed: startStr < thisMonday };
      });
      // ore a settimana della ricorrenza di oggi, senza override: è ciò che si modifica in Ricorrenza
      const template = recurring.filter(r => r.clientId === c.id && r.day < PLANNING_DAYS).reduce((sum, r) => sum + r.hours, 0);
      return { client: c, template, weeks };
    });
  }, [clients, recurring, entries, overridesByWeek, periodOffset, projectClientMap, currentWeekKey]);

  // Obiettivo del lunedì, finale e fatto di ogni area nelle settimane chiuse (vedi
  // templateCalibration). Senza obiettivo salvato il riferimento è il piano congelato.
  const calibration = useMemo(() => {
    if (!calibRows) return null;
    const known = new Set(clients.map(c => c.id));
    const template = templateHoursByArea(recurring);
    const weeks = calibWeeks.map(wk => {
      const plannedByDay = Array.from({ length: PLANNING_DAYS }, (_, d) => {
        const day = {};
        for (const slot of SLOTS) {
          getEffectiveBlocks(recurring, overridesByWeek, wk, d, slot).forEach(b => {
            if (known.has(b.clientId)) day[b.clientId] = (day[b.clientId] ?? 0) + b.hours;
          });
        }
        return day;
      });
      const targets = weekTargets({
        areaIds: [...known], rows: calibRows[wk] ?? [],
        templateByArea: referenceHoursByArea({ recurring, plannedByDay, todayIdx: PLANNING_DAYS }),
      });
      const end = fmt(addDays(new Date(`${wk}T00:00:00`), 6));
      const done = {};
      entries.forEach(e => {
        const cid = projectClientMap[e.projectId];
        if (e.date >= wk && e.date <= end && known.has(cid)) done[cid] = (done[cid] ?? 0) + e.hours;
      });
      return { wk, targets, done };
    });
    return templateCalibration(clients.map(c => ({
      client: c, template: template[c.id] ?? 0,
      weeks: weeks.map(({ wk, targets, done }) => ({
        week: wk, done: done[c.id] ?? 0, monday: targets[c.id].monday, target: targets[c.id].target, set: targets[c.id].set,
      })),
    })));
  }, [calibRows, calibWeeks, clients, recurring, overridesByWeek, entries, projectClientMap]);

  const totalUsage = useMemo(() => usageMaps(projectTotals, projects, clients), [projectTotals, projects, clients]);

  // Ritmo MISURATO: media delle ore lavorate sulle ultime RUNWAY_WINDOW settimane
  // CHIUSE (la corrente è in corso e leggerebbe sempre basso). Una settimana vuota conta
  // come zero solo se il soggetto era già attivo prima della finestra: per un progetto
  // appena nato le settimane precedenti alla prima entry sono "non ancora nato", non
  // "fermo", e includerle dimezzerebbe il ritmo.
  function measuredRhythm(matches, hoursOf = e => e.hours) {
    const weeks = Array.from({ length: RUNWAY_WINDOW }, (_, i) => {
      const monday   = addDays(getMondayOfWeek(getToday()), (i - RUNWAY_WINDOW + periodOffset) * 7);
      const startStr = fmt(monday);
      const endStr   = fmt(addDays(monday, 6));
      const done = entries
        .filter(e => e.date >= startStr && e.date <= endStr && matches(e))
        .reduce((s, e) => s + hoursOf(e), 0);
      return { startStr, done };
    });
    const hadHistoryBefore = entries.some(e => e.date < weeks[0].startStr && matches(e));
    const firstActive = weeks.findIndex(w => w.done > 0);
    const counted = hadHistoryBefore ? weeks : (firstActive === -1 ? [] : weeks.slice(firstActive));
    const hours = counted.reduce((s, w) => s + w.done, 0);
    return { rhythm: counted.length ? hours / counted.length : 0, weeksCounted: counted.length };
  }

  // Righe della lente "In prospettiva": SOLO tetti cumulativi (limite globale d'area,
  // budget totale di progetto). I tetti settimanali non compaiono — si azzerano ogni
  // settimana, quindi non li si raggiunge mai: il loro numero utile è il margine della
  // settimana corrente, che si legge in Settimana.
  // Nelle aree a ore il tetto si legge sul conteggio messo peggio (lavorate o fatturabili):
  // consumato e ritmo sono nello stesso conteggio, e la riga dice quale (`count`).
  const capRows = useMemo(() => {
    const rows = [];
    const rhythmIn = (u, matches) => measuredRhythm(matches, u.kind === 'fatt.' ? effBillable : undefined);
    clients.forEach(c => {
      if (c.limitType !== 'global' || !(c.limitHours > 0)) return;
      const ids = new Set(projects.filter(p => p.clientId === c.id).map(p => p.id));
      const usage = usageOf(totalUsage.area, c.id);
      const { rhythm, weeksCounted } = rhythmIn(usage, e => ids.has(e.projectId));
      rows.push({
        key: `area-${c.id}`, kind: 'Area', name: c.name, color: c.color, count: usage.kind,
        template: clientWeeklyCapacity(c.id, recurring),
        rate: hourlyRate(c), weeksCounted,
        ...capRunway({ cap: c.limitHours, consumed: usage.worst, rhythm }),
      });
    });
    projects.forEach(p => {
      if (!(p.budgetHours > 0) || p.archived) return;   // budget di un progetto chiuso = storia
      const area = clients.find(c => c.id === p.clientId);
      const usage = usageOf(totalUsage.project, p.id);
      const { rhythm, weeksCounted } = rhythmIn(usage, e => e.projectId === p.id);
      rows.push({
        key: `proj-${p.id}`, kind: 'Progetto', name: p.name, subtitle: area?.name, count: usage.kind,
        color: area?.color ?? 'var(--tb-text-muted)',
        template: null,   // `recurring` mappa le aree, non i progetti: nessun ritmo template
        rate: hourlyRate(area), weeksCounted,
        // Se l'area ha già un tetto cumulativo, questo budget è ANNIDATO dentro quello:
        // la riga si mostra comunque, ma nei totali va contata una volta sola o le ore
        // (e il valore) risulterebbero raddoppiate.
        insideCappedArea: !!(area && area.limitType === 'global' && area.limitHours > 0),
        ...capRunway({ cap: p.budgetHours, consumed: usage.worst, rhythm }),
      });
    });
    // Il più vicino al tetto in cima: è la riga su cui si decide.
    return rows.sort((a, b) => (RUNWAY_ORDER.indexOf(a.band) - RUNWAY_ORDER.indexOf(b.band)) || (b.ratio - a.ratio));
  }, [clients, projects, recurring, totalUsage, entries, periodOffset]);

  const label   = periodLabel(periodOffset);
  const isToday = periodOffset === 0;

  // Un progetto archiviato è storia: il suo budget non è più una decisione da prendere.
  // Stessa regola della lente "In prospettiva" (vedi capRows).
  const activeProjects = projects.filter(p => !p.archived);

  // Tetti che si azzerano ogni settimana: aree con limite settimanale e progetti con ore
  // settimanali, le aree prima dei loro progetti. Il ⚠ scatta sul Previsto: per un'area
  // sono le ore fatte più il piano che resta; un progetto non ha piano (`recurring` mappa
  // le aree), quindi il suo Previsto è il fatto. I budget totali stanno in In prospettiva.
  const weeklyLimits = [
    ...clients
      .filter(c => c.limitType === 'weekly' && c.limitHours > 0)
      .map(c => {
        const usage = usageOf(stats.weekUsage.area, c.id);
        return { key: `area-${c.id}`, title: c.name, color: c.color, limit: c.limitHours, usage,
          forecast: forecastUsage(usage, stats.remainingByClient[c.id] ?? 0, isHourly(c)) };
      }),
    ...activeProjects
      .filter(p => p.weeklyHours > 0)
      .map(p => {
        const c = clients.find(x => x.id === p.clientId);
        return c && { key: `proj-${p.id}`, title: p.name, subtitle: c.name, color: c.color, limit: p.weeklyHours, usage: usageOf(stats.weekUsage.project, p.id) };
      })
      .filter(Boolean),
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20, paddingBottom: 24 }}>

      {/* Period header + lens tabs */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <NavBtn onClick={() => setPeriodOffset(o => o - 1)}>‹</NavBtn>
          <div style={{
            fontSize: 15, fontWeight: 800, color: 'var(--tb-text-primary)',
            minWidth: 200, textAlign: 'center',
          }}>
            {label}
          </div>
          <NavBtn onClick={() => setPeriodOffset(o => o + 1)}>›</NavBtn>
          {!isToday && (
            <NavBtn small onClick={() => setPeriodOffset(0)}>Oggi</NavBtn>
          )}
        </div>
        <div className="tb-seg">
          {[
            { key: 'settimana', label: 'Settimana', help: 'Quante ore mancano all\'obiettivo di ogni area, e se sto nei limiti.\n\nScarto = obiettivo − fatto − blocchi rimasti.\nBlocchi rimasti = per oggi il piano meno le ore già fatte (mai sotto zero), per i giorni successivi il loro piano, weekend compreso.\n\nCarico: ore fatte sull\'obiettivo totale, con blocchi rimasti e scarto.\nFatturabile a consumo: ricavo delle ore fatturabili, e quello previsto completando il piano.\nPer area: obiettivo, fatto, blocchi rimasti e scarto.\nLimiti della settimana: i tetti settimanali di aree e progetti, con ⚠ quando fatto + blocchi rimasti li supera.\n\nI budget totali stanno in In prospettiva.\n\nVedi Guida → Scarto.' },
            { key: 'trend', label: 'Trend', help: 'Le ultime 8 settimane, per scoprire la deriva.\n\nAggregato: piano e fatto settimana per settimana.\nPer area: il mini-trend di ogni area.\nTaratura del template: per area, se l\'obiettivo del lunedì o il fatto si scostano di continuo dal template.\n\nVedi Guida → Andamento.' },
            { key: 'prospettiva', label: 'In prospettiva', help: `I budget cumulativi bastano? Quanto manca a esaurire i tetti cumulativi, proiettato sul ritmo misurato (media delle ore lavorate nelle ultime ${RUNWAY_WINDOW} settimane chiuse).\n\nBudget totale dei progetti.\nLimite globale delle aree.\n\nI tetti settimanali non stanno qui: si azzerano ogni settimana, il loro margine si legge in Settimana.\n\nVedi Guida → Limiti.` },
          ].map((o, idx) => (
            <span
              key={o.key}
              data-on={trendLens === o.key ? 'true' : 'false'}
              onClick={() => setTrendLens(o.key)}
              style={{ display: 'inline-flex', alignItems: 'center', gap: 5, ...(idx > 0 ? { borderLeft: '1px solid var(--tb-border-mid)' } : {}) }}
            >
              {/* Il pulsante è la sola etichetta: l'aiuto accanto è un pulsante a sé. */}
              <button type="button" className="tb-seg-label" aria-pressed={trendLens === o.key}>{o.label}</button>
              <HelpDot text={o.help} color="currentColor" />
            </span>
          ))}
        </div>
      </div>

      {/* ── Lente "Settimana" ── dove arrivo a fine settimana, e sto nei limiti? ── */}
      {trendLens === 'settimana' && (
        <>
          <RetroSummary stats={stats} />
          <AreaTargets clients={withAreaStatus(clients, areaStatuses)} stats={stats} onSave={saveTarget} />
          <LimitSection title="Limiti della settimana" subtitle="nella settimana selezionata · ⚠ sul previsto"
            help={'Il tetto di ore che si azzera ogni settimana, contro le ore lavorate nella settimana selezionata.\n\nVale per le aree con limite settimanale e per i progetti con ore settimanali.\n\n⚠ quando il Previsto supera il tetto: per un\'area sono le ore fatte più il piano che resta, per un progetto le ore fatte (il piano è per area). Il margine sul previsto è nell\'aiuto del ⚠.\n\nVedi Guida → Limiti.'}
            cards={weeklyLimits} />
        </>
      )}

      {/* ── Lente "Trend" ── 8 settimane: aggregato + per area + taratura del template ── */}
      {trendLens === 'trend' && (
        <>
          <Card padding={0}>
            <div style={{ padding: '14px 18px 8px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: 14 }}>
                <CardLabel inline help={'Ogni coppia di barre è una settimana (ultime 8).\n\nBarre: piano e fatto su tutte le aree.\nLinea tratteggiata: piano della settimana selezionata.'}>Aggregato settimanale</CardLabel>
                <Legend />
              </div>
            </div>
            <div style={{ padding: '4px 18px 18px' }}>
              <TrendChart data={trendData} capacity={stats.capacity} mode="week" />
            </div>
          </Card>

          {/* Per-area: small-multiples, posizione vs linea-piano = segnale */}
          <div>
            <SectionHeader title="Per area" subtitle={`${SMALL_MULT_WEEKS} settimane · segno = piano di ogni settimana`}
              help={`Mini-trend per area sulle ultime ${SMALL_MULT_WEEKS} settimane.\n\nBarre: ore fatte; la più piena è la settimana selezionata.\nSegno tratteggiato su ogni barra: il piano di quella settimana, con override.\nBarre tratteggiate: settimane oltre piano.\nLinea continua: il limite settimanale, nelle aree che ce l'hanno, con quante settimane chiuse ci sono finite oltre.\n\nIl glifo in alto è il verdetto sulle sole settimane chiuse, sommate: la settimana in corso non conta.`} />
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10 }}>
              {perAreaWeekly.map(({ client, weeks }) => (
                <AreaSparkCard key={client.id} client={client} weeks={weeks}
                  limit={client.limitType === 'weekly' && client.limitHours > 0 ? client.limitHours : null} />
              ))}
            </div>
          </div>

          {/* Taratura del template: scarti PERSISTENTI per area (non la settimana singola) */}
          <TemplateCalibration items={calibration} />
        </>
      )}

      {/* ── Lente "In prospettiva" ── runway sui tetti cumulativi ── */}
      {trendLens === 'prospettiva' && <ProspettivaLens rows={capRows} />}
    </div>
  );
}

// ── Sub-components ─────────────────────────────────────────────────────────────

// Lente "Settimana" → carico della settimana sull'obiettivo e fatturabile a consumo. Il
// numero grande è il fatto, la barra lo misura sull'obiettivo totale (la somma degli
// obiettivi per area); sotto, blocchi rimasti e scarto totali. Il dettaglio per area, dove
// si decide cosa spostare, è nella tabella qui sotto.
function RetroSummary({ stats }) {
  const { target, remaining, gap } = stats.gaps;
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
      <Card>
        <CardLabel help={'Ore fatte sull\'obiettivo della settimana, la somma degli obiettivi per area.\n\nBlocchi rimasti = per oggi il piano meno le ore già fatte (mai sotto zero), per i giorni successivi il loro piano, weekend compreso\nScarto = obiettivo − fatto − blocchi rimasti: le ore che mancano, o quelle oltre l\'obiettivo\n\nIl totale somma le aree: uno scarto positivo in un\'area e uno negativo in un\'altra si compensano. Lo scarto di ogni area è nella tabella Per area.\n\nVedi Guida → Scarto.'}>Carico della settimana</CardLabel>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 6, marginTop: 2 }}>
          <span style={{ fontSize: 34, fontWeight: 800, color: 'var(--tb-text-primary)', letterSpacing: '-0.02em', lineHeight: 1 }}>
            {fmtH(stats.totalDone)}
          </span>
          <span style={{ fontSize: 14, fontWeight: 600, color: 'var(--tb-text-muted)' }}>fatte su {fmtH(target)} di obiettivo</span>
        </div>
        <CapacityBar done={stats.totalDone} capacity={target} />
        <div style={{ marginTop: 12, paddingTop: 10, borderTop: '1px solid var(--tb-border-soft)', display: 'flex', justifyContent: 'space-between', gap: 8, fontSize: 11, fontWeight: 700, color: 'var(--tb-text-muted)' }}>
          <span>Blocchi rimasti <span style={{ fontSize: 15, fontWeight: 800, color: 'var(--tb-text-primary)' }}>{fmtH(remaining)}</span></span>
          <span>Scarto <span style={{ fontSize: 15, fontWeight: 800, color: 'var(--tb-text-primary)' }}>{gapLabel(gap, target)}</span></span>
        </div>
      </Card>

      <Card>
        <CardLabel help={'Ricavo delle ore fatturabili già fatte = ore fatturabili × tariffa dell\'area.\n\nProiezione fine settimana = ricavo delle ore fatturabili fatte + quello del piano che resta nelle aree a ore. Le aree non fatturabili (fisse) sono escluse.'}>Fatturabile a consumo</CardLabel>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 6, marginTop: 2 }}>
          <span style={{ fontSize: 34, fontWeight: 800, color: 'var(--tb-text-primary)', letterSpacing: '-0.02em', lineHeight: 1 }}>
            {fmtEur(stats.billedDoneEur)}
          </span>
          <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--tb-text-muted)' }}>fatto</span>
        </div>
        <div style={{
          marginTop: 10, padding: '8px 10px', borderRadius: 6,
          background: 'var(--tb-panel-bg-subtle)',
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <ProjectionIcon />
            <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--tb-text-secondary)', letterSpacing: '0.03em' }}>
              Proiezione fine settimana
            </span>
          </div>
          <span style={{ fontSize: 14, fontWeight: 800, color: 'var(--tb-text-primary)' }}>
            {fmtEur(stats.projectionEur)}
          </span>
        </div>
        <div style={{ fontSize: 11, color: 'var(--tb-text-muted)', fontWeight: 600, marginTop: 8 }}>
          {fmtH(stats.billableDoneHours)} fatturabili svolte · aree fisse escluse
        </div>
      </Card>
    </div>
  );
}

// Scarto a parole: il segno da solo non dice se mancano ore o se sono troppe. Entro la
// tolleranza è "in pari", la stessa regola per cui status non elenca l'area.
function gapLabel(gap, target) {
  if (gapWithinTolerance(gap, target)) return 'in pari';
  return gap > 0 ? `mancano ${fmtH(gap)}` : `${fmtH(-gap)} oltre`;
}

function warningText(w) {
  return w.kind === 'over-weekly-limit'
    ? `Obiettivo sopra il limite settimanale (${fmtH(w.limit)})`
    : 'Area chiusa questa settimana, con un obiettivo sopra lo zero';
}

// Campo dell'obiettivo: mostra il valore in fmtH, accetta quello che legge parseHHMM (un
// numero nudo è in ore) e salva
// a Invio o all'uscita, solo se il numero cambia. Esc annulla.
function TargetInput({ value, fromTemplate, label, onSave }) {
  const [draft, setDraft] = useState(fmtH(value));
  const cancelled = useRef(false);
  useEffect(() => { setDraft(fmtH(value)); }, [value]);
  function commit() {
    if (cancelled.current) { cancelled.current = false; setDraft(fmtH(value)); return; }
    // Un obiettivo settimanale supera spesso le 9 ore: un numero nudo qui sono sempre ore,
    // mai minuti come nelle celle del giorno.
    const hours = parseHHMM(draft, Infinity);
    if (!Number.isFinite(hours) || hours < 0) { setDraft(fmtH(value)); return; }
    if (Math.abs(hours - value) < 0.001) { setDraft(fmtH(value)); return; }
    onSave(hours).then(ok => { if (!ok) setDraft(fmtH(value)); });
  }
  return (
    <input
      aria-label={label}
      value={draft}
      title={fromTemplate ? 'Dal template: le ore della ricorrenza' : undefined}
      onChange={e => setDraft(e.target.value)}
      onFocus={e => e.target.select()}
      onBlur={commit}
      onKeyDown={e => {
        if (e.key === 'Enter') e.currentTarget.blur();
        if (e.key === 'Escape') { cancelled.current = true; e.currentTarget.blur(); }
      }}
      style={{
        width: '100%', boxSizing: 'border-box', textAlign: 'right', fontSize: 12, fontWeight: 700,
        fontFamily: 'inherit', padding: '2px 6px', borderRadius: 4,
        border: '1px solid var(--tb-border-mid)', background: 'var(--tb-panel-bg)',
        color: fromTemplate ? 'var(--tb-text-muted)' : 'var(--tb-text-primary)',
      }}
    />
  );
}

// Lente "Settimana" → per area: obiettivo (modificabile, precompilato con il template),
// fatto, blocchi rimasti e scarto. Solo i numeri: cosa spostare lo decido io. Il ⚠ accanto
// all'obiettivo segnala un obiettivo sopra il limite settimanale o un'area chiusa con un
// obiettivo; non blocca. Le aree chiuse a zero restano fuori.
function AreaTargets({ clients, stats, onSave }) {
  const rows = clients
    .map(c => ({ c, t: stats.targets[c.id], g: stats.gaps.byArea[c.id] }))
    .filter(({ c, t, g }) => c.areaStatus !== 'closed' || t.target > 0 || g.done > 0 || g.remaining > 0);
  if (!rows.length) return null;
  const COLS = 'minmax(0,1fr) 18px 84px 64px 72px 120px';
  const numCell = { fontSize: 12, fontWeight: 700, color: 'var(--tb-text-primary)', textAlign: 'right' };
  const headCell = { fontSize: 11, fontWeight: 800, color: 'var(--tb-text-muted)', letterSpacing: '0.06em', textTransform: 'uppercase', textAlign: 'right' };
  const topCell = { borderTop: '1px solid var(--tb-border-soft)', paddingTop: 6 };
  return (
    <div>
      <SectionHeader title="Per area · obiettivo"
        help={'Per ogni area, nella settimana selezionata.\n\nObiettivo = le ore che voglio fare sull\'area. Parte dalle ore del template (la ricorrenza, in grigio) e si cambia scrivendo un numero: l\'app tiene il primo valore della settimana e l\'ultimo, e lo scarto si misura sull\'ultimo.\nFatto = ore registrate fino a oggi\nBlocchi rimasti = per oggi il piano meno le ore già fatte (mai sotto zero), per i giorni successivi il loro piano, weekend compreso\nScarto = obiettivo − fatto − blocchi rimasti\n\nSpostare un blocco non cambia lo scarto; toglierne uno lo apre, aggiungerne uno lo chiude. ⚠ quando l\'obiettivo supera il limite settimanale dell\'area, o l\'area è chiusa e ha un obiettivo: è un avviso, non un blocco.\n\nVedi Guida → Obiettivo.\nVedi Guida → Scarto.'} />
      <div style={{ maxWidth: 640 }}>
        <div style={{ display: 'grid', gridTemplateColumns: COLS, gap: '2px 12px', alignItems: 'center' }}>
          <span />
          <span />
          <span style={headCell}>Obiettivo</span>
          <span style={headCell}>Fatto</span>
          <span style={headCell} title="Blocchi rimasti">Rimasti</span>
          <span style={headCell}>Scarto</span>
          {rows.map(({ c, t, g }) => {
            const warnings = targetWarnings({ client: c, target: t.target, status: c.areaStatus });
            return (
              <React.Fragment key={c.id}>
                <span style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0, ...topCell }}>
                  <span style={{ width: 8, height: 8, borderRadius: '50%', background: c.color, flexShrink: 0 }} />
                  <span style={{ fontSize: 12, fontWeight: 800, color: 'var(--tb-text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{c.name}</span>
                </span>
                <span style={{ ...topCell, fontSize: 12, textAlign: 'center' }}>
                  {warnings.length > 0 && <span role="img" aria-label={warnings.map(warningText).join('. ')} title={warnings.map(warningText).join('\n')}>⚠</span>}
                </span>
                <span style={topCell}>
                  <TargetInput value={t.target} fromTemplate={!t.set} label={`Obiettivo ${c.name}`} onSave={h => onSave(c.id, h)} />
                </span>
                <span style={{ ...numCell, ...topCell }}>{fmtH(g.done)}</span>
                <span style={{ ...numCell, ...topCell, color: 'var(--tb-text-secondary)' }}>{fmtH(g.remaining)}</span>
                <span style={{ ...numCell, ...topCell, whiteSpace: 'nowrap' }}>{gapLabel(g.gap, t.target)}</span>
              </React.Fragment>
            );
          })}
        </div>
      </div>
    </div>
  );
}

// Lente "Trend" → taratura del template: la domanda è "la ricorrenza di quest'area è
// tarata male?". Due segnali separati (logica pura in ../progress-insights): l'obiettivo del
// lunedì contro il template, e il fatto contro l'obiettivo finale. Si indica il totale per
// area; come distribuirlo nei giorni e nelle fasce si decide in Ricorrenza.
function TemplateCalibration({ items }) {
  if (!items?.length) return null;
  const when = sig => `${sig.off} settimane su ${sig.of}`;
  const row = (title, text, action) => (
    <div style={{ marginTop: 10 }}>
      <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: '0.06em', textTransform: 'uppercase', color: 'var(--tb-text-secondary)' }}>{title}</div>
      <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--tb-text-primary)', marginTop: 2 }}>{text}</div>
      <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--tb-text-muted)', marginTop: 2 }}>{action}</div>
    </div>
  );
  return (
    <div>
      <SectionHeader title="Taratura del template" subtitle={`ultime ${PERSIST_WINDOW} settimane chiuse`}
        help={`Per area, due segnali. Compaiono se in almeno ${Math.round(MOST_RATIO * 100)}% delle settimane utili (e non meno di ${MIN_HISTORY}) il numero esce dalla tolleranza (${TOLERANCE_LABEL}) sempre nello stesso verso.\n\nTemplate: l'obiettivo fissato il lunedì è diverso dalle ore di template. Il template è sbagliato. Contano le sole settimane con un obiettivo salvato; il valore proposto è la media degli obiettivi del lunedì, al quarto d'ora.\n\nEsecuzione: il fatto è diverso dall'obiettivo finale. Il template non c'entra, a derivare è come si lavora. Una settimana senza obiettivo salvato si confronta col piano di quella settimana, non col template di oggi.\n\nIl totale è per area: la distribuzione nei giorni si decide in Ricorrenza.\n\nVedi Guida → Taratura del template.`} />
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 10 }}>
        {items.map(it => (
          <div key={it.area} style={{
            background: 'var(--tb-panel-bg)', border: '1px solid var(--tb-panel-border)',
            borderLeft: `3px solid ${it.color}`, borderRadius: 8, padding: '12px 14px',
          }}>
            <div style={{ fontSize: 12, fontWeight: 800, color: 'var(--tb-text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{it.area}</div>
            {it.templateSignal && row('Template',
              `Obiettivo del lunedì ${it.templateSignal.dir > 0 ? 'sopra' : 'sotto'} il template: in media ${fmtH(it.templateSignal.avgValue)} contro ${fmtH(it.template)} · ${when(it.templateSignal)}`,
              templateActionLabel(it.templateSignal, it.template))}
            {it.driftSignal && row('Esecuzione',
              `Fatto ${it.driftSignal.dir > 0 ? 'sopra' : 'sotto'} l'obiettivo: in media ${fmtH(it.driftSignal.avgValue)} su ${fmtH(it.driftSignal.avgRef)} · ${when(it.driftSignal)}`,
              'Non è il template: nessuna modifica alla ricorrenza')}
          </div>
        ))}
      </div>
    </div>
  );
}

// Lente "In prospettiva": quanto manca a esaurire i tetti CUMULATIVI. Non proietta più
// il ritmo template su un orizzonte: quel calcolo era invariante (ritmo x N contro
// limite x N dà sempre lo stesso rapporto, qualunque N) e il template sovrastima il
// ritmo reale. Qui il ritmo è misurato sulle settimane chiuse, e l'esito è una FASCIA
// (entro 2/4/8 settimane), non un numero: il ritmo misurato non è preciso al punto di
// distinguere 3 settimane da 4. Logica pura in ../progress-insights.
function ProspettivaLens({ rows }) {
  // I totali sommano solo i tetti NON annidati: il budget di un progetto la cui area ha
  // già un limite globale è compreso in quel limite, e contarli entrambi raddoppierebbe
  // ore e valore. Le righe restano tutte, il doppio conteggio riguarda solo la somma.
  const topLevel = rows.filter(r => !r.insideCappedArea);
  const totalRemaining = topLevel.reduce((s, r) => s + Math.max(0, r.remaining), 0);
  const totalRemainingEur = topLevel.reduce((s, r) => s + Math.max(0, r.remaining) * r.rate, 0);
  const nested = rows.length - topLevel.length;

  if (rows.length === 0) {
    return (
      <Card>
        <CardLabel>Nessun tetto cumulativo</CardLabel>
        <div style={{ marginTop: 8, fontSize: 12, color: 'var(--tb-text-muted)', lineHeight: 1.5 }}>
          Questa lente legge i budget totali dei progetti e i limiti globali delle aree.
          Non ce n'è nessuno impostato: aggiungi un budget a un progetto (schermata Progetti)
          o un limite globale a un'area (schermata Aree) e comparirà qui.
        </div>
      </Card>
    );
  }

  return (
    <>
      <SectionHeader inline title="Tetti cumulativi" subtitle={`ritmo misurato · ultime ${RUNWAY_WINDOW} settimane chiuse`}
        help={`Per ogni tetto cumulativo: consumato dall'inizio, ore residue e fra quante settimane lo esaurisci al ritmo misurato sulle ultime ${RUNWAY_WINDOW} settimane chiuse (la corrente è in corso e leggerebbe sempre basso).\n\nL'esito è una fascia — entro 1, 2, 4, 8 settimane, oltre — non un numero esatto: il ritmo misurato ha un'incertezza più larga della distanza fra 3 e 4 settimane.\n\nI tetti settimanali non compaiono qui: si azzerano ogni settimana, quindi non li si raggiunge mai. Il loro margine si legge in Settimana.\n\nVedi Guida → Limiti.`} />

      <div style={{ display: 'grid', gridTemplateColumns: totalRemainingEur > 0 ? '1fr 1fr' : '1fr', gap: 14 }}>
        <Card>
          <CardLabel help={'Somma delle ore che restano prima di esaurire i tetti cumulativi (tetto − consumato). I tetti già sfondati contano zero, non un residuo negativo.\n\nLa somma conta solo i tetti non annidati: il budget di un progetto la cui area ha già un limite globale è compreso in quel limite, quindi contribuisce una volta sola. Le righe sotto li mostrano comunque tutti.'}>Ore residue sui tetti</CardLabel>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 6, marginTop: 2 }}>
            <span style={{ fontSize: 34, fontWeight: 800, color: 'var(--tb-text-primary)', letterSpacing: '-0.02em', lineHeight: 1 }}>{fmtH(totalRemaining)}</span>
            <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--tb-text-muted)' }}>
              · {topLevel.length} {topLevel.length === 1 ? 'tetto' : 'tetti'}{nested > 0 ? ` · ${nested} annidati` : ''}
            </span>
          </div>
          <div style={{ marginTop: 10, fontSize: 11, color: 'var(--tb-text-muted)', fontWeight: 600 }}>
            {runwaySummary(rows)}
          </div>
        </Card>
        {totalRemainingEur > 0 && (
          <Card>
            <CardLabel help={'Ore residue × tariffa oraria dell\'area: quanto puoi ancora fatturare dentro i tetti. Solo aree fatturabili a ore.\n\nCome le ore, conta solo i tetti non annidati, per non fatturare due volte lo stesso residuo.'}>Valore residuo fatturabile</CardLabel>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 6, marginTop: 2 }}>
              <span style={{ fontSize: 34, fontWeight: 800, color: 'var(--tb-text-primary)', letterSpacing: '-0.02em', lineHeight: 1 }}>{fmtEur(totalRemainingEur)}</span>
              <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--tb-text-muted)' }}>· entro i tetti</span>
            </div>
          </Card>
        )}
      </div>

      <SectionHeader title="Per tetto · consumo e residuo" subtitle="il più vicino al tetto in cima"
        help={`Una riga per tetto cumulativo, aree e progetti insieme, ordinate per urgenza: prima le fasce più vicine all'esaurimento, e a pari fascia il tetto con la percentuale di consumo più alta.\n\nOgni riga mostra:\nore consumate dall'inizio sul tetto\nore residue\nritmo misurato, al netto della settimana in corso\ntemplate: le ore di template a settimana, sulle aree dove esiste, per vedere se stai lavorando come avevi pianificato\n\nLa barra è normalizzata sul tetto: il bordo destro è il tetto, oltre si tratteggia.\n\nQuando la finestra di misura è incompleta la riga lo dichiara ("ritmo su N settimane"): succede se il tetto è nato di recente o se il lavoro è iniziato dentro le ultime ${RUNWAY_WINDOW} settimane.\n\nI verdetti:\nentro 1/2/4/8 settimane, oltre 8 = fascia di esaurimento\nTetto esaurito = già oltre il tetto\nFermo = nessuna ora nella finestra, quindi nessun esaurimento prevedibile (non un esaurimento lontano)\n\nUn budget di progetto la cui area ha già un limite globale compare qui ma non nei totali in testa, dove sarebbe contato due volte.\n\nVedi Guida → Limiti.`} />
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {rows.map(r => (
          <Card key={r.key}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <span style={{ width: 9, height: 9, borderRadius: '50%', background: r.color, flexShrink: 0 }} />
              <span style={{ fontSize: 13, fontWeight: 800, color: 'var(--tb-text-primary)' }}>{r.name}</span>
              <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--tb-text-muted)', letterSpacing: '0.04em', textTransform: 'uppercase' }}>
                {r.kind}{r.subtitle ? ` · ${r.subtitle}` : ''}
              </span>
              <span style={{ flex: 1 }} />
              <Glyph glyph={r.glyph} size={15} className="tb-glyph" title={r.label} />
            </div>

            <div style={{ display: 'flex', alignItems: 'baseline', gap: 6, marginTop: 8, fontSize: 12, color: 'var(--tb-text-muted)', flexWrap: 'wrap' }}>
              <span>consumato <strong style={{ color: 'var(--tb-text-primary)' }}>{fmtH(r.consumed)}</strong>{r.count ? ` ${r.count}` : ''} su {fmtH(r.cap)}</span>
              <span>· {r.remaining > 0 ? 'restano' : 'oltre di'} <strong style={{ color: 'var(--tb-text-primary)' }}>{fmtH(Math.abs(r.remaining))}</strong></span>
              <span>· ritmo <strong style={{ color: 'var(--tb-text-primary)' }}>{fmtH(r.rhythm)}</strong>/sett</span>
              {r.template > 0 && <span>· template {fmtH(r.template)}/sett</span>}
            </div>

            {/* Barra sul consumo: il bordo destro è il tetto, oltre si tratteggia. */}
            <OverCapacityBar value={r.consumed} cap={r.cap} color={r.color} style={{ marginTop: 8 }} />

            <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 8, fontSize: 11, fontWeight: 600, color: 'var(--tb-text-muted)' }}>
              <span>{r.label}</span>
              <span>
                {r.weeksCounted < RUNWAY_WINDOW && (
                  <span style={{ marginRight: 8 }}>ritmo su {r.weeksCounted} {r.weeksCounted === 1 ? 'settimana' : 'settimane'}</span>
                )}
                {r.rate > 0 && r.remaining > 0 && (
                  <>residuo <strong style={{ color: 'var(--tb-text-primary)' }}>{fmtEur(r.remaining * r.rate)}</strong></>
                )}
              </span>
            </div>
          </Card>
        ))}
      </div>
    </>
  );
}

// Small-multiples: mini-trend per area (SMALL_MULT_WEEKS settimane). Ogni barra ha il suo
// segno di piano, il piano di QUELLA settimana (override o template), non quello della
// settimana selezionata; oltre-piano è tratteggiato (.tb-hatch). Il glifo è il verdetto sulle
// sole settimane chiuse, sommate: la settimana in corso direbbe sempre "sotto". Per le aree
// con limite settimanale una linea continua segna il tetto, e sotto si conta quante
// settimane chiuse ci sono finite oltre. Nessun colore di stato, solo l'identità (client.color).
function AreaSparkCard({ client, weeks, limit }) {
  const CHART_H = 44;
  const maxVal = Math.max(limit ?? 0, ...weeks.map(w => Math.max(w.done, w.planned)), 1) * 1.15;
  const y = h => CHART_H - (h / maxVal) * CHART_H;
  const closed = weeks.filter(w => w.isClosed);
  const verdict = statusFor(closed.reduce((s, w) => s + w.done, 0), closed.reduce((s, w) => s + w.planned, 0));
  const lastWeek = weeks[weeks.length - 1];
  // ponytail: oltre il limite sulle ore lavorate, come le barre; nelle aree a ore il tetto
  // vero segue anche le fatturabili, da aggiungere se qui servisse il conteggio esatto.
  const overLimit = limit ? closed.filter(w => w.done > limit).length : 0;

  return (
    <div style={{
      background: 'var(--tb-panel-bg)', border: '1px solid var(--tb-panel-border)',
      borderLeft: `3px solid ${client.color}`, borderRadius: 8, padding: '12px 14px',
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 8 }}>
        <span style={{ fontSize: 12, fontWeight: 800, color: 'var(--tb-text-primary)', flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {client.name}
        </span>
        <Glyph glyph={verdict.glyph} size={12} className="tb-glyph" title={`${verdict.label} · settimane chiuse`} />
      </div>

      <div style={{ position: 'relative', height: CHART_H }}>
        {limit > 0 && (
          <div title={`Limite settimanale ${fmtH(limit)}`} style={{ position: 'absolute', left: 0, right: 0, top: y(limit), borderTop: '1.5px solid var(--tb-text-muted)', zIndex: 1 }} />
        )}
        <div style={{ display: 'flex', alignItems: 'flex-end', gap: 3, height: '100%' }}>
          {weeks.map((w, i) => {
            const barH = Math.max(1, (w.done / maxVal) * CHART_H);
            const over = w.planned > 0 && w.done > w.planned;
            return (
              <div key={i} title={`${fmtH(w.done)} / ${fmtH(w.planned)}`} style={{ flex: 1, height: '100%', position: 'relative', display: 'flex', alignItems: 'flex-end' }}>
                <div style={{
                  width: '100%', height: barH, borderRadius: '2px 2px 0 0',
                  background: w.isCurrent ? client.color : areaMix(client.color, 55),
                }}>
                  {over && <div className="tb-hatch" style={{ height: '100%', borderRadius: '2px 2px 0 0' }} />}
                </div>
                {w.planned > 0 && (
                  <div data-plan-mark style={{ position: 'absolute', left: 0, right: 0, top: y(w.planned), borderTop: '1.5px dashed var(--tb-tick)' }} />
                )}
              </div>
            );
          })}
        </div>
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 6, fontSize: 11, fontWeight: 700, color: 'var(--tb-text-muted)' }}>
        <span>{fmtH(lastWeek.done)} <span style={{ color: 'var(--tb-text-faint)', fontWeight: 600 }}>/ {fmtH(lastWeek.planned)}</span></span>
        <span>{verdict.label}</span>
      </div>
      {limit > 0 && (
        <div style={{ marginTop: 2, fontSize: 11, fontWeight: 600, color: 'var(--tb-text-muted)' }}>
          {overLimit} su {closed.length} oltre il limite di {fmtH(limit)}
        </div>
      )}
    </div>
  );
}

function LimitSection({ title, subtitle, help, cards }) {
  if (!cards.length) return null;
  return (
    <div>
      <SectionHeader title={title} subtitle={subtitle} help={help} />
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {cards.map(({ key, ...card }) => <LimitCard key={key} {...card} />)}
      </div>
    </div>
  );
}

// Un tetto, una barra. Il numero in evidenza è il residuo (limite − ore), perché è quello su
// cui si decide; ore/limite resta sotto come contesto. Nelle aree a ore il tetto si misura su
// ore lavorate e ore fatturabili: quando divergono la card le mostra entrambe, etichettate, e
// barra e percentuale seguono il conteggio messo peggio. Il ⚠ segue il Previsto (`forecast`,
// per un'area le ore fatte più il piano che resta; senza, il fatto) e ne dà il margine.
// Il sottotitolo c'è solo per i progetti (nome dell'area); per un'area il titolo è già l'area.
function LimitCard({ title, subtitle, color, limit, usage, forecast = usage }) {
  const pct = usage.worst / limit;
  const margin = limit - forecast.worst;
  const warnTitle = `Previsto ${fmtUsage(forecast)} su ${fmtH(limit)} · Limite − Previsto ${margin >= 0 ? '+' : ''}${fmtH(margin)}${kindNote(forecast)}`;
  const showForecast = Math.abs(forecast.worst - usage.worst) > 0.001;
  // Un conteggio solo: quello messo peggio, etichettato quando i due divergono. Il dettaglio
  // di entrambi sta nel tooltip, perché sei numeri affiancati coprivano quello che conta.
  const left = limit - usage.worst;
  const bothTitle = usage.kind ? `Ore lavorate ${fmtH(usage.worked)} · ore fatturabili ${fmtH(usage.billable)}` : undefined;
  const sep = <span style={{ margin: '0 6px', color: 'var(--tb-text-faint)', fontWeight: 400 }}>·</span>;
  const small = { fontSize: 11, fontWeight: 700, color: 'var(--tb-text-muted)' };
  return (
    <div style={{
      background: 'var(--tb-panel-bg)', border: '1px solid var(--tb-panel-border)',
      borderRadius: 8, padding: '12px 18px', display: 'flex', alignItems: 'center', gap: 14,
    }}>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
          <div style={{ width: 7, height: 7, borderRadius: '50%', background: color, flexShrink: 0 }} />
          <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--tb-text-primary)' }}>{title}</span>
          {subtitle && <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--tb-text-muted)' }}>· {subtitle}</span>}
          <span style={{ fontSize: 11, color: 'var(--tb-text-faint)' }}>·</span>
          <span style={{ fontSize: 11, fontWeight: 800, color: 'var(--tb-text-muted)', letterSpacing: '0.06em' }}>{Math.round(pct * 100)}%</span>
          {margin < 0 && <span style={{ fontSize: 11, color: COL_OVER }} title={warnTitle}>⚠</span>}
        </div>
        {/* Traccia a larghezza fissa: con la percentuale la lunghezza dipendeva dal testo a destra. */}
        <div style={{ width: 360, maxWidth: '100%' }}>
          <Bar value={usage.worst} max={Math.max(limit, usage.worst)} color={color} />
        </div>
      </div>
      <div style={{ textAlign: 'right', minWidth: 80, flexShrink: 0 }} title={bothTitle}>
        <div style={{ fontSize: 14, fontWeight: 800, color: 'var(--tb-text-primary)', lineHeight: 1 }}>
          <span style={{ ...small, marginRight: 5 }}>{left >= 0 ? 'mancano' : 'oltre di'}</span>
          <strong style={{ fontWeight: 800 }}>{fmtH(Math.abs(left))}</strong>
          {usage.kind && <span style={{ ...small, marginLeft: 4 }}>{usage.kind}</span>}
        </div>
        <div style={{ ...small, letterSpacing: '0.04em', marginTop: 3 }}>
          {fmtUsage(usage)} / {fmtH(limit)}
          {showForecast && <span title={warnTitle}>{sep}previsto {fmtUsage(forecast)}</span>}
        </div>
      </div>
    </div>
  );
}

// ── Atoms ─────────────────────────────────────────────────────────────────────

function Card({ children, padding = 16, style }) {
  return (
    <div style={{
      background: 'var(--tb-panel-bg)',
      border: '1px solid var(--tb-panel-border)',
      borderRadius: 10,
      padding,
      ...style,
    }}>{children}</div>
  );
}

function CardLabel({ children, inline, help }) {
  return (
    <div style={{
      display: 'flex', alignItems: 'center', gap: 6,
      fontSize: 11, fontWeight: 800, letterSpacing: '0.14em', textTransform: 'uppercase',
      color: 'var(--tb-text-muted)', marginBottom: inline ? 0 : 8,
    }}>
      <span>{children}</span>
      {help && <HelpDot text={help} />}
    </div>
  );
}

function NavBtn({ children, onClick, small }) {
  return (
    <button onClick={onClick} style={{
      width: small ? 'auto' : 30, height: 30, borderRadius: 6,
      background: 'var(--tb-navbtn-bg)', border: '1px solid var(--tb-navbtn-border)',
      color: 'var(--tb-navbtn-text)', fontSize: small ? 11 : 14, fontWeight: 700, cursor: 'pointer',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      fontFamily: "'Open Sans',sans-serif",
      padding: small ? '0 10px' : 0,
    }}>{children}</button>
  );
}

function CapacityBar({ done, capacity }) {
  return <OverCapacityBar value={done} cap={capacity} height={10} style={{ marginTop: 14 }} />;
}

function Bar({ value, max, color, thin }) {
  const pct = max > 0 ? Math.min(1.2, value / max) : 0;
  return (
    <div style={{
      position: 'relative', height: thin ? 5 : 7, borderRadius: 4,
      background: 'var(--tb-panel-bg-subtle)', overflow: 'visible',
    }}>
      <div style={{
        position: 'absolute', left: 0, top: 0, bottom: 0,
        width: Math.min(100, pct * 100) + '%',
        background: color, borderRadius: 4, transition: 'width 0.4s ease',
      }} />
    </div>
  );
}

function Legend() {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 14, fontSize: 11, fontWeight: 600, color: 'var(--tb-text-muted)' }}>
      <span style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
        <span style={{ width: 10, height: 8, borderRadius: 2, background: 'var(--tb-text-faint)', opacity: 0.4, display: 'inline-block' }} />
        Piano
      </span>
      <span style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
        <span style={{ width: 10, height: 8, borderRadius: 2, background: 'var(--tb-text-secondary)', display: 'inline-block' }} />
        Fatto
      </span>
      <span style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
        <span style={{ width: 14, height: 0, borderTop: '2px dashed var(--tb-tick)', display: 'inline-block' }} />
        Capacità
      </span>
    </div>
  );
}

// inline: titolo e sottotitolo affiancati con gap (per le righe con selettore a destra),
// invece che agli estremi via space-between (che si attacca se il contenitore lo restringe).
function SectionHeader({ title, subtitle, inline, help }) {
  return (
    <div style={{ display: 'flex', alignItems: 'baseline', gap: inline ? 10 : undefined, justifyContent: inline ? 'flex-start' : 'space-between', marginBottom: inline ? 0 : 10 }}>
      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
        <h3 style={{ fontSize: 13, fontWeight: 800, color: 'var(--tb-text-primary)', letterSpacing: '-0.01em', margin: 0 }}>{title}</h3>
        {help && <HelpDot text={help} />}
      </span>
      <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--tb-text-muted)', letterSpacing: '0.08em', textTransform: 'uppercase' }}>{subtitle}</span>
    </div>
  );
}

function ProjectionIcon() {
  return (
    <svg width="11" height="11" viewBox="0 0 11 11" fill="none">
      <path d="M1 9L4 6L6 7.5L10 2" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M7.5 2H10V4.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function TrendChart({ data, capacity, mode }) {
  const maxVal = Math.max(...data.map(d => Math.max(d.planned, d.done)), 1) * 1.1;
  const capLine = capacity;
  const capPct  = capLine / maxVal;
  const height  = 200;

  return (
    <div style={{ position: 'relative' }}>
      <div style={{
        position: 'absolute', left: 0, top: 0, bottom: 24, width: 30,
        display: 'flex', flexDirection: 'column', justifyContent: 'space-between',
        fontSize: 11, color: 'var(--tb-text-muted)', fontWeight: 700, textAlign: 'right', paddingRight: 6,
      }}>
        <span>{Math.round(maxVal)}h</span>
        <span>{Math.round(maxVal / 2)}h</span>
        <span>0</span>
      </div>
      <div style={{ marginLeft: 36, position: 'relative', height, borderBottom: '1px solid var(--tb-border-soft)' }}>
        {[0.25, 0.5, 0.75].map(p => (
          <div key={p} style={{
            position: 'absolute', left: 0, right: 0, bottom: p * height,
            borderTop: '1px dashed var(--tb-border-faint)',
          }} />
        ))}
        {capPct > 0 && capPct < 1 && (
          <div style={{
            position: 'absolute', left: 0, right: 0, bottom: capPct * height,
            borderTop: '2px dashed var(--tb-tick)', zIndex: 2,
          }}>
            <span style={{
              position: 'absolute', right: -2, top: -16, fontSize: 11, fontWeight: 800,
              color: 'var(--tb-text-secondary)', background: 'var(--tb-panel-bg)', padding: '1px 4px', borderRadius: 3,
            }}>Piano {Math.round(capLine)}h</span>
          </div>
        )}
        <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-around', height: '100%', position: 'relative' }}>
          {data.map((t, i) => (
            <div key={i} style={{
              display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4,
              flex: 1, height: '100%', justifyContent: 'flex-end',
            }}>
              <div style={{ display: 'flex', gap: 3, alignItems: 'flex-end', height: '100%' }}>
                <div style={{
                  width: 16, borderRadius: '3px 3px 0 0',
                  background: 'var(--tb-text-faint)', opacity: 0.45,
                  height: Math.max(1, (t.planned / maxVal) * height),
                  transition: 'height 0.4s ease',
                }} title={`Pianificato: ${fmtH(t.planned)}`} />
                <div style={{
                  width: 16, borderRadius: '3px 3px 0 0',
                  background: t.current ? 'var(--tb-bar-tracked)' : 'var(--tb-text-secondary)',
                  height: Math.max(1, (t.done / maxVal) * height),
                  transition: 'height 0.4s ease',
                  position: 'relative',
                }} title={`Svolto: ${fmtH(t.done)}`}>
                  {t.current && t.done > 0 && (
                    <div style={{
                      position: 'absolute', left: '50%', transform: 'translateX(-50%)', top: -16,
                      whiteSpace: 'nowrap', fontSize: 11, fontWeight: 800, color: 'var(--tb-text-primary)',
                    }}>{fmtH(t.done)}</div>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
      <div style={{ marginLeft: 36, marginTop: 6, display: 'flex', justifyContent: 'space-around' }}>
        {data.map((t, i) => (
          <div key={i} style={{
            flex: 1, textAlign: 'center', fontSize: 11, fontWeight: t.current ? 800 : 600,
            color: t.current ? 'var(--tb-text-primary)' : 'var(--tb-text-muted)',
          }}>{t.label}</div>
        ))}
      </div>
    </div>
  );
}
