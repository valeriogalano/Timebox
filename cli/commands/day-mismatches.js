'use strict';

const { getDaySummaryData } = require('./day-summary');
const { getImportedTodoistTasksData } = require('./todoist-imported');

const { SLOTS, normalizeSlot } = require('../../lib/domain');

function roundHours(hours) {
  return Math.round((hours + Number.EPSILON) * 100) / 100;
}

function areaKey(slot, areaId) {
  return `${slot}:${areaId || '?'}`;
}

function taskHours(task) {
  return Number(task.estimatedHours || 0);
}

function taskLabel(task) {
  return task.title || task.todoistProject || task.id || '(untitled)';
}

function getDayMismatchesData(date) {
  const summary = getDaySummaryData(date);
  const imported = getImportedTodoistTasksData(date);
  const tasks = imported.tasks || [];
  const plannedByAreaSlot = new Map();
  const trackedByAreaSlot = new Map();

  for (const slot of SLOTS) {
    for (const block of summary.slots[slot].plannedBlocks) {
      const key = areaKey(slot, block.clientId);
      const existing = plannedByAreaSlot.get(key) || {
        slot,
        areaId: block.clientId,
        area: block.area,
        plannedHours: 0,
      };
      existing.plannedHours = roundHours(existing.plannedHours + block.hours);
      plannedByAreaSlot.set(key, existing);
    }

    // Ore già distribuite sui blocchi della giornata da getDaySummaryData: non la
    // fascia delle singole entry.
    for (const [areaId, hours] of Object.entries(summary.slots[slot].trackedByArea)) {
      trackedByAreaSlot.set(areaKey(slot, areaId), roundHours(hours));
    }
  }

  const remainingByAreaSlot = new Map();
  for (const [key, planned] of plannedByAreaSlot.entries()) {
    const trackedHours = trackedByAreaSlot.get(key) || 0;
    remainingByAreaSlot.set(key, roundHours(Math.max(0, planned.plannedHours - trackedHours)));
  }

  const tasksWithoutTimeboxProject = [];
  const tasksOutsidePlannedArea = [];
  const tasksOverBlockCapacity = [];

  for (const task of tasks) {
    const hours = taskHours(task);
    const slot = normalizeSlot(task.slot);

    if (!task.timeboxProjectId || task.matchStatus !== 'matched') {
      tasksWithoutTimeboxProject.push({
        id: task.id,
        title: taskLabel(task),
        todoistProject: task.todoistProject,
        slot,
        estimatedHours: hours,
        matchStatus: task.matchStatus,
      });
      continue;
    }

    const key = areaKey(slot, task.areaId);
    if (!plannedByAreaSlot.has(key)) {
      tasksOutsidePlannedArea.push({
        id: task.id,
        title: taskLabel(task),
        project: task.timeboxProject,
        areaId: task.areaId,
        area: task.area,
        slot,
        estimatedHours: hours,
      });
      continue;
    }

    const availableBeforeTask = remainingByAreaSlot.get(key) || 0;
    if (hours > availableBeforeTask) {
      const planned = plannedByAreaSlot.get(key);
      tasksOverBlockCapacity.push({
        id: task.id,
        title: taskLabel(task),
        project: task.timeboxProject,
        areaId: task.areaId,
        area: task.area,
        slot,
        estimatedHours: hours,
        availableBeforeTask,
        overflowHours: roundHours(hours - availableBeforeTask),
        blockHours: planned.plannedHours,
        trackedHours: trackedByAreaSlot.get(key) || 0,
      });
    }
    remainingByAreaSlot.set(key, roundHours(Math.max(0, availableBeforeTask - hours)));
  }

  const estimatedHours = roundHours(tasks.reduce((sum, task) => sum + taskHours(task), 0));
  const residualCapacity = summary.residualCapacity || 0;
  const estimatedBeyondResidualCapacity = estimatedHours > residualCapacity
    ? {
        estimatedHours,
        residualCapacity,
        overflowHours: roundHours(estimatedHours - residualCapacity),
      }
    : null;

  return {
    date,
    syncedAt: imported.syncedAt,
    totals: {
      plannedCapacity: summary.plannedCapacity,
      trackedHours: summary.trackedHours,
      residualCapacity,
      estimatedHours,
    },
    counts: {
      tasksWithoutTimeboxProject: tasksWithoutTimeboxProject.length,
      tasksOutsidePlannedArea: tasksOutsidePlannedArea.length,
      tasksOverBlockCapacity: tasksOverBlockCapacity.length,
      estimatedBeyondResidualCapacity: estimatedBeyondResidualCapacity ? 1 : 0,
    },
    mismatches: {
      tasksWithoutTimeboxProject,
      tasksOutsidePlannedArea,
      tasksOverBlockCapacity,
      estimatedBeyondResidualCapacity,
    },
  };
}

module.exports = { getDayMismatchesData };
