import { getMinutesThreshold } from './hours-threshold.js';

export const DAY_SHORT = ['Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab', 'Dom'];
export const MONTHS_IT = ['Gen', 'Feb', 'Mar', 'Apr', 'Mag', 'Giu', 'Lug', 'Ago', 'Set', 'Ott', 'Nov', 'Dic'];

export function getToday() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}

export function getMondayOfWeek(date) {
  const d = new Date(date);
  const day = d.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  d.setHours(0, 0, 0, 0);
  return d;
}

export function addDays(date, n) {
  const d = new Date(date);
  d.setDate(d.getDate() + n);
  return d;
}

export function fmt(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

// Etichetta di un periodo nella barra in alto: "21–27 dicembre 2026" o, coi soli mesi, "ott–dic 2026".
// ICU scrive "04" quando i mesi differiscono: lo zero iniziale va tolto.
const DAY_RANGE = new Intl.DateTimeFormat('it-IT', { day: 'numeric', month: 'long', year: 'numeric' });
const MONTH_RANGE = new Intl.DateTimeFormat('it-IT', { month: 'short', year: 'numeric' });
export const fmtDayRange = (from, to) => DAY_RANGE.formatRange(from, to).replace(/\b0(?=\d)/g, '');
export const fmtMonthRange = (from, to) => MONTH_RANGE.formatRange(from, to);

export function fmtH(h) {
  if (!h || h === 0) return '0h';
  let hh = Math.floor(Math.abs(h));
  let mm = Math.round((Math.abs(h) - hh) * 60);
  if (mm === 60) {
    hh += 1;
    mm = 0;
  }
  const sign = h < 0 ? '-' : '';
  return mm === 0 ? `${sign}${hh}h` : `${sign}${hh}h ${mm}m`;
}

// Le ore si SCRIVONO in un formato solo, quello di fmtH ("1h 30m"). In un campo si
// possono digitare anche le scorciatoie "1:30", "1,5" e "90" (minuti, oltre la soglia).
function parseClockInput(str) {
  if (!str || str.trim() === '') return 0;
  const value = str.trim();
  // "1h 30m", "2h", "45m": il formato in cui i campi si aprono.
  const hm = /^(?:(\d+(?:[.,]\d+)?)\s*h)?\s*(?:(\d+)\s*m)?$/i.exec(value);
  if (hm && (hm[1] || hm[2])) {
    return parseFloat((hm[1] || '0').replace(',', '.')) + parseInt(hm[2] || '0', 10) / 60;
  }
  if (value.includes(':')) {
    const [h, m] = value.split(':').map(s => parseInt(s, 10) || 0);
    return h + m / 60;
  }
  return parseFloat(value.replace(',', '.')) || 0;
}

// La soglia arriva dal setting (vedi ./hours-threshold): omessa, si usa quella corrente.
// Passala esplicitamente nei test, così non dipendono dallo stato del modulo.
export function parseHHMM(str, threshold = getMinutesThreshold()) {
  const numeric = parseClockInput(str);
  // Con i due punti o con le unità il valore è esplicito: la soglia vale solo per i numeri nudi.
  return numeric > threshold && !/[:hm]/i.test(String(str || '')) ? numeric / 60 : numeric;
}

// Solo le aree con compenso a ore fatturano ore: badge €, ore fatturabili e stato
// "fatturato" hanno senso soltanto lì. Un'area a corpo ha un compenso ma non ore da
// fatturare. Gemello CommonJS: isHourly in lib/domain.js.
export const isHourly = client => client?.billing === 'hourly';

// Campi di fatturazione di una registrazione al salvataggio. Nelle aree a ore valgono quelli
// appena modificati (`edited`); altrove restano quelli già salvati (`saved`): lì sono
// nascosti, mai cancellati, così tornano com'erano se l'area ridiventa a ore e una
// registrazione già fatturata non ricompare tra quelle da fatturare.
export function billingOnSave(saved, edited, hourly) {
  if (!hourly) return { billableHours: saved?.billableHours ?? null, billed: !!saved?.billed };
  const b = edited.billableHours;
  const diverges = b != null && !isNaN(b) && b >= 0 && Math.abs(b - edited.hours) > 0.001;
  return { billableHours: diverges ? b : null, billed: !!edited.billed };
}

export function effBillable(entry) {
  if (!entry) return 0;
  return entry.billableHours == null ? entry.hours : entry.billableHours;
}

// Two thresholds split the day: am < 13, pm 13–18, sera >= 18.
export const AM_END_HOUR = 13;
export const PM_END_HOUR = 18;
export const SLOTS = ['am', 'pm', 'sera'];
export const SLOT_META = {
  am: { label: 'Mattina', short: 'Mat', timeLabel: 'fino alle 13:00' },
  pm: { label: 'Pomeriggio', short: 'Pom', timeLabel: '13:00 – 18:00' },
  sera: { label: 'Sera', short: 'Sera', timeLabel: 'dalle 18:00' },
};
export const SLOT_LABELS = Object.fromEntries(SLOTS.map(s => [s, SLOT_META[s].label]));
export const SLOT_SHORT = Object.fromEntries(SLOTS.map(s => [s, SLOT_META[s].short]));

export function normalizeSlot(slot) {
  return SLOTS.includes(slot) ? slot : 'am';
}

export function slotForDate(date) {
  const h = date.getHours();
  if (h < AM_END_HOUR) return 'am';
  if (h < PM_END_HOUR) return 'pm';
  return 'sera';
}

// Shared budget-meter alert scale, used for both project budgets/weekly caps
// and area limits: 0 nothing to flag, 1 half consumed, 2 near the cap, 3 at or
// over it. `pct` is a ratio (1 = 100%), not a percentage.
export function budgetAlertLevel(pct) {
  if (pct == null) return 0;
  if (pct >= 1) return 3;
  if (pct >= 0.8) return 2;
  if (pct >= 0.5) return 1;
  return 0;
}

// Ora dell'ultima sincronizzazione Todoist; con il giorno se non è di oggi, o
// un dato di ieri sembrerebbe fresco.
export function fmtSyncTime(iso, now = new Date()) {
  const date = new Date(iso);
  const time = date.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' });
  return fmt(date) === fmt(now) ? time : `${date.toLocaleDateString('it-IT', { day: '2-digit', month: '2-digit' })} ${time}`;
}

// Ultima sincronizzazione che vale per tutti i giorni passati: la più vecchia, o null
// se un giorno non è mai stato sincronizzato (Giorno ne aggiorna uno solo).
export function commonSyncTime(syncs) {
  return syncs.length > 0 && syncs.every(Boolean) ? [...syncs].sort()[0] : null;
}
