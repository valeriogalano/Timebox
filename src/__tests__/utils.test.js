import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import {
  getMondayOfWeek, addDays, fmt, fmtH, parseHHMM,
  effBillable, billingOnSave, isHourly, normalizeSlot, slotForDate, budgetAlertLevel, getToday, SLOTS,
  fmtDayRange, fmtMonthRange, fmtSyncTime, commonSyncTime,
} from '../utils.js';
import {
  DEFAULT_MINUTES_THRESHOLD, normalizeMinutesThreshold,
  getMinutesThreshold, setMinutesThreshold,
} from '../hours-threshold.js';

describe('etichette dei periodi', () => {
  const day = s => new Date(`${s}T00:00:00`);
  // Alcune versioni di ICU mettono uno spazio sottile attorno al trattino.
  const range = (from, to) => fmtDayRange(day(from), day(to)).replace(/\s/g, ' ');
  test('mese e anno compaiono una volta sola se coincidono, i giorni senza zero iniziale', () => {
    assert.equal(range('2026-12-21', '2026-12-27'), '21–27 dicembre 2026');
    assert.equal(range('2026-09-28', '2026-10-04'), '28 settembre – 4 ottobre 2026');
    assert.equal(range('2026-12-28', '2027-01-03'), '28 dicembre 2026 – 3 gennaio 2027');
  });
  test('un trimestre si legge dai mesi', () => {
    assert.equal(fmtMonthRange(day('2026-10-01'), day('2026-12-01')), 'ott–dic 2026');
  });
});

describe('getMondayOfWeek', () => {
  test('returns the same week Monday for a mid-week date', () => {
    // 2026-07-15 is a Wednesday
    assert.equal(fmt(getMondayOfWeek(new Date('2026-07-15T10:00:00'))), '2026-07-13');
  });
  test('Sunday belongs to the week that started six days earlier', () => {
    // 2026-07-19 is a Sunday -> Monday 2026-07-13
    assert.equal(fmt(getMondayOfWeek(new Date('2026-07-19T10:00:00'))), '2026-07-13');
  });
});

describe('addDays', () => {
  test('adds and subtracts across month boundaries', () => {
    assert.equal(fmt(addDays(new Date('2026-07-31T00:00:00'), 1)), '2026-08-01');
    assert.equal(fmt(addDays(new Date('2026-08-01T00:00:00'), -1)), '2026-07-31');
  });
});

describe('fmtH', () => {
  test('zero and falsy render as 0h', () => {
    assert.equal(fmtH(0), '0h');
    assert.equal(fmtH(null), '0h');
  });
  test('rolls 60 minutes into the next hour', () => {
    assert.equal(fmtH(2.999), '3h');
  });
  test('formats fractional hours and keeps the sign', () => {
    assert.equal(fmtH(1.5), '1h 30m');
    assert.equal(fmtH(-1.5), '-1h 30m');
  });
});

