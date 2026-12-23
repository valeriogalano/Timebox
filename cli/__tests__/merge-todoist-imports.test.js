'use strict';

const { test, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const { createTestDb } = require('./helpers');
const { getClients, saveProject, mergeProjectEntries } = require('../../db/queries');

let db;
beforeEach(() => {
  db = createTestDb();
  const clientId = getClients()[0].id;
  saveProject({ id: 'imp-to', clientId, name: 'Merge target', budgetHours: null });
  saveProject({ id: 'imp-from', clientId, name: 'Merge source', budgetHours: null });
});

test('merging a project keeps its import history instead of deleting it with the source', () => {
  db.prepare(`INSERT INTO todoist_imports (todoistTaskId,projectId,date,hours,importedAt)
    VALUES ('t1','imp-from','2026-10-14',2,'2026-10-14T18:00:00.000Z')`).run();
  mergeProjectEntries('imp-from', 'imp-to');
  assert.equal(db.prepare("SELECT projectId FROM todoist_imports WHERE todoistTaskId = 't1'").get()?.projectId, 'imp-to');
});
