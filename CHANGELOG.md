# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.16.1] - 2026-12-23

### Fixed
- Giorno: "Aggiorna" è disattivato nei giorni passati. Prima sostituiva i task Todoist salvati per quel giorno con i soli ancora aperti, e quelli completati sparivano. Vale anche per ieri, in Giorno e Settimana, se l'app resta aperta oltre mezzanotte.
- Settimana: l'ora accanto ad "Aggiorna" è quella dell'aggiornamento più vecchio fra oggi e i giorni futuri, e manca se un giorno non è mai stato aggiornato. Prima bastava aggiornare un solo giorno da Giorno per far sembrare fresca tutta la settimana.
- Aree: il messaggio quando un'area non si può eliminare dice di spostare i progetti con ore in un'altra area e segnala gli archiviati. Prima suggeriva di archiviarli, che non basta.
- Aree: eliminando un'area o un progetto le ore si ricontrollano al clic. Prima, con ore registrate a schermata aperta, l'area o il progetto sparivano dallo schermo senza essere eliminati.

## [0.16.0] - 2026-12-23

### Changed
- Il selettore del periodo sta nella barra in alto, accanto al titolo, ed è lo stesso in Settimana, Giorno, Andamento e Rendiconto: frecce e "Oggi" restano fermi, "Oggi" è sempre visibile e le date hanno un solo formato (`21–27 dicembre 2026`).
- Rendiconto: anche Mese / Trimestre / Date sta nella barra in alto; "Date" è il vecchio "Personalizzato".
- Registro: stile allineato alle altre schermate. Filtri su una riga con i totali a destra, tabella senza righe alternate e con le ore allineate a destra, icone al posto di "Modifica" ed "Elimina".
- Registro: il filtro progetti mostra solo quelli con ore nel periodo, raggruppati per area, e segnala gli archiviati. Prima li elencava tutti, con le aree mescolate.
- Guida: le schermate sono nell'ordine della barra laterale, e la regola per eliminare aree e progetti è quella vera. Il riquadro delle scorciatoie usa le stesse parole della Guida.

### Removed
- Giorno: il pannello "Blocchi pianificati senza azioni". I blocchi aperti in un'area sono normali, non qualcosa da segnalare; i mismatch veri restano. Con il pannello spariscono lo strumento MCP `day_ready_blocks`, `GET /day-ready-blocks` e i blocchi scoperti in `day_mismatches` e `/day/insights`.
- La CLI: il comando installabile `timebox` con il suo pulsante nelle Impostazioni, e quella per sviluppatori nel repository (`cli/index.js`). Restano il server MCP e l'API HTTP. Un comando `timebox` già installato non funziona più e si può cancellare.
- L'import dei task completati da Todoist: la schermata Import Todoist e i pulsanti "Importa completati" in Giorno e Settimana. Le ore già importate restano nelle registrazioni e la tabella resta nel database. Dalla sesta in poi le scorciatoie delle schermate scalano di uno: ⌘6 è Aree, ⌘9 è la Guida.
- Impostazioni → MCP: i pulsanti che configuravano Codex, Claude Code e Claude Desktop. Al loro posto c'è il testo da incollare nella configurazione del proprio agent. Le configurazioni già fatte continuano a funzionare.

### Fixed
- Giorno e Settimana: accanto ad "Aggiorna" c'è anche il giorno dell'ultima sincronizzazione Todoist, se non è di oggi.
- Andamento aggiorna la tabella "Per area · obiettivo" appena si cambia lo stato di un'area dalla barra laterale.
- La barra laterale si apre e si chiude con un solo pulsante, allineato ai controlli della finestra su macOS. Rimossi il logo, il nome Timebox e la scritta «CAPACITY».

## [0.15.1] - 2026-11-14

### Fixed
- Se una migrazione fallisce all'avvio, il database viene chiuso prima di mostrare l'errore, invece di restare aperto e bloccato. Su Windows il file aperto impediva anche i test di build: la 0.15.0 non era uscita per Windows per questo motivo.

## [0.15.0] - 2026-11-14

### Added
- `status` (HTTP, CLI e MCP): un avviso "a rischio" (`area-weekly-forecast`) per le aree con limite settimanale il cui Previsto (fatto più blocchi rimasti) supera il limite mentre il fatto ci sta ancora, come l'avviso di Settimana. Gli avvisi all'80% sul fatto restano com'erano. Se ore lavorate e fatturabili differiscono, l'etichetta dice quale conteggio è il peggiore.
- A ogni avvio, prima delle migrazioni, il database viene copiato in `backups/` accanto al file (ultime 3 copie). Se la copia fallisce, le migrazioni non partono e l'errore compare nella finestra di avvio.

### Changed
- Obiettivi: se il primo obiettivo di un'area in una settimana si salva dopo il lunedì, l'app scrive prima, con la data del lunedì, il valore che valeva fino a lì (il template), poi quello nuovo. La Taratura del template non segnala più un template sbagliato quando l'obiettivo cambia a metà settimana per un'urgenza.
- Settimana: tolto un calcolo del Δ sul piano che nessuna parte della schermata leggeva. Nessuna differenza visibile.

### Fixed
- Le migrazioni che aggiungono colonne ignorano solo l'errore "duplicate column name": ogni altro errore ferma l'avvio invece di sparire.

## [0.14.1] - 2026-11-06

### Fixed
- Windows: la Guida riconosce titoli e sezioni anche quando il file ha gli a capo di Windows. La 0.14.0 non era uscita per Windows per questo motivo.

## [0.14.0] - 2026-11-06

### Added
- Guida: nuova schermata in fondo alla sidebar, scritta in `docs/guida.md` e inclusa nell'app. Spiega i concetti e come si calcolano i numeri (template, override, piano, obiettivo del lunedì e finale, fatto, blocchi rimasti, scarto e tolleranza, limiti, stato dell'area, taratura del template, congelamento, capacità), una sezione per schermata e un glossario con le parole dell'interfaccia. I testi di aiuto rimandano alla Guida dove serve una spiegazione più lunga ("Vedi Guida → Scarto").
- Obiettivo settimanale per area. In Andamento → Settimana la tabella per area mostra obiettivo, fatto, blocchi rimasti e scarto (obiettivo − fatto − blocchi rimasti). L'obiettivo parte dalle ore del template dell'area e si cambia scrivendo un numero nella tabella; l'app tiene il primo valore della settimana e l'ultimo, e lo scarto si misura sull'ultimo. Un ⚠ segnala un obiettivo sopra il limite settimanale dell'area o un'area chiusa con un obiettivo sopra lo zero, senza bloccare.
- HTTP e MCP: `GET`/`POST /targets` e i tool `week_targets` e `set_week_target` leggono e scrivono obiettivo e scarto per area. `status` (HTTP, CLI e MCP) riporta in `gapAlerts` le aree con uno scarto oltre la tolleranza dei verdetti di Andamento (mezz'ora o il 10% dell'obiettivo, la più larga) e gli avvisi sull'obiettivo. Entro la stessa tolleranza la tabella scrive "in pari".
- Andamento → Trend: la card "Da decidere" diventa "Taratura del template", per area sulle ultime 8 settimane chiuse. Due segnali separati: l'obiettivo fissato il lunedì sta sopra o sotto il template quasi ogni settimana (il template è sbagliato, con il valore da scrivere), oppure il fatto sta sopra o sotto l'obiettivo finale (a derivare è l'esecuzione, non il template). "Quasi ogni settimana" vuol dire almeno tre su quattro, fuori tolleranza e nello stesso verso, con almeno 4 settimane utili. Indica il totale per area; la distribuzione nei giorni resta a mano in Ricorrenza.
- Ricorrenza: il riepilogo in fondo ha l'etichetta "Ore per area" accanto al totale della settimana.

### Changed
- Parole allineate al glossario della Guida: "ore lavorate" al posto di "tracciate" e "svolte" (selettori, tooltip, barre delle fasce), "fatto" e "piano" al posto di "svolto", "pianificato" e "capacità" nel grafico di Trend, "stime oltre il piano rimasto" al posto di "capacità oltre residuo" in Giorno. "Capacità" indica solo le ore per fascia delle Impostazioni, "ritmo" solo il ritmo misurato di In prospettiva.
- Giorno → Ore: il testo sotto le schede non parla più di "progetto e fascia" (le ore non hanno fascia) e il suggerimento per aggiungere un progetto indica il tasto Q, che è la scorciatoia che esiste.
- Obiettivo per area: una settimana passata senza obiettivo salvato si confronta col piano di quella settimana (i blocchi effettivi, snapshot compreso) e non più col template di oggi, in Andamento, nella CLI, in `status` e nei tool MCP. Settimana in corso e future leggono ancora il template.
- Andamento → Settimana: il verdetto per area sul Previsto contro il piano è sostituito dallo scarto sull'obiettivo. Spostare un blocco non cambia più il numero, compensare lo chiude, e togliere il blocco di oggi dopo averci lavorato dice che mancano ancora ore invece di "sovraccarico". Il Carico della settimana mostra le ore fatte sull'obiettivo totale, con blocchi rimasti e scarto; percentuale, glifo e Δ sulla capacità escono. I Limiti della settimana restano sul Previsto (fatto + blocchi rimasti).
- Giorno: tolti il gauge "Carico di oggi" e la card "Capacità libera della giornata". La capacità delle Impostazioni resta per le barre delle fasce.
- Giorno e MCP: nei "Blocchi pianificati senza azioni" di oggi non compaiono più le fasce già finite (mattina fino alle 13, pomeriggio fino alle 18). Giorni passati e futuri restano come prima.
- MCP: le descrizioni di `get_recurring`, `log_hours`, `day_ready_blocks` e `merge_project_entries` dicono quello che i tool fanno davvero: fasce `am|pm|sera`, ore fatturabili conservate se mancano, giorno scelto invece di oggi, regola del fatturato e import Todoist nell'unione.
- iPhone: i pulsanti −15m/+15m/+1h sono sostituiti da un menu nativo delle ore, che su iPhone si apre come ruota. Le ore vanno da 0h a 12h a passi di 15 minuti. Una riga per progetto.
- **Una sola registrazione per progetto e giorno.** Le ore registrate non hanno più una fascia (mattina, pomeriggio, sera): le fasce restano solo per i blocchi pianificati, che continuano a dare l'orario ai task Todoist. `plan_vs_tracked` dà ore pianificate e coperte per fascia e area, e il totale lavorato del giorno.
- Migrazione dei dati, all'avvio: le registrazioni dello stesso progetto nello stesso giorno diventano una. Le ore si sommano, le ore fatturabili pure (dove non c'è un override vale il lavorato), e la registrazione è fatturata solo se lo erano tutte. Gli import da Todoist restano collegati. Prima di toccare i dati l'app salva una copia completa del database accanto al file, `<nome>-before-entry-merge-<data e ora UTC>.db`; la copia si fa solo se c'è qualcosa da unire, quindi una volta sola. La colonna `slot` resta nel database, vuota, così una versione precedente riesce ancora ad aprire il file.
- Registro: spostare una registrazione in un giorno in cui il progetto ha già ore unisce le due, con le stesse regole.