describe('parseHHMM', () => {
  test('rilegge il formato in cui le ore sono scritte', () => {
    for (const h of [0.25, 0.5, 1, 1.5, 2.75, 12, 23.5]) assert.equal(parseHHMM(fmtH(h), 9), h);
    assert.equal(parseHHMM('0h', 9), 0);
    assert.equal(parseHHMM('45m', 9), 0.75);
    assert.equal(parseHHMM('1H30M', 9), 1.5);
    assert.equal(parseHHMM('1,5h', 9), 1.5);
  });

  test('con le unità il valore è esplicito: la soglia non lo converte in minuti', () => {
    assert.equal(parseHHMM('12h', 9), 12);
    assert.equal(parseHHMM('12', 9), 12 / 60);
    assert.equal(parseHHMM('90m', 9), 1.5);
  });

  test('parses colon clock format as hours', () => {
    assert.equal(parseHHMM('1:30'), 1.5);
  });
  test('treats a bare number above the threshold as minutes', () => {
    assert.equal(parseHHMM('90'), 1.5);
  });
  test('treats a bare number up to the threshold as hours', () => {
    assert.equal(parseHHMM('8'), 8);
  });
  // Fissa il default, non solo la meccanica: a 9, "10" sono minuti.
  test('col default, 9 sono ore e 10 sono minuti', () => {
    assert.equal(DEFAULT_MINUTES_THRESHOLD, 9);
    assert.equal(parseHHMM('9'), 9);
    assert.equal(parseHHMM('10'), 10 / 60);
  });
  test('accepts comma decimals', () => {
    assert.equal(parseHHMM('1,5'), 1.5);
  });

  // La soglia si passa esplicitamente: i test non devono dipendere dallo stato del modulo.
  test('la soglia sposta il confine fra ore e minuti', () => {
    assert.equal(parseHHMM('8', 6), 8 / 60);   // 8 > 6 -> minuti
    assert.equal(parseHHMM('8', 12), 8);       // 8 <= 12 -> ore
    assert.equal(parseHHMM('20', 24), 20);     // soglia alta: restano ore
  });
  test('il confine e inclusivo: il valore uguale alla soglia resta ore', () => {
    assert.equal(parseHHMM('6', 6), 6);
    assert.equal(parseHHMM('7', 6), 7 / 60);
  });
  test('i due punti vincono sulla soglia, qualunque essa sia', () => {
    assert.equal(parseHHMM('1:30', 1), 1.5);
    assert.equal(parseHHMM('20:00', 1), 20);
  });
});

describe('normalizeMinutesThreshold', () => {
  test('default su valori non numerici', () => {
    assert.equal(normalizeMinutesThreshold(undefined), DEFAULT_MINUTES_THRESHOLD);
    assert.equal(normalizeMinutesThreshold('abc'), DEFAULT_MINUTES_THRESHOLD);
    assert.equal(normalizeMinutesThreshold(null), DEFAULT_MINUTES_THRESHOLD);
    assert.equal(normalizeMinutesThreshold(''), DEFAULT_MINUTES_THRESHOLD);
  });
  test('clamp fra 1 e 24 e arrotondamento a intero', () => {
    assert.equal(normalizeMinutesThreshold(0), 1);
    assert.equal(normalizeMinutesThreshold(-5), 1);
    assert.equal(normalizeMinutesThreshold(99), 24);
    assert.equal(normalizeMinutesThreshold('7.6'), 8);
  });
  test('legge la stringa che arriva dal setting', () => {
    assert.equal(normalizeMinutesThreshold('10'), 10);
  });
});

describe('setMinutesThreshold', () => {
  test('cambia la soglia usata da parseHHMM senza argomento', () => {
    const original = getMinutesThreshold();
    try {
      setMinutesThreshold(6);
      assert.equal(parseHHMM('8'), 8 / 60);
      setMinutesThreshold(12);
      assert.equal(parseHHMM('8'), 8);
    } finally {
      setMinutesThreshold(original);
    }
  });
});

describe('effBillable', () => {
  test('falls back to hours when billableHours is null', () => {
    assert.equal(effBillable({ hours: 4, billableHours: null }), 4);
  });
  test('uses billableHours when present (including zero)', () => {
    assert.equal(effBillable({ hours: 4, billableHours: 0 }), 0);
    assert.equal(effBillable({ hours: 4, billableHours: 2 }), 2);
  });
  test('returns 0 for a missing entry', () => {
    assert.equal(effBillable(null), 0);
  });
});

describe('normalizeSlot', () => {
  test('keeps valid slots and defaults invalid ones to am', () => {
    assert.equal(normalizeSlot('pm'), 'pm');
    assert.equal(normalizeSlot('bogus'), 'am');
    assert.equal(normalizeSlot(undefined), 'am');
  });
});

