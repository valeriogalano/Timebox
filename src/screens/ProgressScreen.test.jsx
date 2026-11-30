import { describe, test, expect, beforeEach, vi } from 'vitest';
import { act, render, within, fireEvent } from '@testing-library/react';
import ProgressScreen from './ProgressScreen.jsx';
import { getToday, fmt, getMondayOfWeek, addDays } from '../utils';

const clients = [
  { id: 'c1', name: 'Settimanale', color: '#4073ff', billing: 'none', limitType: 'weekly', limitHours: 10 },
  { id: 'c2', name: 'Globale', color: '#299438', billing: 'none', limitType: 'global', limitHours: 100 },
  { id: 'c3', name: 'Libera', color: '#db4035', billing: 'none', limitType: 'none' },
  { id: 'c4', name: 'A ore', color: '#eb96eb', billing: 'hourly', rate: 50, limitType: 'none' },
];
const projects = [
  { id: 'p1', clientId: 'c1', name: 'Progetto uno', weeklyHours: 5 },
  { id: 'p2', clientId: 'c2', name: 'Progetto due', budgetHours: 40 },
  { id: 'p3', clientId: 'c3', name: 'Archiviato', budgetHours: 10, archived: true },
  { id: 'p4', clientId: 'c2', name: 'Chiuso', archived: true },
  { id: 'p5', clientId: 'c4', name: 'Pacchetto', budgetHours: 40 },
];

function renderPanoramica() {
  return render(
    <ProgressScreen clients={clients} projects={projects} recurring={[]} screen="progress"
      weekOffset={0} setWeekOffset={() => {}} />
  );
}