### Removed
- La fascia delle ore registrate, ovunque: il tag e il popover delle fasce in Settimana, i selettori di fascia e il "+" in Giorno → Ore, la colonna Fascia in Registro e nella schermata degli import Todoist, il suffisso `+pom` nelle celle e nel quick log (⌘L), il menu della fascia sulla pagina iPhone. Dalle API: `PATCH /entries/:id`, `PUT /api/slot` (iPhone), il tool MCP `set_entry_slot`, il parametro `slot` di `POST /log`, `log_hours` e `timebox log --slot`, e con lui l'errore "Ambiguous slot". Via anche l'impostazione `slotsTrackedSince` e le ore "lavorate nella fascia" di `day_summary` e `plan_vs_tracked`. **Cambio incompatibile** per chi chiama queste API.
- Ricorrenza: la sezione "Override ripetuti" e il simbolo Δ nel testo introduttivo; la taratura del template in Andamento → Trend la sostituisce. Il badge "Δ template" di Settimana resta. I dati demo non creano più le settimane storiche pensate per quella sezione.
- Impostazioni → Database: il pulsante "Salva copia…". Copiava solo il file `.db`, senza le scritture recenti che con l'app aperta stanno ancora nel file `-wal`, quindi la copia poteva essere incompleta senza dirlo. Per un backup basta copiare il file del database con l'app chiusa: alla chiusura il `.db` contiene tutto.

### Fixed
- Settimana: i banner «Budget totale superato» e del limite settimanale non compaiono più per i progetti archiviati, come già in Andamento e nella CLI.
- Ricorrenza: la modifica del template non congela più la settimana in corso intera né le settimane future. Si congelano le settimane passate e, nella settimana in corso, solo i giorni prima di oggi. La cache Todoist non conta più come segno che una settimana è stata usata.
- `set_recurring_slot` e l'API `/recurring` congelano le settimane passate come la schermata Ricorrenza, e `set_recurring_slot` sostituisce la fascia in una sola operazione: se un blocco non è valido (area inesistente, fascia o giorno errati, ore non positive) non cancella più niente.
- Aree: un progetto con ore registrate non si elimina più. Al posto dell'eliminazione l'app propone di archiviarlo, e un'area che ha progetti con ore non si elimina finché quelle ore restano. Prima la conferma non diceva che le ore sarebbero sparite. La stessa regola vale per HTTP, MCP e IPC.
- Unione di progetti (`merge_project_entries`, `POST /projects/merge`): una entry unita risulta fatturata solo se lo erano tutte e due, e il registro degli import Todoist passa al progetto di destinazione. Prima ore mai fatturate potevano sparire dal Rendiconto, e un task importato tornava a sembrare nuovo e veniva aggiunto una seconda volta.
- Import dei completati Todoist: le ore aggiunte a una entry già fatturata la rimettono tra quelle da fatturare, invece di finire fatturate senza esserlo. Cambiare solo titolo o nota di un import non tocca la entry.
- Annullare un import Todoist non lascia più le ore fatturabili sopra quelle lavorate, quando l'override era una riduzione. Un override sopra le lavorate, come un minimo o un arrotondamento, resta com'è.
- `log_hours`, `POST /log` e `timebox log`: un testo che non è un'ora valida dà errore invece di cancellare la entry. Accettano `2h 30m`, rifiutano ore negative o sopra 24 e date che non esistono. Un numero senza unità sono ore.
- API HTTP: fasce, giorni, ore e date non validi su `/overrides`, `/recurring`, `/today` e sugli altri endpoint del giorno rispondono 400 invece di finire nel database.
- Eliminare un'area toglie i suoi blocchi dagli override delle settimane. Prima CLI e MCP li mostravano come area "?" e li contavano nella capacità pianificata.
- Andamento: un'area a ore senza tariffa conta le sue ore in "Fatturabile a consumo", con valore 0 €, come già in Rendiconto. Prima spariva.
- Settimana: il riepilogo conta le ore fino a oggi, come Andamento, e le due schermate danno lo stesso numero. Le ore datate nei giorni successivi compaiono su una riga a parte, "+ 1h 30m datate nei prossimi giorni".
- Dati demo: le date della cache Todoist sono in ora locale. Subito dopo mezzanotte non slittano più al giorno prima.
- Andamento → Per area: il titolo della sezione torna a tutta larghezza come quello delle altre, e non ripete più "piano · fatto" sopra le colonne che lo dicono già.

## [0.13.1] - 2026-10-24

### Changed
- Giorno → Ore: fascia e "+" stanno sulla seconda riga, accanto all'area, e il nome del progetto torna leggibile per intero. Il "+" è un quadrato senza freccia, e la riga aggiunta si apre già pronta per scrivere le ore.
- Andamento → Carico della settimana: percentuale, glifo, stato e Δ stanno sulla riga del Previsto (o della settimana chiusa), non più accanto alle ore fatte, a cui non si riferivano. Il Δ compare una volta sola.
- Andamento → Limiti della settimana: ogni card mostra un conteggio solo, quello messo peggio, con ore lavorate e fatturabili nel tooltip. La barra ha la stessa lunghezza in tutte le card.
- Andamento → Per area: la tabella ha una larghezza massima, così i numeri restano vicini ai nomi.

## [0.13.0] - 2026-10-24

### Added
- Giorno → Ore: accanto al selettore di fascia c'è un "+" che aggiunge una riga in una fascia dove il progetto non ha ancora ore, anche su un giorno passato. Prima, con ore già registrate in una fascia, non c'era modo di aggiungerne in un'altra.
- Settimana: un avviso quando il piano porta un'area oltre il suo limite settimanale, mentre le ore fatte ci stanno ancora. Prima l'avviso arrivava solo a limite già superato.
- Andamento → Trend: nei mini-grafici delle aree con limite settimanale c'è la linea del limite, con quante settimane chiuse ci sono finite oltre.

