'use strict';

const { getDayFreeCapacityData } = require('./day-free-capacity');
const { getDayMismatchesData } = require('./day-mismatches');

function getDayInsightsData(date, now = new Date()) {
  const freeCapacity = getDayFreeCapacityData(date, now);
  const mismatches = getDayMismatchesData(date);

  return {
    date,
    syncedAt: freeCapacity.syncedAt ?? mismatches.syncedAt ?? null,
    freeCapacity,
    mismatches,
  };
}

module.exports = { getDayInsightsData };