describe('ProgressScreen / Settimana: limiti e budget', () => {
  beforeEach(() => {
    const today = fmt(getToday());
    window.api = {
      getEntries: () => Promise.resolve([
        { id: 'e1', projectId: 'p1', date: today, hours: 12, slot: 'am' },
        { id: 'e2', projectId: 'p2', date: today, hours: 3, slot: 'am' },
      ]),
      getProjectTotals: () => Promise.resolve({ p1: 12, p2: 30, p4: 20, p5: 31 }),
      getProjectBillableTotals: () => Promise.resolve({ p1: 12, p2: 30, p4: 20, p5: 26 }),
      getWeekOverridesRange: () => Promise.resolve([]),
      getWeekAreaTargets: () => Promise.resolve([]),
      getWeekAreaStatuses: () => Promise.resolve([]),
      addWeekAreaTarget: () => Promise.resolve({}),
    };
  });

  test('Limiti della settimana mostra solo i tetti settimanali; i budget totali stanno in In prospettiva', async () => {
    const { findByText, getByText, queryByText } = renderPanoramica();

    const weekly = (await findByText('Limiti della settimana')).closest('div').parentElement;
    expect(queryByText('Budget totali')).not.toBeInTheDocument();
    // area con limite settimanale e progetto con ore settimanali
    expect(within(weekly).getByText('Settimanale')).toBeInTheDocument();
    expect(within(weekly).getByText('Progetto uno')).toBeInTheDocument();
    expect(within(weekly).queryByText('Progetto due')).not.toBeInTheDocument();
    expect(within(weekly).queryByText('Globale')).not.toBeInTheDocument();

    fireEvent.click(getByText('In prospettiva'));
    // il tetto globale d'area consuma anche le ore dei progetti archiviati: 30h + 20h
    expect((await findByText('Globale')).closest('div').parentElement).toHaveTextContent('consumato 50h su 100h');
    expect(getByText('Progetto due')).toBeInTheDocument();
    // un progetto archiviato è storia: il suo budget non è più una decisione
    expect(queryByText('Archiviato')).not.toBeInTheDocument();
  });

  test('Per area · obiettivo: colonne Obiettivo, Fatto, Rimasti e Scarto, niente verdetto sul piano', async () => {
    const { findByText } = renderPanoramica();

    const section = (await findByText('Per area · obiettivo')).closest('div').parentElement;
    for (const h of ['Obiettivo', 'Fatto', 'Rimasti', 'Scarto']) expect(within(section).getByText(h)).toBeInTheDocument();
    expect(within(section).queryByText('Previsto')).not.toBeInTheDocument();
    expect(within(section).queryByText('Piano')).not.toBeInTheDocument();
  });

  test('lavoro non pianificato: il fatto supera l\'obiettivo; un\'area chiusa a zero resta fuori', async () => {
    window.api.getWeekAreaStatuses = () => Promise.resolve([{ areaId: 'c3', status: 'closed' }]);
    const { findByLabelText, queryByLabelText, getByText } = renderPanoramica();

    // Settimanale: nessun template, 12h fatte oggi
    const input = await findByLabelText('Obiettivo Settimanale');
    await vi.waitFor(() => expect(input.closest('span').parentElement).toHaveTextContent('12h oltre'));
    expect(queryByLabelText('Obiettivo Libera')).not.toBeInTheDocument();
    // Carico: 15h fatte su 0h di obiettivo, scarto totale oltre
    expect(getByText('fatte su 0h di obiettivo')).toBeInTheDocument();
    expect(getByText('15h oltre')).toBeInTheDocument();
  });

  test('aggiorna le aree e gli avvisi mentre Andamento resta aperto', async () => {
    const recurring = [{ id: 'r1', clientId: 'c1', day: 0, slot: 'am', hours: 4, position: 0 }];
    const screen = externalRefreshTick => (
      <ProgressScreen clients={clients} projects={projects} recurring={recurring} screen="progress"
        weekOffset={0} setWeekOffset={() => {}} externalRefreshTick={externalRefreshTick} />
    );
    const warning = { name: 'Area chiusa questa settimana, con un obiettivo sopra lo zero' };
    let finishInitialRead;
    window.api.getWeekAreaStatuses = () => new Promise(resolve => { finishInitialRead = resolve; });
    const view = render(screen(0));
    expect(await view.findByLabelText('Obiettivo Libera')).toBeInTheDocument();
    expect(view.queryByRole('img', warning)).not.toBeInTheDocument();

    window.api.getWeekAreaStatuses = () => Promise.resolve([
      { areaId: 'c1', status: 'closed' }, { areaId: 'c3', status: 'closed' },
    ]);
    view.rerender(screen(1));
    await view.findByRole('img', warning);
    await act(async () => finishInitialRead([]));
    expect(view.getByRole('img', warning)).toBeInTheDocument();
    expect(view.queryByLabelText('Obiettivo Libera')).not.toBeInTheDocument();

    window.api.getWeekAreaStatuses = () => Promise.resolve([]);
    view.rerender(screen(2));
    expect(await view.findByLabelText('Obiettivo Libera')).toBeInTheDocument();
    expect(view.queryByRole('img', warning)).not.toBeInTheDocument();
  });

  test('uno scarto entro la tolleranza dei verdetti si legge "in pari", oltre no', async () => {
    // Libera: 4h di template su una settimana chiusa
    const lastWeek = fmt(addDays(getMondayOfWeek(getToday()), -7));
    const recurring = [{ id: 'r1', clientId: 'c3', day: 0, slot: 'am', hours: 4, position: 0 }];
    const rowWith = async hours => {
      window.api.getEntries = () => Promise.resolve([{ id: 'e1', projectId: 'p3', date: lastWeek, hours, slot: 'am' }]);
      const view = render(
        <ProgressScreen clients={clients} projects={projects} recurring={recurring} screen="progress"
          weekOffset={-1} setWeekOffset={() => {}} />
      );
      const row = (await view.findByLabelText('Obiettivo Libera')).closest('span').parentElement;
      return { row, view };
    };

    // 3h30m fatte: manca mezz'ora, sul confine della tolleranza
    const inside = await rowWith(3.5);
    await vi.waitFor(() => expect(inside.row).toHaveTextContent('in pari'));
    inside.view.unmount();

    // 3h fatte: manca 1h, oltre
    const outside = await rowWith(3);
    await vi.waitFor(() => expect(outside.row).toHaveTextContent('mancano 1h'));
  });

  test('ogni card mostra il residuo, o di quanto il tetto è superato', async () => {
    const { findByText } = renderPanoramica();

    const weekly = (await findByText('Limiti della settimana')).closest('div').parentElement;
    // Progetto uno: 12h su 5h settimanali
    expect(within(weekly).getByText('7h').previousSibling).toHaveTextContent('oltre di');
    // Settimanale: 12h su 10h, oltre già ora e quindi anche sul previsto
    expect(within(weekly).getByText('2h').previousSibling).toHaveTextContent('oltre di');
  });

  test('in un\'area a ore la card mostra il conteggio messo peggio, con entrambi nel tooltip', async () => {
    const today = fmt(getToday());
    window.api.getEntries = () => Promise.resolve([
      { id: 'e1', projectId: 'p6', date: today, hours: 8, billableHours: 6, slot: 'am' },
    ]);
    const hourly = { id: 'c5', name: 'Consulenza', color: '#b8255f', billing: 'hourly', rate: 50, limitType: 'weekly', limitHours: 10 };
    const { findByText } = render(
      <ProgressScreen clients={[hourly]} projects={[{ id: 'p6', clientId: 'c5', name: 'Supporto' }]} recurring={[]}
        screen="progress" weekOffset={0} setWeekOffset={() => {}} />
    );

    const card = (await findByText('Consulenza', { selector: 'span[style*="font-size: 13px"]' })).closest('div').parentElement.parentElement;
    // 8h lavorate contro 6h fatturabili: conta il conteggio messo peggio, ed è etichettato
    expect(card).toHaveTextContent('mancano2hlavorate');
    expect(card).toHaveTextContent('8h lavorate / 10h');
    expect(card).not.toHaveTextContent('fatt.');
    expect(within(card).getByTitle('Ore lavorate 8h · ore fatturabili 6h')).toBeInTheDocument();
    // la percentuale segue il conteggio messo peggio: 8h su 10h
    expect(card).toHaveTextContent('80%');
  });

  test('settimana futura: obiettivo dal template, tutti i blocchi rimasti, il ⚠ dei limiti sul previsto', async () => {
    // 2h al giorno su Settimanale (limite 10h): la settimana prossima arriva a 14h
    const recurring = Array.from({ length: 7 }, (_, day) => ({ id: `r${day}`, clientId: 'c1', day, slot: 'am', hours: 2, position: 0 }));
    window.api.getEntries = () => Promise.resolve([]);
    const { findByText, getByLabelText, getAllByTitle, getByRole } = render(
      <ProgressScreen clients={clients} projects={projects} recurring={recurring} screen="progress"
        weekOffset={1} setWeekOffset={() => {}} />
    );

    const weekly = (await findByText('Limiti della settimana')).closest('div').parentElement;
    const card = within(weekly).getByText('Settimanale').closest('div').parentElement.parentElement;
    expect(card).toHaveTextContent('mancano10h');
    expect(card).toHaveTextContent('previsto 14h');
    expect(getAllByTitle('Previsto 14h su 10h · Limite − Previsto -4h').length).toBeGreaterThanOrEqual(1);

    // obiettivo precompilato con il template (14h), sopra il limite: avviso, non blocco
    const input = getByLabelText('Obiettivo Settimanale');
    expect(input).toHaveValue('14h');
    expect(input).toHaveAttribute('title', 'Dal template: le ore della ricorrenza');
    expect(getByRole('img', { name: 'Obiettivo sopra il limite settimanale (10h)' })).toBeInTheDocument();
    const row = input.closest('span').parentElement;
    expect(row).toHaveTextContent('in pari');
    // carico: 0h fatte su 14h di obiettivo, 14h di blocchi rimasti
    expect(await findByText('fatte su 14h di obiettivo')).toBeInTheDocument();
  });

  test('settimana chiusa: nessun blocco rimasto, lo scarto sono le ore mancate', async () => {
    const monday = getMondayOfWeek(getToday());
    const lastWeek = fmt(addDays(monday, -7));
    const recurring = [{ id: 'r1', clientId: 'c3', day: 0, slot: 'am', hours: 4, position: 0 }];
    window.api.getEntries = () => Promise.resolve([{ id: 'e1', projectId: 'p3', date: lastWeek, hours: 1, slot: 'am' }]);
    const { findByLabelText, getAllByText } = render(
      <ProgressScreen clients={clients} projects={projects} recurring={recurring} screen="progress"
        weekOffset={-1} setWeekOffset={() => {}} />
    );

    const input = await findByLabelText('Obiettivo Libera');
    expect(input).toHaveValue('4h');
    // 1h su 4h, nessun blocco rimasto: mancano 3h
    expect(input.closest('span').parentElement).toHaveTextContent('mancano 3h');
    expect(getAllByText('mancano 3h').length).toBeGreaterThanOrEqual(1);
  });

  test('l\'obiettivo si cambia scrivendo un numero: salva solo se cambia, Esc annulla', async () => {
    const recurring = [{ id: 'r1', clientId: 'c3', day: 0, slot: 'am', hours: 4, position: 0 }];
    const saved = [];
    let rows = [];
    window.api.getEntries = () => Promise.resolve([]);
    window.api.getWeekAreaTargets = () => Promise.resolve(rows);
    window.api.addWeekAreaTarget = t => { saved.push(t); rows = [...rows, t]; return Promise.resolve(t); };
    window.api.getWeekAreaStatuses = () => Promise.resolve([{ areaId: 'c3', status: 'closed' }]);
    const { findByLabelText, findByRole } = render(
      <ProgressScreen clients={clients} projects={projects} recurring={recurring} screen="progress"
        weekOffset={1} setWeekOffset={() => {}} />
    );

    const input = await findByLabelText('Obiettivo Libera');
    // area chiusa con un obiettivo dal template: ⚠
    expect(await findByRole('img', { name: 'Area chiusa questa settimana, con un obiettivo sopra lo zero' })).toBeInTheDocument();

    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: '4h' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    fireEvent.blur(input);
    expect(saved).toHaveLength(0);

    fireEvent.change(input, { target: { value: '9' } });
    fireEvent.keyDown(input, { key: 'Escape' });
    fireEvent.blur(input);
    expect(saved).toHaveLength(0);
    expect(input).toHaveValue('4h');

    fireEvent.change(input, { target: { value: '6' } });
    fireEvent.blur(input);
    expect(saved).toEqual([{ weekKey: fmt(addDays(getMondayOfWeek(getToday()), 7)), areaId: 'c3', hours: 6 }]);
    // dopo il salvataggio l'obiettivo non viene più dal template, e lo scarto lo segue
    await findByLabelText('Obiettivo Libera');
    await vi.waitFor(() => expect(input).not.toHaveAttribute('title'));
    expect(input).toHaveValue('6h');
    expect(input.closest('span').parentElement).toHaveTextContent('mancano 2h');

    // un errore di salvataggio non lascia nel campo un valore che non c'è
    const realAdd = window.api.addWeekAreaTarget;
    const err = vi.spyOn(console, 'error').mockImplementation(() => {});
    window.api.addWeekAreaTarget = () => Promise.reject(new Error('db'));
    fireEvent.change(input, { target: { value: '7' } });
    fireEvent.blur(input);
    await vi.waitFor(() => expect(err).toHaveBeenCalled());
    await vi.waitFor(() => expect(input).toHaveValue('6h'));
    err.mockRestore();
    window.api.addWeekAreaTarget = realAdd;

    // un numero nudo sopra la soglia dei minuti resta in ore
    fireEvent.change(input, { target: { value: '12' } });
    fireEvent.blur(input);
    expect(saved[1].hours).toBe(12);

    // un valore illeggibile torna al precedente
    fireEvent.change(input, { target: { value: '-3' } });
    fireEvent.blur(input);
    expect(saved).toHaveLength(2);
  });

  test('le frecce spostano la settimana e Oggi torna a quella corrente', async () => {
    const moves = [];
    const setWeekOffset = f => moves.push(typeof f === 'function' ? f(1) : f);
    const { findByText, getByText } = render(
      <ProgressScreen clients={clients} projects={projects} recurring={[]} screen="progress"
        weekOffset={1} setWeekOffset={setWeekOffset} />
    );
    fireEvent.click(await findByText('‹'));
    fireEvent.click(getByText('›'));
    fireEvent.click(getByText('Oggi'));
    expect(moves).toEqual([0, 2, 0]);
  });

  test('le lenti sono pulsanti, con l\'aiuto raggiungibile a parte', async () => {
    const { findByRole, getByRole, findByText } = renderPanoramica();

    const trend = await findByRole('button', { name: 'Trend' });
    expect(getByRole('button', { name: 'Settimana' })).toHaveAttribute('aria-pressed', 'true');
    expect(getByRole('button', { name: /^Aiuto: Le ultime 8 settimane/ })).toBeInTheDocument();

    fireEvent.click(trend);
    expect(trend).toHaveAttribute('aria-pressed', 'true');
    expect(await findByText('Per area')).toBeInTheDocument();
  });

  test('In prospettiva legge un\'area a ore sul conteggio messo peggio e lo dichiara', async () => {
    const { findByText, getByText } = renderPanoramica();

    await findByText('Limiti della settimana');
    fireEvent.click(getByText('In prospettiva'));
    // Pacchetto: 31h lavorate contro 26h fatturabili, quindi il consumato è in ore lavorate
    const row = (await findByText('Pacchetto')).closest('div').parentElement;
    expect(row).toHaveTextContent('consumato 31h lavorate su 40h');
    expect(row).toHaveTextContent('restano 9h');
    // Progetto due è in un'area a corpo: nessuna etichetta
    expect(getByText('Progetto due').closest('div').parentElement).toHaveTextContent('consumato 30h su 40h');
  });

  test('In prospettiva: il riepilogo conta i tetti per fascia, con le parole delle card', async () => {
    // Progetto due oltre il budget: 45h su 40h. Gli altri tetti sono fermi o lontani.
    window.api.getProjectTotals = () => Promise.resolve({ p2: 45 });
    window.api.getProjectBillableTotals = () => Promise.resolve({ p2: 45 });
    window.api.getEntries = () => Promise.resolve([]);
    const { findByText, getByText } = renderPanoramica();

    await findByText('Limiti della settimana');
    fireEvent.click(getByText('In prospettiva'));
    expect(await findByText('1 già esaurito')).toBeInTheDocument();
    expect(getByText('Progetto due').closest('div').parentElement).toHaveTextContent('Tetto esaurito');
  });

  test('In prospettiva senza tetti cumulativi lo dice', async () => {
    const { findByText, getByText } = render(
      <ProgressScreen clients={[clients[2]]} projects={[]} recurring={[]} screen="progress"
        weekOffset={0} setWeekOffset={() => {}} />
    );

    fireEvent.click(await findByText('In prospettiva'));
    expect(getByText('Nessun tetto cumulativo')).toBeInTheDocument();
  });
});