### Changed
- Ricorrenza → Override ripetuti: compaiono solo gli scarti che superano la tolleranza dei glifi di Andamento (mezz'ora o 10% del template, la più larga delle due), e l'elenco parte dallo scarto più grande invece che dal giorno. Sulle ultime 8 settimane reali le righe passano da 22 a 10. Il giorno ora sta nella riga ("Mar · Mattina · Area") al posto delle intestazioni per giorno.
- Andamento → Settimana risponde a "dove arrivo a fine settimana, e sto nei limiti?". Percentuale, glifo e stato del carico, il verdetto per area e il ⚠ dei limiti settimanali si leggono sul Previsto: ore fatte fino a ieri, più per oggi e i giorni successivi il piano (o le ore già registrate, se sono di più). A settimana chiusa il Previsto coincide con il fatto, quindi le settimane passate si leggono come prima. Il 15/10 un'area risultava sotto il piano mentre andava 2h oltre il suo limite.
- Andamento → Settimana: tolta la proiezione "a ritmo", che contava il weekend e ignorava il piano. Per area restano Piano, Fatto e Previsto; Extra, Δ e la colonna Limite escono (lo scarto è nell'aiuto del glifo, i limiti hanno la loro sezione). La proiezione del fatturabile a consumo è il fatto più il piano fatturabile che resta.
- Andamento: i Budget totali escono dalla lente Settimana e restano in In prospettiva, che mostra gli stessi tetti.
- Andamento → Trend: nei mini-grafici il segno del piano è quello di ciascuna settimana, non della settimana selezionata, e il glifo si calcola solo sulle settimane chiuse.

### Fixed
- `set_week_override` (`POST /overrides`) accettava un `clientId` che non corrisponde a nessuna area, per esempio il nome al posto dell'id, e salvava un blocco che poi compariva come area "?". Ora risponde con un errore. `get_week_overrides` mostra un id sconosciuto come `? (id)` invece di ripeterlo come se fosse il nome.
- Andamento → Da decidere: l'azione "Porta la ricorrenza da 16h a ~4h 30m" si leggeva come "a −4h 30m" per via della tilde. Ora dice "da 16h a 4h 30m": il valore è già arrotondato al quarto d'ora ed è quello da scrivere nella ricorrenza.

## [0.12.0] - 2026-10-18

### Added
- Fascia delle ore lavorate: ogni registrazione ha la sua fascia (Mattina, Pomeriggio, Sera), assegnata in automatico. Nel Registro la colonna Fascia si corregge da Modifica; in Giorno → Ore c'è una riga per ogni fascia in cui il progetto ha ore, con un selettore per correggerla; spostando un'entry in una fascia dove il progetto ha già ore, le due si sommano.
- MCP e API HTTP: `entries`, `today` e `week` mostrano la fascia e l'id di ogni entry, `day_summary` aggiunge le ore lavorate in ciascuna fascia accanto al riempimento dei blocchi. Il nuovo tool `set_entry_slot` (`PATCH /entries/:id`) corregge la fascia di un'entry.
- MCP e API HTTP: il nuovo tool `plan_vs_tracked` (`GET /plan-vs-tracked`) confronta piano e giornata reale per giorno, fascia e area su un intervallo di date, con le ore extra e i totali. Le fasce contano dal giorno in cui questa versione apre il database la prima volta; i giorni precedenti sono segnalati e restano fuori dai totali.

### Changed
- Settimana: una cella con ore su più fasce è in sola lettura, e la modifica si fa da Giorno.
- `log_hours` e `POST /log` senza fascia, su un progetto che quel giorno ha ore in più fasce, restituiscono un errore che chiede la fascia. La pagina iPhone in quel caso non salva e rimanda a Giorno.
- Registrazione rapida (⌘L): le ore vanno nella fascia dell'ora corrente, invece di sommarsi all'entry del progetto già presente in un'altra fascia.

### Fixed
- `log_hours` su un giorno passato usava la fascia dell'ora corrente, e accanto all'entry esistente ne creava una seconda invece di sostituirla. Ora sostituisce l'entry del progetto e, per un'entry nuova, usa la prima fascia pianificata per l'area.
- Import Todoist: un task con scadenza senza orario finiva sempre in Mattina, ora segue il piano del giorno. Un task completato senza scadenza non finiva mai in Sera.

## [0.11.0] - 2026-10-15

### Added
- Prezzo a corpo sul progetto: in Aree, accanto al budget, si scrive il prezzo in euro di un progetto venduto a corpo. Quando il progetto ha ore lavorate, accanto compare la tariffa effettiva (prezzo diviso ore lavorate finora). Il campo si legge e si modifica anche dall'MCP (`create_project`, `update_project`, `projects`) e dall'API HTTP (`fixedPrice`).
- Ore dall'iPhone: in cima alla pagina c'è il piano del giorno, in sola lettura. Per ogni fascia elenca le aree pianificate con le ore già coperte su quelle previste.

### Changed
- Le fasce si chiamano Mattina, Pomeriggio e Sera in tutta l'app. Prima Giorno, Import Todoist, Impostazioni e i blocchi extra mostravano AM, PM e SERA. Nei badge stretti si usano Mat, Pom e Sera.

### Fixed
- Ricorrenza · Override ripetuti: lo scarto medio si arrotonda al quarto d'ora, cioè al passo con cui "Applica" scrive il template. Le righe da pochi minuti (es. 1h 28m contro 1h 30m) non compaiono più, perché applicarle non cambiava nulla.
- Ore dall'iPhone: nell'app aggiunta alla Home la prima riga in alto poteva risultare sfocata sotto la status bar. Ora la pagina parte più in basso.

## [0.10.1] - 2026-10-09

### Changed
- Testi: nessun testo dell'app è più sotto gli 11px. Prima lo erano circa metà dei testi di Giorno e Ricorrenza e il 40% di quelli di Settimana.
- Nome dell'area: dove è scritto nel colore dell'area (blocchi di Settimana e Ricorrenza, colonna dei totali, ore del timesheet) il colore è scurito nel tema chiaro e schiarito in quello scuro, così anche rosa e giallo si leggono. Bordi, pallini e barre restano nel colore pieno.
- Settimana e Ricorrenza: nei blocchi da un'ora in su il nome dell'area va a capo su due righe invece di troncarsi. In Settimana lo stato dell'area e le tacche di limite stanno accanto alla barra, e lasciano al nome tutta la larghezza. Anche i nomi dei progetti nel timesheet e le etichette delle righe vanno a capo.
- Barra laterale, stato delle aree: lo stato scelto ha un riquadro e gli altri due sono attenuati; sopra i pallini una riga dice cosa significano (attiva, minima, chiusa). Il titolo è "Aree · settimana".
- Andamento · Settimana · Per area: sotto il titolo una riga spiega i glifi del verdetto (sotto il piano, in linea, sopra, scarto marcato).

### Fixed
- Settimana: nei blocchi da 30 minuti con ore registrate la scritta "0h 30m / 0h 30m" usciva dal blocco e finiva sulla colonna accanto. Ora il blocco mostra le ore lavorate, e il pianificato si legge passandoci sopra. Negli altri blocchi, se "/ pianificato" non entra, sparisce intero invece di tagliarsi.
- Settimana: nella colonna dei totali "/ 0h 30m" non viene più tagliato a destra, va a capo.
- Ricorrenza: l'etichetta "Pomeriggio" non finisce più sopra la prima colonna.
- Ore dall'iPhone: aggiunta alla Home, la pagina ha l'icona di Timebox al posto di una "T" generica. Chi l'ha già aggiunta deve toglierla e aggiungerla di nuovo.

## [0.10.0] - 2026-10-08

### Added
- Ore dall'iPhone (solo macOS): una pagina per registrare e correggere le ore lavorate di una giornata, servita dal Mac sulla rete locale. Si accende con l'interruttore "iPhone" nella barra in alto, sempre visibile, o in Impostazioni → iPhone, dove si trova anche il link da aprire sull'iPhone e aggiungere alla Home. Modifica solo le ore lavorate, a passi di 15 minuti; ore fatturabili e stato "fatturato" non si toccano. **Finché è accesa, la pagina è raggiungibile da qualunque rete a cui il Mac è collegato**: va spenta prima di portarlo altrove. Il link contiene un token e il traffico non è cifrato: i dettagli sono in `SECURITY.md`.
- MCP, CLI e API HTTP: le singole registrazioni del Registro si leggono in un intervallo di date, con filtro per area e per progetto e i totali per area e per progetto (tool MCP `entries`, `timebox entries --from`, `GET /entries`). Prima il dettaglio più fine era un giorno alla volta.

### Changed
- Il pacchetto dell'app è più leggero di circa 24 MB: contiene solo il binario del database della propria piattaforma, non più quelli di tutte e otto, e non i sorgenti di SQLite.
- Electron passa dalla 31 alla 44, con un Chromium aggiornato, e better-sqlite3 dalla 12 alla 13. **Requisiti**: Electron 44 non gira più su macOS 12 e precedenti (serve macOS 13), né su Windows a 32 bit.
- La fascia (mattina, pomeriggio, sera) vale solo per la pianificazione. Le ore registrate non sono più attribuite alla fascia dell'entry, che non si può scegliere: le ore di un'area si distribuiscono sui suoi blocchi del giorno in ordine, e quelle oltre il piano sono extra. Cambiano di conseguenza la barra di capacità di ogni fascia in Settimana e Giorno e i pannelli di Giorno (capacità libera, blocchi senza azioni, mismatch): una giornata registrata in un'unica voce non lascia più i blocchi del pomeriggio scoperti. Il Rendiconto non mostra più la fascia accanto a ogni registrazione.
- CLI, MCP e API HTTP: `today` elenca le registrazioni del giorno in un'unica lista, senza dividerle per fascia (`GET /today` restituisce `entries` al posto di `slots`, `amTotal` e simili). `day_summary` riporta per ogni fascia le ore dei blocchi coperte dal registrato e le registrazioni a parte, sulla giornata (`trackedEntries` passa dalle fasce alla radice della risposta). `timebox week` perde le colonne AM e PM, che erano sempre a zero.
- Formato delle ore: uno solo in tutta l'app, "1h 30m". Prima ce n'erano tre: "1:30" nelle griglie di Settimana e Giorno e in Import Todoist, "1.5h" in Ricorrenza, "1h 30m" altrove. Anche i campi si aprono su quel formato. Digitando restano valide le scorciatoie "1:30", "1,5" e "90" (minuti, oltre la soglia configurata).
- Ricorrenza: il testo in testa alla pagina spiega la schermata senza la nota di sviluppo sul "nuovo sistema di segnali".
- Registro: le date sono scritte "mer 7 ott 2026" come nel resto dell'app. L'icona di avviso compare solo sulla conferma di eliminazione, non su ogni riga.
- Settimana: il badge delle divergenze dal template dice "2 slot su 21 modificati" al posto di "2/21". Il nome dell'area di un blocco stretto si legge per intero passandoci sopra, anche in Ricorrenza.
- Import Todoist e Aree: i pulsanti a icona e i campi "h" e "h/s" dei progetti hanno un'etichetta per gli screen reader.
- Rendiconto: in un periodo senza registrazioni nelle aree a ore i tre riquadri a "0h" non compaiono. Restano il messaggio e la riga delle aree a corpo.
- Import Todoist: il titolo della schermata non è più ripetuto sotto la barra in alto.
- Andamento · Trend · Da decidere: card ridisegnata. Il verdetto è scritto ("Sotto il piano", "Molto oltre il piano") al posto del triangolo, la media svolta è in evidenza con una barra sul pianificato e la percentuale, e una barretta per settimana mostra la distribuzione senza passare dal tooltip. La settimana peggiore porta la data. In fondo c'è cosa fare, con il valore già pronto: "Porta la ricorrenza da 16h a ~4h 30m". Vale anche per le aree oltre il piano, che prima rimandavano a Settimana.
- Limiti e budget delle aree a ore: si misurano sia sulle ore lavorate sia sulle ore fatturabili. Quando i due conteggi divergono, le card di Andamento li mostrano entrambi con la loro etichetta ("fatt." e "lavorate"); barra, percentuale e avvisi seguono il conteggio messo peggio e dicono quale. Vale anche per i banner e i contatori di Settimana, le tacche sui blocchi in Settimana e Giorno, Andamento · In prospettiva e gli avvisi di `status` in CLI e MCP. Nelle aree a corpo o senza compenso non cambia nulla: contano le ore lavorate.
- Andamento · Settimana: le card di "Limiti della settimana" e "Budget totali" mostrano in evidenza le ore che mancano al tetto, o di quanto è stato superato. Le ore fatte sul limite restano sotto, e la barra è più corta.
- Rendiconto: mostra solo le aree con compenso a ore, le uniche in cui le ore si fatturano. Le aree a corpo non hanno più una sezione con registrazioni da segnare: compaiono in fondo, su una riga, con le ore lavorate nel periodo.

### Fixed
- CLI: `timebox projects` mostra di nuovo il nome e le ore di ogni progetto. Le due colonne uscivano vuote e a 0h, perché la tabella leggeva campi che l'API non restituisce. Nelle aree a ore riporta anche le fatturabili quando divergono dalle lavorate.
- Tastiera: in Settimana e in Giorno le celle delle ore si raggiungono con Tab e si aprono con Invio o con la barra spaziatrice; Esc annulla e lascia il focus sulla cella. I selettori di Settimana (Completa/Compatta/Nascosta, Progetti lavorati/Tutti i progetti, Ore tracciate/Ore fatturabili), le tre lenti di Andamento e l'elenco delle aree in Aree sono raggiungibili con Tab e si attivano con Invio. Gli aiuti "?" e il dettaglio settimanale di "Da decidere" si aprono anche col focus, in un riquadro al posto del tooltip nativo che compariva solo col mouse.
- Tutte le schermate: i testi grigi (etichette, valori secondari, voci di menu non attive, descrizioni) sono più scuri nel tema chiaro e più chiari in quello scuro, e ora rispettano il contrasto minimo di leggibilità (4,5:1) sui fondi dell'app. Nel tema chiaro tre testi su quattro erano sotto quella soglia.
- Andamento: il "?" dentro la scheda attiva segue il colore del testo della scheda. Nel tema scuro era quasi invisibile.
- Settimana, Giorno, Registro: il badge €, le ore fatturabili e lo stato "fatturato" compaiono solo nelle aree con compenso a ore. Nelle aree a corpo non c'è niente da fatturare a ore, e quei controlli erano rumore. Anche CLI e MCP contano come fatturabili solo le ore delle aree a ore, e `log_hours` ignora le ore fatturabili altrove. I valori già salvati su un'area a corpo o senza compenso restano nel database, nascosti: modificare la registrazione non li cancella più, quindi tornano com'erano se l'area ridiventa a ore.
- Giorno: le tacche di limite sui blocchi considerano anche il limite settimanale dei progetti, come in Settimana. Prima guardavano solo il budget totale.
- Andamento: zero ore su un piano non risultano più "in linea". Un piano da mezz'ora saltato rientrava sempre nella tolleranza di 30 minuti, e in "Da decidere" l'area compariva sotto il piano con "0 settimane sotto · picco 0h".
- Andamento · Trend · Da decidere: quando nessuna settimana è fuori soglia da sola la card lo dice, senza un conteggio a zero. Il picco in eccesso porta il segno +. Il sottotitolo non promette più 8 settimane chiuse: guardando la settimana in corso sono al massimo 7, e ogni card dice su quante è calcolata.
- Andamento: i tooltip di "Carico della settimana" e "Da decidere" riportano la tolleranza usata davvero dal calcolo (±10% o ±30 minuti), non più "sotto 0,85×".
- Giorno · Mismatch dopo sync: un gruppo con più di quattro task dichiara quanti non sono mostrati. Prima l'intestazione ne contava cinque e le righe erano quattro.
- Andamento · In prospettiva: il riepilogo in alto conta i tetti per fascia con le stesse parole delle card ("1 entro 2 settimane"), invece di un unico "da decidere entro 4 settimane" che sembrava contraddire la card. Un tetto il cui residuo è sotto il ritmo di una settimana ha la sua fascia, "Esaurito entro una settimana".
- Giorno · Blocchi pianificati senza azioni: con più di otto blocchi il pannello dichiara quanti non sono mostrati. Prima sparivano senza avviso, mentre il totale in alto li contava tutti.
- Registro: "entries" e "n/a" sono in italiano.
- Oggi · Mismatch dopo sync: lo sforo "Oltre blocco" di un task non include più quello dei task precedenti dello stesso blocco. Un task da mezz'ora poteva risultare oltre di più di un'ora, e le ore "disponibili" apparivano negative.

## [0.9.14] - 2026-10-01

### Added
- Settimana, Ricorrenza: accanto ai glifi delle aree al minimo e chiuse compare anche quello dell'area attiva, così ogni area mostra il suo stato.
- Andamento · Settimana: i limiti di ore delle aree compaiono insieme a quelli dei progetti, e il consuntivo per area ha una colonna "Limite" per le aree con un tetto settimanale, con un avviso quando è superato.
- Sync Todoist · Importa progetti: dopo l'import compare l'elenco dei progetti Timebox attivi il cui nome non è più tra i progetti Todoist (archiviato, cancellato o rinominato lì). Prima nessun segnale distingueva un progetto ancora vivo in Todoist da uno sparito.

### Changed
- Andamento · Settimana: "Budget progetti" è diviso in "Limiti della settimana" e "Budget totali". Il sottotitolo "indipendente dal periodo" valeva solo per il budget totale, mentre il limite settimanale cambia con la settimana selezionata. Ogni card mostra ora una sola barra.
- Tooltip "?": i testi che elencavano colonne, indicatori o verdetti in un'unica frase sono scritti con una voce per riga.

### Fixed
- Settimana: l'altezza dei blocchi segue la stessa scala di Ricorrenza (proporzionale alle ore, con pavimento a 0,5h). Prima tutto ciò che stava sotto 1,5h aveva la stessa altezza. Nei blocchi bassi la durata passa accanto al nome.
- Sync Todoist: la lista dei progetti Todoist veniva letta in una sola pagina da 200 risultati invece di scorrere tutte le pagine come già avviene per i task; oltre quella soglia i progetti mancanti nella risposta finivano trattati come non più esistenti su Todoist.

## [0.9.13] - 2026-09-17

### Changed
- Ricorrenza: l'altezza dei blocchi nel template è ora proporzionale alle ore, con un pavimento pari al valore minimo possibile (0,5h) invece di una costante fissa che schiacciava tutti i valori piccoli alla stessa altezza. Migliorato anche il contrasto dell'etichetta ore sul blocco.
- Ricorrenza: la lista degli override ripetuti parte chiusa invece che espansa, per lasciare subito visibile il template.

### Fixed
- Ricorrenza · Override ripetuti: la colonna "Effettivo" mediava lo scostamento solo sulle settimane divergenti invece che sull'intera finestra di 8 settimane osservate, gonfiando lo scarto mostrato. Lo stesso numero è anche quello che il pulsante "Applica" scrive nel nuovo template ricorrente, quindi il fix cambia anche il valore proposto lì, rendendolo più aderente al comportamento reale.

## [0.9.12] - 2026-09-17

### Changed
- Sync Todoist: l'import automatico dei progetti non crea più un progetto Timebox per l'Inbox né per un progetto Todoist che ha figli — erano contenitori organizzativi, mai lavoro su cui loggare ore.
- Meter budget: la scala di allerta (50/80/100%) è ora la stessa in Settimana, Dashboard e nel pannello di pianificazione, che prima usavano soglie diverse fra loro (una anche su base 0–100 invece che 0–1). In Dashboard il meter compare già dal primo livello, non solo dal secondo.

### Fixed
- Sync Todoist: se la chiamata REST ai progetti o alla lista dei task aperti falliva, la sincronizzazione proseguiva con dati vuoti invece di segnalare l'errore — la giornata si riempiva di task "non mappati" che in realtà erano a posto. Ora la sync torna un errore esplicito, mostrato con un avviso invece che in silenzio.
- Pianificazione · Giorno e Settimana: il tratteggio che segnala uno slot come possibile destinazione di un blocco trascinato poteva restare acceso dopo il rilascio, quando il drop veniva assorbito da un riordino interno allo stesso slot o cadeva fuori da ogni zona valida.

## [0.9.11] - 2026-09-15

### Added
- MCP: nuovo tool `update_area` per rinominare un'area e/o cambiarne il colore (palette Todoist, per chiave o hex). `PATCH /areas/:id` accetta ora anche `color`; `rename_area` resta invariato per compatibilità.

### Changed
- Sync Todoist: un progetto Todoist nuovo viene importato automaticamente durante la sincronizzazione, invece di restare non mappato finché non si passa da Impostazioni → Importa progetti. Il progetto Timebox creato per un'area senza corrispondenza per nome finisce ora nell'area di lavoro reale che condivide il colore Todoist del progetto, quando ce n'è esattamente una: eredita così ore pianificate e tetti invece di finire in un'area generica "Todoist - <Colore>" che il template ricorrente non copre. Con più aree dello stesso colore, o nessuna, resta il comportamento attuale.

### Fixed
- Pianificazione: il campo ore di un blocco ricorrente ignorava la soglia ore/minuti e non capiva i due punti, a differenza di tutti gli altri campi ore. Con la soglia a 9, scrivere `90` creava un blocco da 90 ore invece che da un'ora e mezza, e `1:30` veniva scartato in silenzio lasciando il blocco come era.
- Sync Todoist: un task il cui progetto Todoist non ha un progetto Timebox con lo stesso nome veniva scartato in silenzio. Ora resta visibile come non mappato nel pannello "Mismatch dopo sync" e nel tool `day_mismatches`, invece di sparire senza traccia.
- Pianificazione · Ricorrenza: "Override ripetuti" e Andamento · Da decidere contavano settimane fantasma. Alcune settimane in `week_overrides` erano salvate con la chiave di domenica invece che di lunedì (probabile scarto UTC su una scrittura fatta a mezzanotte locale), e ogni modifica al template ne rimaterializzava una nuova serie. Le righe di domenica orfane vengono riportate sotto la chiave di lunedì corretta, quelle duplicate di una riga di lunedì già esistente vengono scartate, e il congelamento delle settimane passate non genera più serie non-lunedì.
- L'overlay `?` non elencava il meter budget (le tre barrette crescenti di Settimana, Andamento e Panoramica) né il tratteggio "oltre soglia / oltre piano". Restavano segnali da indovinare, come tutti gli altri prima di essere aggiunti alla legenda.

## [0.9.10] - 2026-09-08

### Fixed
- Andamento · Settimana: la sezione "Budget progetti" elencava anche i progetti archiviati, mentre la lente "In prospettiva" già li escludeva. Il budget di un progetto chiuso è storia, non una decisione aperta: con gli anni la sezione diventava un elenco di archiviati con in mezzo i pochi attivi.
- Import Todoist: la select per riassegnare un task importato proponeva i progetti archiviati. Ora offre solo gli attivi; se il task è già assegnato a un archiviato, quello resta in lista per non perdere il valore corrente.
- Ricerca rapida (⌘L): un numero nudo dopo il `+` veniva letto come minuti sopra 4 invece che sopra la soglia configurata in Impostazioni. Con la soglia a 9, `INVALSI+8` sommava 8 minuti al posto di 8 ore.

## [0.9.9] - 2026-09-05

### Added
- Aree: toggle "Mostra archiviati" sopra l'elenco progetti di un'area, nascosti di default. Con più progetti chiusi nel tempo la lista diventava un cimitero in cui i progetti attivi si perdevano tra quelli archiviati.

### Fixed
- Un'area senza override per la settimana risultava sempre "attiva", ignorando il suo `defaultStatus` (minima/chiusa). Il calcolo ricadeva su un fallback fisso invece che sul default dell'area. Riguardava MCP e CLI (`week`, `day_summary`) e il pannello "Stato aree · settimana" nella barra laterale della Settimana, che mostrava uno stato diverso da quello della griglia accanto.

## [0.9.8] - 2026-08-07

### Added
- Impostazioni · Pianificazione: la soglia oltre cui un numero senza due punti digitato in un campo ore viene letto come minuti è configurabile fra 1 e 24, con default 9. Prima era fissa a 12, quindi chi non la configura vede cambiare l'interpretazione di "10", "11" e "12", che ora sono minuti. Serve perché la soglia giusta dipende da come si registra: chi lavora a blocchi lunghi vuole poter scrivere "14" e ottenere 14 ore, chi registra sempre in minuti la vuole bassa. Scrivere "1:30" resta sempre esplicito e non passa dalla soglia.
- Interfaccia: l'overlay `?` contiene ora anche una legenda dei glifi di segnale (in linea, sopra/sotto con il doppio glifo per lo scarto marcato, nessun verdetto, divergenza dal template, ore da fatturare/fatturate, stato dell'area). Il colore non distingue sopra e sotto per scelta, quindi senza legenda i glifi restavano da indovinare. L'overlay si apre anche cliccando un `?` in topbar, dopo la data corrente.
- Giorno: i pannelli "Blocchi pianificati senza azioni" e "Mismatch dopo sync" hanno un `?` che spiega cosa mostrano; per i mismatch, i quattro gruppi (non mappati, fuori pianificazione, oltre blocco, capacità oltre residuo) sono descritti uno per uno.
- MCP: `merge_project_entries` accetta `deleteSource`. Il default resta `true`, quindi il comportamento non cambia, ma con `false` le ore si consolidano nel progetto destinatario lasciando in piedi il sorgente a 0h, da archiviare separatamente con `update_project`. Il tool sovrapponeva due esigenze diverse: consolidare un progetto chiuso, dove l'eliminazione è corretta, e accorpare il tracking conservando traccia dei progetti originali, che prima costringeva a rinunciare al merge. La descrizione del tool esplicita ora che l'eliminazione non è reversibile.
- Andamento · Da decidere: ogni card riporta la distribuzione dello scarto ("8 settimane sotto · picco -4h") e, in tooltip, il dettaglio svolto/pianificato settimana per settimana con le settimane fuori piano marcate. La media da sola non distingue un ritmo da un episodio — lo stesso -9h medio può essere otto settimane fiacche o una sola saltata — e le due cose portano a decisioni opposte.

### Changed
- Andamento · In prospettiva: la lente risponde a "fra quanto esaurisco i tetti" invece di proiettare il ritmo template su 2 o 4 settimane. Copre i tetti **cumulativi** — budget totale dei progetti e limite globale delle aree — mostrando consumato, ore residue e la fascia di esaurimento (entro 2, 4, 8 settimane, oltre), sul ritmo **misurato** nelle ultime 4 settimane chiuse. La proiezione precedente non portava informazione: con un tetto settimanale il rapporto proiettato/tetto è invariante rispetto all'orizzonte (ritmo × N contro limite × N), quindi il selettore 2/4 settimane non cambiava nulla; e il ritmo template sovrastima quello reale (INVALSI: 14,25h/sett a fronte di ~10,6 tracciate) oltre a non esistere affatto sui progetti, che `recurring` non mappa. I tetti settimanali non compaiono più in questa lente: azzerandosi ogni settimana non li si raggiunge mai, e il loro margine si legge in Settimana. I due KPI in testa diventano "Ore residue sui tetti" e "Valore residuo fatturabile", al posto di Carico e Valore proiettati.
- Il database predefinito viene creato in `Documenti/Timebox/timebox.db` invece che nella cartella dati dell'applicazione. Il database è dato dell'utente e deve stare dove arrivano i suoi backup: la cartella dati non è backuppata e viene rimossa alla disinstallazione o al reset dell'app, portandosi via l'unica copia dello storico. Su macOS il primo avvio chiede quindi il permesso di accesso a Documenti, e un rifiuto si presenta come il dialogo "Impossibile aprire il database", da cui si può scegliere un'altra posizione. Le installazioni esistenti non si spostano: il percorso in uso è registrato in `config.json` e vince a ogni avvio successivo al primo.
- Giorno: le righe di "Mismatch dopo sync" dispongono le informazioni come "Blocchi pianificati senza azioni" — identità nel titolo, contesto nel meta con lo slot davanti, e la colonna destra sempre riservata alle ore (stimate, o lo sforo dove c'è). Prima a destra compariva la fascia (AM/PM), che occupava la posizione del numero senza esserlo, e la quantità era accodata al titolo del task. Cade anche il livello "Fuori posto / In più": le righe stanno a una sola profondità come nell'altro pannello.
- Andamento · Da decidere: un'area compare in base alla **media** dello svolto contro la media del pianificato sulle settimane chiuse, non più al conteggio delle settimane fuori piano. Le settimane sopra e sotto si compensano. La card alimenta una sola decisione — se la ricorrenza di un'area è tarata male — e la ricorrenza è una media settimanale per costruzione: se pianifico 10h e ne faccio in media 7, il piano è alto di 3h a prescindere da come si distribuiscono. Il conteggio misurava invece la volatilità: un'area a 5h e 15h alternate risultava fuori piano 8 volte su 8 pur avendo il template tarato bene, e la card mandava a correggerlo. Quando entrambe le direzioni superavano la soglia, poi, il verso mostrato era arbitrario e vinceva sempre "sotto". La card riporta ora le due medie a confronto ("6h/sett contro 10h pianificate") invece di "N settimane su M": è direttamente il numero da scrivere nella ricorrenza. Servono almeno 4 settimane chiuse con un piano perché un'area compaia.

### Fixed
- Andamento: un'area con ore tracciate ma nessuna ora pianificata non risulta più priva di verdetto nella colonna Stato di "Per area · consuntivo". Il verdetto usciva anticipatamente ogni volta che il piano era a zero, senza guardare le ore fatte: lavoro interamente fuori piano — il caso che dovrebbe gridare più forte — appariva come "—". Ora è "nessun verdetto" solo quando piano e consuntivo sono entrambi a zero.

### Removed
- `parseHHMM` duplicata in `lib/domain.js`: era codice morto, nessun modulo la importava e nessun test la copriva. Restava a divergere in silenzio dalla versione del renderer, che ora ha una soglia configurabile.
- Andamento · In prospettiva: il selettore di orizzonte 2/4 settimane e le righe delle aree senza tetto (sette card smorzate che non esprimevano alcun verdetto). La lente elenca ora soltanto i tetti cumulativi effettivamente impostati, e quando non ce n'è nessuno lo dice spiegando dove impostarne uno.
- Impostazioni: la sezione "Scorciatoie da tastiera" è rimossa. L'overlay `?` è ora l'unico posto che le documenta; l'elenco in Impostazioni era anche disallineato, elencava scorciatoie non più assegnate.

## [0.9.7] - 2026-07-28

### Added
- Giorno · Ore: switch "progetti lavorati / tutti" come in Settimana (stessa preferenza in localStorage, scorciatoia ⌘⇧H), così da poter registrare ore su qualsiasi progetto non archiviato direttamente dalla griglia del giorno.
- Alert di `status`: oltre ai budget totali di progetto vengono segnalati anche il limite settimanale di progetto, il limite settimanale d'area e il limite globale d'area, sempre con soglia all'80%. Prima un'area oltre il tetto settimanale non produceva alcun segnale.
- Andamento · In prospettiva: margine residuo (o sforamento) esplicito accanto al tetto di ogni area.
- Aree: ogni area ha uno stato di default (attiva / minima / chiusa), impostabile in Aree. Vale in tutte le settimane in cui non c'è un override esplicito, così le aree di routine o occasionali non partono più come attive ogni settimana.
- Andamento · Settimana: la tabella "Per area · consuntivo" mostra, sulla settimana in corso, una colonna Previsto = consuntivo fino a oggi + ore pianificate dei giorni restanti (stessa proiezione "a piano" già presente sul totale nella card Carico).
- Pianificazione: la capacità di slot diventa un valore per fascia (Mattina/Pomeriggio/Sera) invece di uno solo per l'intera giornata. I database esistenti continuano a funzionare: un valore singolo viene letto come stessa capacità per tutte e tre le fasce. Il totale giornaliero in Giorno è ora la somma delle tre fasce.
- Andamento · Settimana: il pannello delle divergenze chiede conferma prima di applicare un override al template, mostrando valore di template, valore effettivo e nuovo valore.

### Changed
- Lo stato settimanale `attiva` viene ora salvato come override esplicito invece di essere dedotto dall'assenza di una riga: su un'area con default minima o chiusa, "attiva" è l'eccezione della settimana e deve poter essere registrata.
- Andamento: la colonna Stato di "Per area · consuntivo" ha una tolleranza prima di dichiarare uno scostamento — max(30m, 10%) per restare "in linea" — e una seconda soglia max(2h, 30%) che marca lo scarto grave con un glifo doppio (▴▴ / ▾▾). Prima scattava su ratio puro a 0.85/1.1, per cui mezz'ora su 1h pianificata era "sovraccarico" e 3h su 40h erano "in linea".
- Andamento: la card "Da decidere" si sposta in fondo alla lente Trend (è la conclusione tratta dai mini-trend per area, non la premessa) e scompare del tutto quando non ci sono divergenze. Le card adottano il layout di AreaSparkCard con una riga sola — "Sotto piano 7 settimane su 7" — e portano sotto/sopra piano in un glifo ▾/▴ invece che nel testo grigio a 11px. Il conteggio usa le settimane chiuse effettivamente a registro invece della finestra fissa.
- Interfaccia: le frecce di segnale (▴/▾/▸) sono disegnate come SVG invece di affidarsi ai glifi del font, che Open Sans non copre in modo coerente e che cadevano su fallback di sistema con peso e allineamento diversi. In "Per area · consuntivo" la colonna Stato passa a sinistra, come ancora di lettura della riga.
- Andamento · Settimana: le righe di dettaglio delle divergenze sono una griglia con Template / Effettivo / Δ / Sett. allineati in colonna.

### Fixed
- Gli alert di budget stampavano `[object Object]` nella modalità standalone e nel server MCP: ogni alert porta ora una `label` già formattata, usata da CLI, standalone e MCP.
- Le barre "carico su capacità" non disegnano più l'eccedenza fuori dalla card (header Settimana, Andamento settimana e prospettiva, riepilogo per area): la traccia è clampata al tetto e lo sforamento è segnalato da un quadratino tratteggiato accanto, come già faceva la barra di capacità di slot in Settimana e Pianificato.
- Andamento · Settimana: il conteggio delle divergenze non può più superare il numero di settimane nella finestra di storico (le occorrenze sono deduplicate per settimana).

### Removed
- Settimana: la striscia di riepilogo per area non mostra più la proiezione fine settimana né il glifo di stato del carico (0.9.6). La proiezione per area vive ora in Andamento · Settimana, dove il metodo la colloca. Sostituisce due indicatori posti nella schermata sbagliata.

## [0.9.6] - 2026-07-23

### Added
- Andamento · Settimana: la striscia di riepilogo per area mostra la proiezione fine settimana, sommando alle ore già fatte le ore ancora pianificate sui giorni futuri, accanto al confronto consuntivo-vs-piano.
- Andamento · Settimana: ogni area nella striscia di riepilogo ha ora un glifo di stato del carico (sottocarico / in linea / sovraccarico) sulla proiezione fine settimana, coerente con il glifo già presente sulle righe dei progetti.

### Changed
- Scorciatoie: allineate alle convenzioni di Todoist per chi usa entrambe le app. QuickLog passa da ⌘L a Q; la navigazione settimana da ⌘← / ⌘→ a ⇧← / ⇧→; nel timesheet Enter salva la cella e scende di una riga (complemento verticale di ⌥← / ⌥→). Le scorciatoie a tasto singolo vengono ignorate mentre si sta scrivendo in un campo.

### Fixed
- Giorno: una task Todoist con scadenza solo di data (senza orario) non viene più conteggiata in "Oltre blocco" nel pannello dei mismatch, dato che non è assegnata ad alcuna fascia Mattina/Pomeriggio/Sera.
- Andamento · Settimana: il pannello delle divergenze usa le etichette standard Mattina/Pomeriggio/Sera invece delle chiavi grezze (AM/PM/SERA).

## [0.9.5] - 2026-07-22

### Added
- Andamento · Settimana: sulla settimana in corso la card Carico mostra il consuntivo fino al giorno corrente (esclude eventuali entry datate in avanti) e una proiezione fine settimana con due indicatori: "a piano" (consuntivo + ore pianificate dei giorni restanti, override o template) e "a ritmo" (consuntivo / giorni trascorsi × 7), entrambi con Δ vs capacità. Le settimane passate restano puro consuntivo.

### Changed
- Giorno (già "Oggi"): la vista ora permette di cambiare il giorno visualizzato con i pulsanti ‹ › e il pulsante "Oggi" per tornare a oggi, esattamente come Settimana. Lo spostamento riallinea blocchi, override, timesheet e Todoist del giorno. Le scorciatoie ⌘← / ⌘→ e ⌘T ora navigano i giorni quando la schermata Giorno è attiva.
- Sidebar: comprimendola ora scompare completamente invece di ridursi a striscia di icone; il controllo per riaprirla si sposta nella topbar accanto ai semafori di macOS (stile Todoist).

### Fixed
- Giorno: i titoli dei task Todoist nel pannello dei mismatch e nel dialog di importazione dei completati ora renderizzano il markdown invece di mostrarlo grezzo (**, *, ~~, backtick), coerenti con il tooltip dei blocchi.

## [0.9.4] - 2026-07-21

### Fixed
- Andamento: lo stato (sovraccarico/sottocarico/in linea) di "Per area · consuntivo" ha ora una colonna dedicata invece di condividere la cella con il Δ, per una lettura più immediata.
- Oggi/Settimana: il tooltip dei task Todoist di un blocco resta visibile anche quando ci sono già ore tracciate, purché resti quota Todoist non coperta (prima spariva non appena veniva loggata qualunque ora).

## [0.9.3] - 2026-07-20

### Added
- Ricorrenza: la sezione "Override ripetuti" è collassabile (elemento nativo `<details>`) con badge del conteggio nell'intestazione.

### Changed
- Ricorrenza: gli "Override ripetuti" sono ordinati e raggruppati per giorno in ordine di lettura settimanale (giorno → fascia → più corretti prima); rimosso il giorno ridondante dalle singole righe.
- Ricorrenza: la barra di capacità dello slot è ora in fondo alla cella, coerente con le viste Settimana e Oggi.
- Navigazione: la settimana selezionata si mantiene passando tra Settimana e Andamento (prima Andamento aveva uno stato indipendente che si azzerava).

### Fixed
- Andamento: il sovraccarico (e "oltre tetto") usa una freccia verso l'alto invece che verso destra, coerente con la freccia verso il basso del sottocarico.

## [0.9.2] - 2026-07-17

### Added
- Andamento: help contestuale "?" su ogni lente e su ogni blocco, con la spiegazione di come vengono calcolati i numeri.
- Andamento · Trend: blocco "Da decidere" basato sulla persistenza multi-settimana (un'area compare solo se fuori piano in ≥3 delle ultime 8 settimane chiuse), con indicatore di gravità N/8 e aree ordinate per gravità. Logica pura in `panoramica-insights.js` con test.
- Andamento · In prospettiva: totale in due KPI (Carico proiettato vs capacità, Valore proiettato con "perso oltre i tetti"); aree con tetto ordinate per gravità in cima, aree senza tetto smorzate in fondo.
- Andamento · Settimana: nuovo blocco "Per area · consuntivo" (pianificato / tracciato / extra / Δ per area), che copre il passo di chiusura settimanale del metodo di pianificazione.
- Settimana: stato area settimanale (attiva / minima / chiusa) mostrato sui blocchi.
- Deep-link dallo specchietto capacità di Settimana → Andamento · Settimana.

### Changed
- Andamento riorganizzato in tre lenti: **Settimana** (consuntivo della settimana chiusa), **Trend** (ritmo sulle ultime 8 settimane) e **In prospettiva** (proiezione a ritmo template su 2/4 settimane). Sostituisce le precedenti "Nel tempo" e "Retrospettiva".
- Finestra dei trend unificata a 8 settimane (prima 6 vs 8 tra i due grafici).
- Card "Carico della settimana" incorpora lo stato (modellata sullo specchietto capacità di Settimana), da tre card a due.
- Titolo di pagina allineato al contenuto su tutte le pagine.
- Introduce unit tests for renderer pure logic (utils, slot-capacity, dayPlanning modules) using Node.js native `--test` runner.
- Scope src/ to ESM via nested package.json for test compatibility.
- Add test:renderer npm script for running renderer unit tests.
- Fix extensionless import in dayPlanning.js.
- Add Vitest + jsdom + React Testing Library integration for component tests (MarkdownText, SlotCapacityBar, TodoistLabels). Component tests use `*.test.jsx` scope to remain separate from pure-logic `*.test.js` suites. Add test:components npm script and wire into npm test.

### Fixed
- Andamento · In prospettiva: verdetti coerenti — senza tetto nessun over/under fasullo, il tetto settimanale rileva davvero lo sforo (prima sempre "entro tetto"), il tetto globale resta fisso. Logica pura `areaProjection` con test.
- Andamento · Trend: etichetta del valore della settimana corrente su una riga (prima andava a capo sovrapponendosi all'asse).

### Removed
- Andamento: la tacca verticale ridondante dalle barre (per-area di In prospettiva e barra capacità), sempre a fine barra.
- Andamento: blocco "Ricavo · sintesi" (duplicato del Fatturabile della Retrospettiva e del Rendiconto).
- Andamento · In prospettiva: orizzonte "1 settimana" (degenere: nessun accumulo).

## [0.9.0] - 2026-07-15

### Added
- Nuovo sistema di **segnali neutri** (al posto di verde/arancio/rosso) esteso a tutta l'app: tema, settimana, oggi, andamento, ricorrenza, rendiconto, registro e dashboard.
- **Drill-down cliccabile** sul badge Δ template nella vista Settimana, con "Override ripetuti" nella vista Ricorrenza.
- **Stepper inline ±15min** per le ore tracciate nella vista Oggi.
- **Gauge "Carico di oggi"** live nella vista Oggi, con glifo di stato area nei blocchi di pianificazione.
- Vista **Andamento** con **3 lenti**: "Nel tempo", "Retrospettiva" e "In prospettiva", con pianificato storicizzato invece del template corrente.
- Tints area adattivi per tema chiaro/scuro nella vista Oggi (REDLINE §0/§4).
- Deep-link per sviluppo (`?screen=` / `?theme=`) e outline drop neutri nei componenti condivisi.
- Freeze automatico delle settimane passate su ogni modifica alle ricorrenze.

### Fixed
- Separati mismatch reali da capacità inutilizzata nella vista Oggi.
- Isolato DB dev/prod con icona test dedicata in bianco e nero.
- Rimossi colori residui dal sistema signals; azioni distruttive segnalate con icona esplicita.
- Test area-statuses reso stabile escludendo il giorno corrente.

### Changed
- Allineati controlli Todoist/pianificazione al redesign 2.0.

### Removed
- Rimosso placeholder "Tempo per obiettivo" in Andamento.

## [0.8.0] - 2026-07-09

### Added
- Added a third daily time slot, **Sera** (evening, from 18:00), alongside Mattina (<13:00) and Pomeriggio (13:00–18:00). The weekly planning grid, recurring template, Oggi view, Todoist import log and MCP tools now support planning and tracking evening blocks. Existing AM/PM data is unchanged.

### Fixed
- Weekly planning day header now shows both the "today" and "modified vs template" dots when a day is both, instead of hiding the modified marker on the current day.

## [0.7.1] - 2026-07-09

### Added
- Added a single-day planning column to the Oggi view.

### Fixed
- Synced the Today view refresh button state with Todoist sync.
- Moved the Oggi menu item below Timesheet and dropped the redundant timesheet button.
- Stopped showing "download in corso" on macOS for unsigned builds, which can never auto-update in place.

## [0.7.0] - 2026-07-06

### Added
- Added AM/PM slot capacity bars to the weekly planning grid and recurring template grid, with overflow highlighting and a configurable slot capacity target in Settings (default: 4h).

### Fixed
- Kept renderer date/time utility helpers compatible with the Vite dev server by defining them as native ESM, preventing a black screen caused by loading the CommonJS domain module directly in the browser.

## [0.6.0] - 2026-06-27

### Added
- Added a cross-platform update notifier: on macOS (where `electron-updater`/Squirrel.Mac requires an Apple Developer ID), the app now checks the latest GitHub release and shows a native dialog to open the download page instead of failing silently (`lib/update-notifier.js`). On Windows/Linux the existing `electron-updater` path is used but now asks for confirmation before downloading and again before restarting to install.
- Added a per-day override indicator (orange dot) in the planning column header: days that deviate from the recurring template now show a dot distinct from the week-level "↩ Ripristina template" button.
- Added an "Aggiornamenti" section to Settings with live auto-update status and "Controlla aggiornamenti" / "Installa e riavvia" buttons.
- Added write tools to the MCP server: `get_recurring`, `set_recurring_slot`, `get_week_overrides`, `set_week_override`, `clear_week_override`. Claude can now read and update the weekly recurring template and week-specific overrides directly, without opening the UI.
- Added corresponding HTTP endpoints: `GET/POST/DELETE /recurring` and `GET/POST/DELETE /overrides`.
- Added an "Importa completati" action to the weekly view that fetches completed Todoist tasks, lets you review/edit the hours per task before confirming, and merges them into the matching project/date entry. A `todoist_imports` ledger tracks already-imported task IDs so re-running the import never double-counts hours; tasks left with no time are simply skipped and stay available for the next import.

### Fixed
- Aligned the AM/PM cutoff used by Todoist sync and CLI log defaults to noon, so 12:00-12:59 tasks are consistently treated as PM.
- Allowed the local HTTP `/log` endpoint to accept `hours: 0`, so CLI/MCP clients can delete existing entries consistently with the direct log command.
- Fixed `fmtH`/`toHHMM` rounding minutes up to 60 without carrying the extra minute into the hour (e.g. `2h 60m` instead of `3h`), in both the renderer (`src/utils.js`) and the CLI (`cli/format.js`).
- Stopped project/area deletion from leaving orphaned time entries: `deleteProject` now removes the project's entries in the same transaction, so they no longer keep counting in week/day totals with an unresolved area.
- Extended the CLI/HTTP/MCP weekly summary from Monday-Friday to the full Monday-Sunday week, so hours logged on Saturday/Sunday are no longer silently excluded from weekly totals. The `friday` field in the week payload is now `sunday`.
- Stopped the Todoist "tasks to do" tooltip from appearing on hover in planning blocks that already have tracked hours.
- Wired `mainWindow` into the auto-updater so state changes (available, downloading, downloaded) are propagated to the renderer via IPC events.

### Documentation
- Documented that converting a Todoist task's due datetime to local time before the am/pm split is intentional.
- Documented the local HTTP API's lack of authentication as an accepted risk for single-user local software.

## [0.5.2] - 2026-06-24

### Fixed
- Rebuilt the macOS release packaging so the app bundle receives a complete ad-hoc code signature during `electron-builder` packaging.
- Disabled macOS signing identity auto-discovery for GitHub builds, preventing partial or invalid local-development signatures from being applied to release bundles.

### Documentation
- Documented the personal macOS installation flow for non-notarized builds, including removing Gatekeeper quarantine with `xattr -dr com.apple.quarantine /Applications/Timebox.app`.

### Changed
- Removed older GitHub Releases (`v0.4.0`, `v0.5.0`, and `v0.5.1`) so the only downloadable release is the verified `v0.5.2` build. The Git tags remain available for source history and comparisons.

## [0.5.1] - 2026-06-24

### Changed
- Superseded by `0.5.2`; its GitHub Release assets were removed because the macOS package could still be rejected by Gatekeeper as damaged.

## [0.5.0] - 2026-06-22

### Added
- MCP tool to summarize the daily plan (`feat: add MCP daily summary tool`)
- MCP tool to surface imported Todoist tasks for today (`feat: add MCP tool for imported Todoist tasks`)
- MCP tool to detect daily plan/actual mismatches (`feat: add MCP daily mismatch tool`)
- MCP tool to report free capacity for the day (`feat: add MCP free capacity tool`)
- MCP tool to list ready blocks for the day (`feat(mcp): add ready blocks daily tool`)
- Cross-platform app path handling, generalized for OSes beyond macOS (`feat: generalize cross-platform app paths`)

### Fixed
- Timesheet totals now align with the visible planning data (`fix: align timesheet totals with visible planning`)
- Past recurring weeks are now frozen instead of being recalculated (`fix: freeze past recurring weeks`)

### Documentation
- Documented the MCP daily planning tools
- Clarified CI and release triggers across project documentation
- Aligned and cleaned up project documentation, removed external project reference, added agent project instructions

## [0.4.0] - 2026-06-15

First documented release. Electron + React + SQLite time-tracking app with project/client management, weekly timesheets, recurring schedules, and Todoist integration.

[Unreleased]: https://github.com/valeriogalano/TimeBox/compare/v0.9.0...HEAD
[0.9.0]: https://github.com/valeriogalano/TimeBox/compare/v0.8.0...v0.9.0
[0.8.0]: https://github.com/valeriogalano/TimeBox/compare/v0.7.1...v0.8.0
[0.7.1]: https://github.com/valeriogalano/TimeBox/compare/v0.7.0...v0.7.1
[0.7.0]: https://github.com/valeriogalano/TimeBox/compare/v0.6.0...v0.7.0
[0.6.0]: https://github.com/valeriogalano/TimeBox/compare/v0.5.2...v0.6.0
[0.5.2]: https://github.com/valeriogalano/TimeBox/compare/v0.5.1...v0.5.2
[0.5.1]: https://github.com/valeriogalano/TimeBox/compare/v0.5.0...v0.5.1
[0.5.0]: https://github.com/valeriogalano/TimeBox/compare/v0.4.0...v0.5.0
[0.4.0]: https://github.com/valeriogalano/TimeBox/tree/v0.4.0
