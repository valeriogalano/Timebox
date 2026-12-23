'use strict';

const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const { fmtH, fmtDay, fmtDayShort, fmtWeekRange, pad, padLeft } = require('../format');
const domain = require('../../lib/domain');

describe('fmtH', () => {
  test('rolls minutes into the next hour instead of showing 60m', () => {
    assert.equal(fmtH(2.999), '3h');
    assert.equal(fmtH(1.9917), '2h');
  });

  test('formats exact hours without minutes', () => {
    assert.equal(fmtH(3), '3h');
  });

  test('formats fractional hours normally', () => {
    assert.equal(fmtH(1.5), '1h 30m');
  });

  test('formats negative hours', () => {
    assert.equal(fmtH(-2.999), '-3h');
  });
});

describe('format shared domain wrappers', () => {
  test('CLI format reuses shared domain functions', () => {
    assert.equal(fmtH, domain.fmtH);
  });
});

describe('developer CLI labels', () => {
  test('a day, with Sunday as the last day of the week', () => {
    assert.equal(fmtDay(new Date(2026, 4, 15)), 'Fri 15 May 2026');
    assert.equal(fmtDayShort(new Date(2026, 4, 17)), 'Sun 17');
  });

  test('a week inside one month and one across two', () => {
    assert.equal(fmtWeekRange(new Date(2026, 4, 11)), 'May 11–17 2026');
    assert.equal(fmtWeekRange(new Date(2026, 3, 27)), 'Apr 27 – May 3 2026');
  });

  test('padding fills up to the width and never cuts', () => {
    assert.equal(pad('ab', 4), 'ab  ');
    assert.equal(padLeft('ab', 4), '  ab');
    assert.equal(pad('abcdef', 4), 'abcdef');
    assert.equal(padLeft(null, 2), '  ');
  });
});
