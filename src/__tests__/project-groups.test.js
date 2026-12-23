import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { groupProjectsByArea, projectsToFilter, projectLabel } from '../project-groups.js';

const clients = [{ id: 'b', name: 'Beta', position: 1 }, { id: 'a', name: 'Alfa', position: 0 }];
const projects = [
  { id: 'b0', clientId: 'b', name: 'B0', position: 0 },
  { id: 'a1', clientId: 'a', name: 'A1', position: 1 },
  { id: 'a0', clientId: 'a', name: 'A0', position: 0, archived: true },
];
const ids = list => list.map(p => p.id);

describe('project groups', () => {
  test('areas and projects follow their positions, without mixing areas', () => {
    const groups = groupProjectsByArea(clients, projects);
    assert.deepEqual(groups.map(g => [g.name, ids(g.projects)]), [['Alfa', ['a0', 'a1']], ['Beta', ['b0']]]);
  });

  test('empty areas are left out, a project with an unknown area is kept', () => {
    const groups = groupProjectsByArea(clients, [{ id: 'x', clientId: 'gone', name: 'X' }]);
    assert.deepEqual(groups.map(g => [g.name, ids(g.projects)]), [['Senza area', ['x']]]);
  });

  test('the filter offers only projects with entries, archived ones included', () => {
    const entries = [{ projectId: 'a0' }, { projectId: 'b0' }, { projectId: 'b0' }];
    assert.deepEqual(ids(projectsToFilter(projects, entries, {})), ['b0', 'a0']);
    assert.deepEqual(ids(projectsToFilter(projects, entries, { clientId: 'a' })), ['a0']);
  });

  test('the selected project stays even without entries', () => {
    assert.deepEqual(ids(projectsToFilter(projects, [], { projectId: 'a1' })), ['a1']);
  });

  test('archived projects are labelled', () => {
    assert.equal(projectLabel(projects[2]), 'A0 (archiviato)');
    assert.equal(projectLabel(projects[0]), 'B0');
  });
});
