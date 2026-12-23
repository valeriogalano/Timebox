import { describe, test, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, fireEvent, waitFor } from '@testing-library/react';
import AreasScreen from './AreasScreen.jsx';

const clients = [{ id: 'c1', name: 'Area 1', color: '#4073ff', billing: 'none' }];
const projects = [
  { id: 'p1', clientId: 'c1', name: 'Attivo', position: 0 },
  { id: 'p2', clientId: 'c1', name: 'Archiviato', position: 1, archived: true },
];

let worked = {};
beforeEach(() => {
  worked = {};
  window.api = { getProjectTotals: () => Promise.resolve(worked) };
});

describe('AreasScreen archived toggle', () => {
  test('nasconde i progetti archiviati di default e li mostra col toggle', () => {
    const { getByText, queryByDisplayValue, getByDisplayValue } = render(
      <AreasScreen clients={clients} projects={projects} setClients={() => {}} setProjects={() => {}} />
    );

    expect(getByDisplayValue('Attivo')).toBeInTheDocument();
    expect(queryByDisplayValue('Archiviato')).not.toBeInTheDocument();

    fireEvent.click(getByText('Mostra archiviati (1)'));

    expect(getByDisplayValue('Attivo')).toBeInTheDocument();
    expect(getByDisplayValue('Archiviato')).toBeInTheDocument();
  });
});

describe('AreasScreen / elenco delle aree da tastiera', () => {
  test('un\'area si seleziona con Invio dopo averla raggiunta con Tab', () => {
    const two = [...clients, { id: 'c2', name: 'Area 2', color: '#299438', billing: 'none' }];
    const { getByRole, getByDisplayValue, queryByDisplayValue } = render(
      <AreasScreen clients={two} projects={[...projects, { id: 'p3', clientId: 'c2', name: 'Altro', position: 0 }]}
        setClients={() => {}} setProjects={() => {}} />
    );

    const second = getByRole('button', { name: /Area 2/ });
    expect(second.tabIndex).toBe(0);
    expect(second).toHaveAttribute('aria-pressed', 'false');
    expect(queryByDisplayValue('Altro')).not.toBeInTheDocument();

    fireEvent.keyDown(second, { key: 'Enter' });
    expect(second).toHaveAttribute('aria-pressed', 'true');
    expect(getByDisplayValue('Altro')).toBeInTheDocument();
  });
});

describe('AreasScreen / prezzo a corpo', () => {
  test('mostra la tariffa effettiva sulle ore lavorate', async () => {
    worked = { p1: 25 };
    const priced = [{ ...projects[0], fixedPrice: 1000 }];
    const { getByDisplayValue, findByText } = render(
      <AreasScreen clients={clients} projects={priced} setClients={() => {}} setProjects={() => {}} />
    );
    expect(getByDisplayValue('1000')).toBeInTheDocument();
    expect(await findByText('· 40 €/h')).toBeInTheDocument();
  });

  test('senza ore lavorate la tariffa non compare', () => {
    const priced = [{ ...projects[0], fixedPrice: 1000 }];
    const { queryByText } = render(
      <AreasScreen clients={clients} projects={priced} setClients={() => {}} setProjects={() => {}} />
    );
    expect(queryByText(/€\/h/)).not.toBeInTheDocument();
  });
});

describe('AreasScreen / eliminare un\'area con ore', () => {
  afterEach(() => vi.restoreAllMocks());

  test('non la elimina, e dice di spostare i progetti, archiviati compresi', async () => {
    worked = { p1: 25, p2: 3 };
    const alert = vi.spyOn(window, 'alert').mockImplementation(() => {});
    window.api.deleteClient = vi.fn();
    const { getByTitle, findByText } = render(
      <AreasScreen clients={clients} projects={[{ ...projects[0], fixedPrice: 1000 }, projects[1]]}
        setClients={() => {}} setProjects={() => {}} />
    );
    await findByText('· 40 €/h');   // i totali delle ore sono arrivati
    fireEvent.click(getByTitle('Elimina area'));
    await waitFor(() => expect(alert).toHaveBeenCalled());
    expect(window.api.deleteClient).not.toHaveBeenCalled();
    expect(alert.mock.calls[0][0]).toContain('(Attivo, Archiviato (archiviato))');
    expect(alert.mock.calls[0][0]).toContain('sposta questi progetti in un\'altra area: archiviarli non basta. Gli archiviati si vedono con "Mostra archiviati".');
  });

  function renderAreas() {
    const setClients = vi.fn();
    const setProjects = vi.fn();
    const view = render(
      <AreasScreen clients={clients} projects={[projects[0]]} setClients={setClients} setProjects={setProjects} />
    );
    return { ...view, setClients, setProjects };
  }

  test.each(['Elimina area', 'Elimina progetto'])('%s: conta le ore registrate dopo l\'apertura della schermata', async title => {
    vi.spyOn(window, 'alert').mockImplementation(() => {});
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    window.api.deleteClient = vi.fn();
    window.api.deleteProject = vi.fn();
    const { getByTitle } = renderAreas();
    await waitFor(() => expect(getByTitle(title)).toBeInTheDocument());
    worked = { p1: 1 };
    fireEvent.click(getByTitle(title));
    if (title === 'Elimina area') await waitFor(() => expect(window.alert).toHaveBeenCalled());
    else await waitFor(() => expect(confirm.mock.calls[0]?.[0]).toContain('Archiviarlo invece?'));
    expect(window.api.deleteClient).not.toHaveBeenCalled();
    expect(window.api.deleteProject).not.toHaveBeenCalled();
  });

  test.each([['Elimina area', 'deleteClient'], ['Elimina progetto', 'deleteProject']])('%s: se il database rifiuta, lo dice e non toglie niente', async (title, method) => {
    const alert = vi.spyOn(window, 'alert').mockImplementation(() => {});
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    window.api[method] = () => Promise.reject(new Error('has logged entries'));
    const { getByTitle, setClients, setProjects } = renderAreas();
    fireEvent.click(getByTitle(title));
    await waitFor(() => expect(alert).toHaveBeenCalledWith('Eliminazione non riuscita: has logged entries'));
    expect(setClients).not.toHaveBeenCalled();
    expect(setProjects).not.toHaveBeenCalled();
  });

  test.each([['Elimina area', 'deleteClient', 'c1'], ['Elimina progetto', 'deleteProject', 'p1']])('%s: senza ore si elimina', async (title, method, id) => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    window.api[method] = vi.fn(() => Promise.resolve());
    const { getByTitle, setProjects } = renderAreas();
    fireEvent.click(getByTitle(title));
    await waitFor(() => expect(setProjects).toHaveBeenCalled());
    expect(window.api[method]).toHaveBeenCalledWith(id);
    expect(setProjects.mock.calls[0][0]([projects[0]])).toEqual([]);
  });
});