describe('ProgressScreen / Trend: taratura del template', () => {
  // 4h a settimana per l'area c3, mai svolte: ogni settimana chiusa è sotto il piano
  const recurring = [{ id: 'r1', clientId: 'c3', day: 0, slot: 'am', hours: 4, position: 0 }];

  beforeEach(() => {
    window.api = {
      getEntries: () => Promise.resolve([]),
      getProjectTotals: () => Promise.resolve({}),
      getProjectBillableTotals: () => Promise.resolve({}),
      getWeekOverridesRange: () => Promise.resolve([]),
      getWeekAreaTargets: () => Promise.resolve([]),
      getWeekAreaStatuses: () => Promise.resolve([]),
      addWeekAreaTarget: () => Promise.resolve({}),
    };
  });

  const open = async (recurringRows = recurring) => {
    const view = render(
      <ProgressScreen clients={clients} projects={projects} recurring={recurringRows} screen="progress"
        weekOffset={0} setWeekOffset={() => {}} />
    );
    fireEvent.click(await view.findByText('Trend'));
    return view;
  };
  const pastMondays = n => Array.from({ length: n }, (_, k) => fmt(addDays(getMondayOfWeek(getToday()), -7 * (k + 1))));
  const pastDone = (hours, n = 8) => pastMondays(n).map((date, k) => ({ id: `e${k}`, projectId: 'p3', date, hours, slot: 'am' }));

  test('lunedì sempre sopra il template e fatto sotto: i due segnali, separati, con il valore da scrivere', async () => {
    // obiettivo del lunedì 8h in ogni settimana chiusa, template 4h, mai svolte
    window.api.getWeekAreaTargets = () => Promise.resolve([{ areaId: 'c3', hours: 8 }]);
    const { findByText, getByText } = await open();
    const card = (await findByText('Template')).parentElement.parentElement;

    expect(getByText('ultime 8 settimane chiuse')).toBeInTheDocument();
    expect(within(card).getByText(/^Obiettivo del lunedì sopra il template: in media 8h contro 4h · 8 settimane su 8/)).toBeInTheDocument();
    expect(within(card).getByText('Porta la ricorrenza da 4h a 8h')).toBeInTheDocument();
    expect(within(card).getByText(/^Fatto sotto l'obiettivo: in media .* su 8h · 8 settimane su 8/)).toBeInTheDocument();
  });

  test('solo esecuzione: senza obiettivi salvati il riferimento è il piano e il template non si tocca', async () => {
    const { findByText, getByText, queryByText } = await open();
    await findByText('Esecuzione');
    expect(queryByText('Template')).not.toBeInTheDocument();
    expect(getByText('Esecuzione')).toBeInTheDocument();
    expect(getByText('Non è il template: nessuna modifica alla ricorrenza')).toBeInTheDocument();
  });

  test('settimane passate senza obiettivo: conta il piano congelato di quella settimana, non il template di oggi', async () => {
    // 10h congelate ogni settimana, 10h svolte; il template di oggi è 4h (con 4h sarebbe "oltre")
    window.api.getEntries = () => Promise.resolve(pastDone(10));
    window.api.getWeekOverridesRange = () => Promise.resolve(pastMondays(8).map(weekKey => (
      { weekKey, dayIndex: 0, slot: 'am', blocks: [{ id: 'b', clientId: 'c3', hours: 10 }] })));
    const { findByText, queryByText } = await open();
    await findByText('Per area');
    expect(queryByText('Taratura del template')).not.toBeInTheDocument();
  });

  test('un\'area in linea con il piano non compare', async () => {
    window.api.getEntries = () => Promise.resolve(pastDone(4));
    const { findByText, queryByText } = await open();
    await findByText('Per area');
    expect(queryByText('Taratura del template')).not.toBeInTheDocument();
  });

  test('mini-grafici: piano di ogni settimana, glifo sulle chiuse, settimane oltre il limite', async () => {
    // Settimanale (limite 10h), 8h a settimana di piano; due delle sette settimane chiuse a 12h
    const weekly = [{ id: 'r1', clientId: 'c1', day: 0, slot: 'am', hours: 8, position: 0 }];
    const monday = getMondayOfWeek(getToday());
    const past = Array.from({ length: 7 }, (_, k) => ({
      id: `e${k}`, projectId: 'p1', date: fmt(addDays(monday, -7 * (k + 1))), hours: k < 2 ? 12 : 8, slot: 'am',
    }));
    // la settimana in corso, a zero, non deve far dire "sotto" al glifo
    window.api.getEntries = () => Promise.resolve(past);

    const { findByText, getByText } = render(
      <ProgressScreen clients={clients} projects={projects} recurring={weekly} screen="progress"
        weekOffset={0} setWeekOffset={() => {}} />
    );
    fireEvent.click(await findByText('Trend'));
    const card = getByText('Settimanale', { selector: 'span[style*="flex: 1"]' }).closest('div').parentElement;

    expect(within(card).getByText('2 su 7 oltre il limite di 10h')).toBeInTheDocument();
    expect(within(card).getByTitle('Limite settimanale 10h')).toBeInTheDocument();
    // 64h fatte su 56h di piano nelle chiuse: oltre il 10% e oltre mezz'ora
    expect(within(card).getByTitle('Sovraccarico · settimane chiuse')).toBeInTheDocument();
    // un segno di piano per ognuna delle 8 settimane
    expect(card.querySelectorAll('[data-plan-mark]')).toHaveLength(8);
  });
});