describe('slotForDate', () => {
  test('splits the day at 13 and 18', () => {
    assert.equal(slotForDate(new Date('2026-07-15T09:00:00')), 'am');
    assert.equal(slotForDate(new Date('2026-07-15T13:00:00')), 'pm');
    assert.equal(slotForDate(new Date('2026-07-15T18:00:00')), 'sera');
  });
});

describe('budgetAlertLevel', () => {
  test('0 below 50%, at the boundary it is level 1', () => {
    assert.equal(budgetAlertLevel(0.49), 0);
    assert.equal(budgetAlertLevel(0.5), 1);
  });
  test('level 2 starts at 80%', () => {
    assert.equal(budgetAlertLevel(0.79), 1);
    assert.equal(budgetAlertLevel(0.8), 2);
  });
  test('level 3 starts at 100% and stays 3 beyond it', () => {
    assert.equal(budgetAlertLevel(0.99), 2);
    assert.equal(budgetAlertLevel(1), 3);
    assert.equal(budgetAlertLevel(1.5), 3);
  });
  test('null/undefined and zero are level 0', () => {
    assert.equal(budgetAlertLevel(null), 0);
    assert.equal(budgetAlertLevel(undefined), 0);
    assert.equal(budgetAlertLevel(0), 0);
  });
});

describe('billingOnSave', () => {
  const saved = { hours: 5, billableHours: 3, billed: true };

  test('fuori dalle aree a ore conserva i valori salvati, qualunque cosa arrivi dalla modifica', () => {
    assert.deepEqual(
      billingOnSave(saved, { hours: 4, billableHours: NaN, billed: false }, false),
      { billableHours: 3, billed: true },
    );
    assert.deepEqual(billingOnSave({ hours: 2 }, { hours: 2, billed: true }, false), { billableHours: null, billed: false });
  });

  test('nelle aree a ore valgono i valori modificati, e le fatturabili uguali alle lavorate diventano null', () => {
    assert.deepEqual(billingOnSave(saved, { hours: 4, billableHours: 2, billed: false }, true), { billableHours: 2, billed: false });
    assert.deepEqual(billingOnSave(saved, { hours: 4, billableHours: 4, billed: true }, true), { billableHours: null, billed: true });
    assert.deepEqual(billingOnSave(saved, { hours: 4, billableHours: NaN, billed: true }, true), { billableHours: null, billed: true });
  });

  test('isHourly riconosce solo il compenso a ore', () => {
    assert.equal(isHourly({ billing: 'hourly' }), true);
    assert.equal(isHourly({ billing: 'fixed' }), false);
    assert.equal(isHourly({ billing: 'none' }), false);
    assert.equal(isHourly(undefined), false);
  });
});

describe('getToday', () => {
  test('getToday è oggi a mezzanotte, e ogni chiamata restituisce una data nuova', () => {
    const a = getToday();
    assert.deepEqual([a.getHours(), a.getMinutes(), a.getSeconds(), a.getMilliseconds()], [0, 0, 0, 0]);
    assert.equal(a.toDateString(), new Date().toDateString());
    assert.notEqual(getToday(), a);
  });
});

test('fmtSyncTime adds the day when the sync is not from today', () => {
  const now = new Date(2026, 11, 23, 8, 0);
  assert.equal(fmtSyncTime(new Date(2026, 11, 23, 7, 5).toISOString(), now), '07:05');
  assert.equal(fmtSyncTime(new Date(2026, 11, 22, 9, 10).toISOString(), now), '22/12 09:10');
});

test('commonSyncTime is the oldest sync, and null when a day was never synced', () => {
  assert.equal(commonSyncTime(['2026-12-23T08:00:00Z', '2026-12-21T09:00:00Z', '2026-12-22T09:00:00Z']), '2026-12-21T09:00:00Z');
  assert.equal(commonSyncTime(['2026-12-23T08:00:00Z', undefined]), null);
  assert.equal(commonSyncTime([]), null);
});
