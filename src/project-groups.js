// I progetti di un menu, raggruppati per area: aree e progetti nell'ordine di Aree.
// `position` di un progetto vale solo dentro la sua area, quindi ordinare l'elenco
// intero per `position` mescola le aree.

const byPosition = (a, b) => (a.position ?? 0) - (b.position ?? 0);

export function groupProjectsByArea(clients, projects) {
  const groups = [...clients].sort(byPosition).map(client => ({
    id: client.id,
    name: client.name,
    projects: projects.filter(p => p.clientId === client.id).sort(byPosition),
  }));
  const known = new Set(clients.map(c => c.id));
  groups.push({ id: '', name: 'Senza area', projects: projects.filter(p => !known.has(p.clientId)) });
  return groups.filter(g => g.projects.length > 0);
}

// Il filtro del Registro offre solo i progetti con ore nel periodo; quello già scelto resta,
// o il menu perderebbe il suo valore quando si cambia periodo.
export function projectsToFilter(projects, entries, { clientId, projectId }) {
  const used = new Set(entries.map(e => e.projectId));
  return projects.filter(p => (used.has(p.id) || p.id === projectId) && (!clientId || p.clientId === clientId));
}

export const projectLabel = p => (p.archived ? `${p.name} (archiviato)` : p.name);
