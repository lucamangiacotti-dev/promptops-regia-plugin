// Le viste del pannello come funzioni pure: dal quadro che il plugin calcola (src/plugin.js) a stringhe HTML.
// Niente DOM e niente messaggi qui dentro: così si provano con node (test/plugin.test.mjs).
// Viene da Regia per Orca, dello stesso autore: stesse viste e stesso disegno, sui dati di PromptOps.
import { T } from './testi.js'
import { MARCHI, NOMI_CLI } from './marchi/elenco.js'

export { MARCHI }

export const e = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))

// ---------- tempo ----------
export const durata = (s) => {
  s = Math.max(0, Math.round(s))
  if (s < 90) return s + T.tempo.unit.s
  if (s < 5400) return Math.round(s / 60) + T.tempo.unit.min
  if (s < 129600) return Math.round(s / 3600) + T.tempo.unit.h
  return Math.round(s / 86400) + T.tempo.unit.d
}
export const fa = (ms, ora) => (ms ? T.tempo.ago(durata((ora - ms) / 1000)) : '')
/** L'ora di un istante, «10:53», nel fuso della macchina. */
export const oraDi = (ms) => {
  const d = new Date(ms)
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}
const due = (n) => String(n).padStart(2, '0')
const MESI = T.tempo.months
export const giornoOra = (ms, ora) => {
  if (!ms) return ''
  const d = new Date(ms), oggi = new Date(ora)
  const hm = `${due(d.getHours())}:${due(d.getMinutes())}`
  return d.toDateString() === oggi.toDateString() ? hm : `${d.getDate()} ${MESI[d.getMonth()]} ${hm}`
}

// ---------- stati: sempre un segno e una parola, mai solo il colore ----------
const CHIAVE = { 'al lavoro': 'lavoro', 'aspetta te': 'aspetta', finito: 'finito', errore: 'errore', fermo: 'fermo', previsto: 'previsto' }
// Glifi da terminale: il lavoro gira (/ - \\ |), il resto è un carattere fermo.
const SEGNI = { lavoro: '/', aspetta: '⚠︎', finito: '✓', errore: '✗', fermo: '·', previsto: '◌' }
export const chiave = (s) => CHIAVE[s] || 'fermo'
const segno = (k) => `<span class="segno c-${k}${k === 'lavoro' ? ' gira' : ''}" aria-hidden="true">${SEGNI[k]}</span>`
/** La barra del design system: piena fin dove serve, tratteggiata nel resto. Senza stili in linea. */
const barra = (pct, classe = '') => `<svg class="barra-v ${classe}" viewBox="0 0 100 9" preserveAspectRatio="none" aria-hidden="true"><rect width="${Math.max(0, Math.min(100, pct))}" height="9"/></svg>`
const nn = (i) => String(i + 1).padStart(2, '0')
/** Gli stati viaggiano in italiano nel quadro (sono chiavi); a schermo vanno in inglese. */
const PAROLE = { 'al lavoro': T.stato.working, 'aspetta te': T.stato.waitingOnYou, finito: T.stato.done, errore: T.stato.error, fermo: T.stato.idle, previsto: T.stato.planned }
/** `testo`: la parola giusta quando lo stato è più preciso della chiave (una sessione in standby è «fermo», ma si dice standby). */
export const dici = (s, testo = '') => testo || PAROLE[s] || s
/** Lo stato di una voce della coda: la chiave del colore e la parola. Una voce è una sessione di PromptOps. */
const STATO_ITEM = { needs_you: ['aspetta te', T.stato.waitingOnYou], in_progress: ['al lavoro', T.stato.working], error: ['errore', T.stato.error], idle: ['fermo', T.stato.idle], standby: ['fermo', T.stato.standby] }
export const plurale = (n, uno, molti) => `${n} ${n === 1 ? uno : molti}`

/** Una spiegazione lunga: resta a un clic, chiusa, invece di occupare la pagina con un paragrafo grigio. */
export const comeSiLegge = (testo) => `<details class="nota"><summary>${T.howToRead}</summary><p>${testo}</p></details>`

// ---------- interattività: in sola lettura, tranne le scelte della coda (data-scelta) ----------
// Un elemento dice cosa fa al clic con un attributo, e regia.js lo esegue:
// data-apri (l'id di una sessione: PromptOps la apre, se è tua), data-vai («coda»: la vista Coda; «bot:Nome»: scorre
// fin lì e la evidenzia), data-vista (cambia vista), data-voce (apre e chiude la domanda di una voce della coda),
// data-corsia (richiude una corsia), data-filtro-coda e data-filtro-progetto (i filtri della coda), data-scelta
// (un'opzione di una domanda della coda: PromptOps la copia e apre la sessione; all'agente non arriva niente).
// data-info è il riquadro che compare al passaggio del mouse e col fuoco da tastiera: la prima riga è il titolo.
// Un bersaglio è sempre `{ sessione }`: l'id di una sessione di PromptOps. Nient'altro esce dal pannello.
const idSessione = (b) => (b && typeof b.sessione === 'string' && b.sessione ? b.sessione : '')
/** Attributi di un elemento che, cliccato, apre una sessione in PromptOps. */
const apri = (bersaglio) => (idSessione(bersaglio) ? ` data-apri="${e(idSessione(bersaglio))}" title="${T.openInApp}"` : '')
export const azApri = (b, ripiego = '') => (idSessione(b) ? ` data-apri="${e(idSessione(b))}"${ripiego ? ` data-ripiego="${e(ripiego)}"` : ''}` : ripiego ? ` data-vai="${e(ripiego)}"` : '')
const azVai = (dove) => ` data-vai="${e(dove)}"`
const azVista = (vista, stato) => ` data-vista="${vista}"${stato === undefined ? '' : ` data-stato="${e(stato)}"`}`
export const info = (...righe) => ` data-info="${e(righe.flat().filter(Boolean).join('\n'))}"`
/** Un elemento del diagramma che si preme: col mouse, oppure con Tab e Invio. */
const premibile = (chiaveFuoco, etichetta) => ` role="button" tabindex="0" data-k="${e(chiaveFuoco)}" aria-label="${e(etichetta)}"`
/** La «chat» di un bot è la sua sessione: un clic la apre in PromptOps. */
export const chatDi = (b) => (b && b.id ? { sessione: b.id } : null)
/** Dove porta un clic su un agente: la sessione a cui appartiene. */
export const versoAgente = (a, b) => (a && a.sessione ? { sessione: a.sessione } : chatDi(b))

// ---------- intestazione: un avviso solo quando manca il quadro di PromptOps ----------
/**
 * Finché PromptOps manda le sessioni, qui non c'è niente. Compare una riga se non le manda (il permesso manca), o se il
 * plugin ha lasciato fuori sessioni o sub-agenti per stare nel limite di grandezza del quadro.
 */
export function fonti(q) {
  if (!q.fonti.cli.ok) return `<span class="fonte guasto">${segno('errore')}<span>${e(T.fonti.noSnapshot)}</span></span>`
  const o = q.omessi || {}
  return o.sessioni || o.subAgenti ? `<span class="fonte avviso">${segno('aspetta')}<span>${e(T.fonti.omitted(o.sessioni || 0, o.subAgenti || 0))}</span></span>` : ''
}

/** Di chi è la coda, a parole e già protetta per l'HTML. In PromptOps è sempre di tutte le sessioni. */
const laCoda = () => T.coda.theQueue

// ---------- il tabellone: quanti agenti lavorano adesso, e di chi sono ----------
/** I fornitori, nell'ordine in cui si leggono. `altri` raccoglie chi non si riconosce. */
export const FORNITORI = [['claude', 'Claude'], ['openai', 'OpenAI'], ['grok', 'Grok'], ['gemini', 'Gemini'], ['altri', T.tabellone.other]]
/**
 * Di chi è un agente: prima dal modello (`opus-5-5`, `gpt-5`, `grok-4`, `gemini-2.5`), poi dal tipo di
 * agente («Claude Code», «Codex», «Grok», «Gemini»). Un bot o un worker è un agente come gli altri.
 */
export function fornitoreDi(a) {
  const riconosci = (t) => {
    t = String(t ?? '').toLowerCase()
    if (/claude|opus|sonnet|haiku|fable|mythos|anthropic/.test(t)) return 'claude'
    if (/gpt|codex|openai|chatgpt|\bo[1-9]\b|\bo[1-9]-/.test(t)) return 'openai'
    if (/grok|xai/.test(t)) return 'grok'
    if (/gemini|google/.test(t)) return 'gemini'
    return ''
  }
  return riconosci(a.modello) || riconosci(a.agente) || 'altri'
}
// ---------- i simboli dei fornitori ----------
const NOME_FORNITORE = Object.fromEntries(FORNITORI)
// I segni neutri: forme semplici, non marchi. Restano per chi non ha un segno suo in `marchi/elenco.js`.
const NEUTRI = { claude: '<circle cx="6" cy="6" r="4.4"/>', openai: '<rect x="1.8" y="1.8" width="8.4" height="8.4"/>', grok: '<path d="M6 1 11 6 6 11 1 6z"/>', gemini: '<path d="M6 1.4 11 10.4H1z"/>', altri: '<circle class="vuoto" cx="6" cy="6" r="3.9"/>' }
/** I segni delle CLI si vedono, se il quadro non dice di no (`loghiFornitori`). */
export const conLoghi = (q) => !q || q.loghiFornitori !== false
/** La CLI di un agente: quella del fornitore, se il suo tipo è quello; un'altra, se ne usa il modello; vuoto, se non si sa. */
const cliDi = (a, id) => (!a.agente ? '' : fornitoreDi({ agente: a.agente }) === id ? (MARCHI[id] || {}).nome || NOMI_CLI[id] || '' : a.agente)
/**
 * Come si chiamano a parole gli agenti di un fornitore: col nome della CLI che usano, se è una sola e si sa di tutti, che
 * abbia un segno o no. Se no resta il fornitore: non si inventa.
 */
const nomeCli = (id, agenti, loghi) => {
  const nomi = [...new Set(agenti.map((a) => cliDi(a, id)))]
  return loghi && nomi.length === 1 && nomi[0] ? nomi[0] : NOME_FORNITORE[id] || NOME_FORNITORE.altri
}
/** Il nome della CLI di un agente che non ha un segno suo: nelle schede si scrive in testa. Vuoto: il segno è il suo, o non si sa. */
const cliScritta = (a, q) => {
  const id = fornitoreDi(a), cli = id === 'altri' || !conLoghi(q) ? '' : cliDi(a, id)
  return MARCHI[id] && cli === MARCHI[id].nome ? '' : cli
}
/** Che cos'è, in testa alla sua scheda: un bot o un agente, o la CLI che usa. */
const cheCosa = (a, q) => {
  const cli = cliScritta(a, q)
  return a.bot ? [T.bot.tag, cli].filter(Boolean).join(' · ') : cli || (fornitoreDi(a) === 'altri' ? a.agente : '') || T.ufficio.agent
}
/**
 * Al posto del nome di un fornitore scritto e basta: il segno della CLI che l'agente usa, dove le regole del
 * marchio lo permettono (`MARCHI`: il «>_» di Codex, il segno di Grok CLI), altrimenti un segno neutro col
 * nome del fornitore accanto, che è corto. Il nome della CLI (`nomeCli`) sta nel tooltip e nell'`aria-label`, in testa
 * alla scheda di un agente, e torna a schermo se l'immagine non si carica. `vivo`: quel fornitore ha agenti al lavoro, e
 * il segno respira (solo scala e opacità, nel CSS). `dice`: l'etichetta, di solito il nome della CLI. `solo`: la forma
 * neutra senza il nome, che è già scritto lì vicino. `loghi`: falso, solo segni neutri (le prove li confrontano).
 */
export function marchio(id, { vivo = false, dice = '', loghi = true, solo = false } = {}) {
  const m = loghi ? MARCHI[id] : null
  const nome = NOME_FORNITORE[id] || NOME_FORNITORE.altri, etichetta = e(dice || (m ? m.nome : nome))
  if (m && m.dati) return `<span class="marchio m-${id}${vivo ? ' vivo' : ''}" data-foto role="img" aria-label="${etichetta}" title="${etichetta}"><img src="${m.dati}" alt="" decoding="async"><span class="nome-m">${etichetta}</span></span>`
  if (m) return `<span class="marchio m-${id} scritto${vivo ? ' vivo' : ''}" role="img" aria-label="${etichetta}" title="${etichetta}"><span class="segno-m" aria-hidden="true">${e(m.testo)}</span></span>`
  return `<span class="marchio neutro${solo ? ' solo' : ''}${vivo ? ' vivo' : ''}" role="img" aria-label="${etichetta}" title="${etichetta}"><svg viewBox="0 0 12 12" aria-hidden="true">${NEUTRI[id] || NEUTRI.altri}</svg><span class="nome-m">${e(nome)}</span></span>`
}

/**
 * L'unico posto in cui si contano gli agenti: gli stessi dell'Office, ognuno una volta, divisi per stato e
 * (chi lavora) per fornitore. Il numero grande, i numeri dei fornitori, le parole dette accanto, l'elenco
 * che si apre, la riga in fondo e la scheda «Office» vengono tutti da qui, quindi non possono dire cose diverse.
 */
export function gruppiTabellone(q) {
  const tutti = q.progetti.flatMap((p) => p.agenti.map((a) => ({ ...a, progetto: p.nome, chiave: chiaveAgente(a, p.nome) })))
  const di = (s) => tutti.filter((a) => a.stato === s)
  const lavoro = di('al lavoro')
  return { tutti, lavoro, aspettano: di('aspetta te'), errori: di('errore'), fornitori: FORNITORI.map(([id, nome]) => {
    const suoi = tutti.filter((a) => fornitoreDi(a) === id)
    return { id, nome, cli: id === 'altri' ? nome : nomeCli(id, suoi, conLoghi(q)), lavoro: suoi.filter((a) => a.stato === 'al lavoro'), agenti: suoi.length }
  }) }
}
/** Gli stessi gruppi, in numeri. */
export function contiTabellone(q) {
  const g = gruppiTabellone(q)
  return { agenti: g.tutti.length, lavoro: g.lavoro.length, aspettano: g.aspettano.length, errori: g.errori.length, fornitori: g.fornitori.map((f) => ({ id: f.id, nome: f.nome, lavoro: f.lavoro.length, agenti: f.agenti })) }
}
const QUANTI_IN_ELENCO = 8
/**
 * Il tabellone in testa a ogni vista, dal totale al dettaglio: quanti agenti lavorano adesso (grande); poi,
 * per ogni fornitore che ne ha almeno uno al lavoro, il suo simbolo col numero (chi è a zero non c'è); a
 * destra chi aspetta una risposta e chi è in errore. Un numero, al passaggio del mouse o premuto (su touch, al
 * tocco), apre sotto l'elenco di quegli agenti: un piccolo avatar, il nome e cosa stanno facendo; da lì un
 * clic porta dall'agente, e «show in Office» apre l'Office filtrato. `vista.aperto` dice quale elenco è
 * aperto; `vista.vista`, `stato` e `fornitore` servono a segnare il filtro in uso nell'Office.
 */
export function tabellone(q, vista = {}) {
  const g = gruppiTabellone(q), loghi = conLoghi(q)
  const inOffice = vista.vista === 'ufficio'
  const voci = [
    { chiave: 'lavoro', lista: g.lavoro, classe: 'c-lavoro primo', stato: 'al lavoro', fornitore: '', dice: T.tabellone.ofWorking(g.lavoro.length, plurale(g.tutti.length, ...T.n.agent)), dentro: `<span>${T.tabellone.working}</span>` },
    ...g.fornitori.filter((f) => f.lavoro.length).map((f) => ({ chiave: f.id, lista: f.lavoro, classe: 'c-lavoro forn', stato: 'al lavoro', fornitore: f.id, dice: T.tabellone.ofWorking(f.lavoro.length, plurale(f.agenti, ...T.n.providerAgent(f.cli))), prima: marchio(f.id, { vivo: true, loghi, dice: f.cli }) })),
    { chiave: 'aspettano', lista: g.aspettano, classe: 'c-aspetta', stato: 'aspetta te', fornitore: '', dice: T.tabellone.areWaiting(plurale(g.aspettano.length, ...T.n.agentIs)), dentro: `<span>${T.tabellone.waiting}</span>` },
    { chiave: 'errori', lista: g.errori, classe: 'c-errore', stato: 'errore', fornitore: '', dice: T.tabellone.inError(plurale(g.errori.length, ...T.n.agent)), dentro: `<span>${T.tabellone.errors}</span>` }
  ]
  const aperta = voci.find((v) => v.chiave === vista.aperto && v.lista.length) || null
  const filtrato = (v) => inOffice && (vista.stato || '') === v.stato && (vista.fornitore || '') === v.fornitore
  const tasto = (v) => {
    const n = v.lista.length
    return `<button type="button" class="tab-n ${v.classe}${n ? '' : ' zero'}${filtrato(v) ? ' filtra' : ''}" data-tab="${v.chiave}" data-k="tab:${v.chiave}" aria-label="${e(v.dice)}" aria-expanded="${aperta === v}"${n ? ' aria-controls="tab-chi"' : ' disabled'}>${v.prima || ''}<b class="num" data-conta="${v.chiave}">${n}</b>${v.dentro || ''}</button>`
  }
  const [totale, ...altre] = voci
  const fornitori = altre.filter((v) => v.fornitore), stati = altre.filter((v) => !v.fornitore)
  return `<div class="tab-riga">${tasto(totale)}<span class="tab-forn">${fornitori.map(tasto).join('')}</span><span class="tab-altri">${stati.map(tasto).join('')}</span></div>${aperta ? elencoTabellone(q, aperta, filtrato(aperta)) : ''}`
}
/** L'elenco che si apre sotto un numero del tabellone: proprio gli agenti contati lì, uno per riga. */
function elencoTabellone(q, v, filtrato) {
  const fotoBot = new Map(q.bot.map((b) => [b.nome.toLowerCase(), { ico: chiaveIcona(b), diBot: b }]))
  const riga = (a) => {
    const f = a.bot ? fotoBot.get(a.nome.toLowerCase()) : null
    const bersaglio = versoAgente(a, f && f.diBot)
    const fa = (a.stato === 'aspetta te' && a.domanda ? a.domanda : a.dettaglio) || ''
    const secondi = a.daSecondi ?? (a.da ? (q.quando - a.da) / 1000 : null)
    return `<li><button type="button" class="chi-r c-${chiave(a.stato)}" data-k="chi:${e(a.chiave)}"${azApri(bersaglio)} title="${T.tabellone.openSession}">${ritratto({ nome: a.nome, bot: a.bot, ico: f ? f.ico : a.nome })}<span class="chi-nome taglia">${e(a.nome)}</span><span class="chi-dove taglia">${e(a.progetto)}${secondi === null ? '' : ` · ${durata(secondi)}`}</span><span class="chi-fa taglia">${fa ? e(fa) : `<span class="muto">${T.tabellone.noDetail}</span>`}</span></button></li>`
  }
  const resto = v.lista.length - QUANTI_IN_ELENCO
  const office = `<button type="button" class="collega" data-vista="ufficio" data-stato="${filtrato ? '' : e(v.stato)}" data-fornitore="${filtrato ? '' : v.fornitore}" data-k="chi:office">${filtrato ? T.tabellone.clearOffice : T.tabellone.showInOffice}</button>`
  return `<div class="tab-chi ${v.classe.split(' ')[0]}" id="tab-chi" role="group" aria-label="${e(v.dice)}"><p class="tab-chi-t"><span>${e(v.dice)}</span>${office}</p><ul>${v.lista.slice(0, QUANTI_IN_ELENCO).map(riga).join('')}</ul>${resto > 0 ? `<p class="muto">${T.tabellone.moreInOffice(resto)}</p>` : ''}</div>`
}

/** La riga in fondo, come la barra di stato della prova 2: il riassunto in una frase. Il primo pezzo porta alla coda. */
export function piede(q) {
  const c = contiTabellone(q), n = q.coda.decidi.length, oggi = q.coda.oggi
  const coda = n || oggi ? [n ? T.piede.toDecide(n) : '', oggi ? T.piede.today(oggi) : ''].filter(Boolean).join(' · ') : T.piede.nothing
  return `<button type="button" class="vai-coda"${azVai('coda')} title="${T.piede.goTo(laCoda())}">${coda}</button> · ${plurale(c.agenti, ...T.n.agent)} · ${T.piede.working(c.lavoro)}`
}

/** Il numero sulla scheda «Coda» conta le cose di «Decidi adesso», come la barra di stato: in ambra se ce ne sono. */
export function schede(q) {
  return [
    ['panoramica', T.schede.overview, q.bot.length, ''],
    ['coda', T.schede.queue, q.coda.decidi.length, q.coda.decidi.length ? 'aspetta' : ''],
    ['flussi', T.schede.flows, q.messaggi.length, ''],
    ['ufficio', T.schede.office, contiTabellone(q).agenti, '']
  ]
}

// ---------- icone: una per bot, disegnate qui, uguali nel diagramma e nelle tabelle ----------
// Griglia 24×24, tratto a 1.6 con gli angoli vivi come il resto del pannello; le parti piene hanno
// la classe «p». Nessuna immagine e nessun marchio: sono segni generici del mestiere del bot.
const DISEGNI = {
  // Non sono bot: i nodi fissi del diagramma.
  '·tu': '<circle cx="12" cy="8" r="3.6"/><path d="M4.5 20.5c0-4.6 3-7 7.5-7s7.5 2.4 7.5 7"/>',
  '·coda': '<path d="M3.5 5.5h17M3.5 12h17M3.5 18.5h11"/><path class="p" d="M17 16.5h4v4h-4z"/>',
  '·worker': '<path d="M3 4.5h18v15H3zM7 9.5l3 2.5-3 2.5M12.5 15h4.5"/>',
  '·ufficio': '<path d="M3.5 3.5h7v7h-7zM13.5 3.5h7v7h-7zM3.5 13.5h7v7h-7z"/><path class="p" d="M13.5 13.5h7v7h-7z"/>'
}

/** Per ogni bot: un disegno a quadretti ricavato dal nome, sempre lo stesso per lo stesso nome. */
export function disegnoDalNome(nome) {
  let h = 2166136261
  for (const c of String(nome).toLowerCase()) h = Math.imul(h ^ c.codePointAt(0), 16777619) >>> 0
  // Cinque righe per tre colonne, specchiate: quindici bit del nome. La colonna di mezzo non resta mai vuota.
  const celle = []
  for (let r = 0; r < 5; r++) {
    for (let c = 0; c < 3; c++) {
      const acceso = (h >>> (r * 3 + c)) & 1 || (c === 2 && (r === 1 || r === 3) && !((h >>> 20) & 1))
      if (!acceso) continue
      celle.push(`M${2 + c * 4} ${2 + r * 4}h4v4h-4z`)
      if (c < 2) celle.push(`M${2 + (4 - c) * 4} ${2 + r * 4}h4v4h-4z`)
    }
  }
  return `<path class="p" d="${celle.join('')}"/>`
}

// Solo i nodi fissi (col nome che comincia per «·») hanno un disegno loro: un bot non può prenderne il posto.
const disegnoDi = (nome) => (String(nome).startsWith('·') && DISEGNI[nome]) || disegnoDalNome(nome)
/**
 * Con che chiave si sceglie l'icona di un bot: la cartella della sua casa, che non cambia quando il bot
 * cambia nome o prende un'emoji. Senza casa nota, il nome.
 */
export const chiaveIcona = (b) => b.casa || b.nome
/** L'icona di un bot (dalla sua chiave: la casa, o il nome) o di un nodo fisso (col nome che comincia per «·») come SVG. */
export const icona = (nome, attributi = '') => `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"${attributi}>${disegnoDi(nome)}</svg>`

// ---------- i volti: ricavati dal nome, per chi non ha un'immagine (in PromptOps nessuno) ----------
function impronta(testo, seme) {
  let h = seme >>> 0
  for (const c of String(testo).toLowerCase()) h = Math.imul(h ^ c.codePointAt(0), 16777619) >>> 0
  h ^= h >>> 16
  h = Math.imul(h, 0x85ebca6b) >>> 0
  h ^= h >>> 13
  h = Math.imul(h, 0xc2b2ae35) >>> 0
  return (h ^ (h >>> 16)) >>> 0
}

/**
 * Il volto di un agente: una creatura a quadretti su una griglia 7×7 specchiata, ricavata dal nome.
 * Stesso nome, stesso volto. Dal nome vengono l'altezza e la distanza degli occhi, la bocca, quanto è
 * pieno il corpo e quali antenne, braccia e zampe spuntano (in un menta più scuro). Non è il logo di nessuno.
 */
export function voltoDalNome(nome) {
  const a = impronta(nome, 2166136261), b = impronta(nome, 0x9e3779b9)
  const rigaOcchi = 2 + (a & 1), colOcchi = 1 + ((a >>> 1) & 1)
  const bocca = (a >>> 2) & 1 ? rigaOcchi + 2 : -1
  const corpo = [], fuori = []
  for (let r = 0; r < 7; r++) {
    for (let c = 0; c < 4; c++) {
      const i = r * 4 + c
      const dentro = r >= 1 && r <= 5 && c >= 1
      const occhio = r === rigaOcchi && c === colOcchi
      // Attorno agli occhi il volto è sempre pieno, così si leggono.
      const viso = dentro && Math.abs(r - rigaOcchi) <= 1
      // Il corpo è pieno tre volte su quattro, quello che spunta una su tre.
      const acceso = viso || (dentro ? ((a >>> (i + 3)) & 1) | ((b >>> i) & 1) | (c === 3 ? 1 : 0) : ((b >>> i) & 1) & ((a >>> (i + 3)) & 1) | (((b >>> (i + 7)) % 7 === 0) ? 1 : 0))
      if (occhio || (r === bocca && c === 3) || !acceso) continue
      ;(dentro ? corpo : fuori).push(`M${c * 4} ${r * 4}h4v4h-4z${c < 3 ? `M${(6 - c) * 4} ${r * 4}h4v4h-4z` : ''}`)
    }
  }
  return `<path class="p" d="${corpo.join('')}"/>${fuori.length ? `<path class="p o" d="${fuori.join('')}"/>` : ''}`
}

/**
 * La foto profilo in cornice, col cartellino sotto. La cornice prende il colore di stato di chi la porta.
 * PromptOps non dà immagini ai plugin: una sessione porta l'icona a quadretti ricavata dal suo nome (`ico`),
 * un sub-agente il volto ricavato dal nome. Stesso nome, stessa faccia, sempre.
 */
/** Il cartellino di un agente: il simbolo del suo fornitore (che respira se lavora), o la parola se non si riconosce. */
const cartDi = (a, q) => {
  const id = fornitoreDi(a)
  if (id === 'altri') return { cart: (a.agente || (a.bot ? T.bot.tag : '')).split(' ')[0].toLowerCase() }
  return { marca: marchio(id, { vivo: a.stato === 'al lavoro', loghi: conLoghi(q), dice: nomeCli(id, [a], conLoghi(q)), solo: Boolean(cliScritta(a, q)) }) }
}
export function ritratto({ nome, ico = nome, bot = false, cart = '', marca = '' }) {
  // `marca`: il simbolo del fornitore (HTML di `marchio`) al posto della parola nel cartellino.
  const cartellino = (marca ? `<span class="cart marca">${marca}</span>` : cart ? `<span class="cart">${e(cart)}</span>` : '')
  const dentro = bot ? icona(ico) : `<svg class="volto" viewBox="-3 -3 34 34" aria-hidden="true">${voltoDalNome(nome)}</svg>`
  return `<span class="pfp" aria-hidden="true"><span class="vetro">${dentro}</span>${cartellino}</span>`
}

/** La stessa icona dentro il diagramma: piccola, col bordo del colore di stato. */
const ritrattoSvg = (nome, x, y, s) => icona(nome, ` x="${x}" y="${y}" width="${s}" height="${s}"`)

// ---------- le righe da terminale, col valore a destra ----------
const MANCA = `<span class="manca" title="${T.stat.noData}">${T.stat.missing}</span>`
const rigaStat = (classe, nome, valore) => `<span class="r ${classe}${valore ? '' : ' vuota'}"><span class="k">${nome}</span><span class="v">${valore || MANCA}</span></span>`
/** Token in breve: 120k, 1M, 1,2M. */
export const gettoni = (n) => (n >= 1e6 ? String(+(n / 1e6).toFixed(1)).replace('.', ',') + 'M' : n >= 1000 ? Math.round(n / 1000) + 'k' : String(Math.round(n)))

// ---------- lo stato di un bot (una sessione), uguale nel diagramma e nelle schede ----------
function statoBot(b) {
  if (b.attese) return ['aspetta', `${b.attese} ${T.stato.waitingOnYou}`]
  if (b.stato === 'errore') return ['errore', T.stato.error]
  if (b.stato === 'al lavoro') return ['lavoro', T.stato.working]
  if (b.worker.some((w) => w.agenti.some((g) => g.stato === 'al lavoro'))) return ['lavoro', T.stato.workersBusy]
  return ['fermo', b.inPausa ? T.stato.standby : T.stato.idle]
}

// ---------- il diagramma dei flussi ----------
const RECENTE_MS = 15 * 60_000

/**
 * I numeri del diagramma, ricavati dal quadro: chi passa lavoro a chi, e quanti cambi di stato oggi.
 * In PromptOps non c'è un bot che tiene la coda: al centro c'è sempre la coda di tutte le sessioni, un nodo che
 * porta alla vista Queue. Sotto, una carta per sessione; appesi, i suoi sub-agenti.
 */
export function flusso(q, ora) {
  const oggi = new Date(ora).toDateString()
  const diOggi = q.messaggi.filter((m) => m.quando && new Date(m.quando).toDateString() === oggi)
  const recente = (lista) => lista.some((m) => ora - m.quando < RECENTE_MS)
  const snodo = { nome: T.diagramma.queue, ico: '·coda', figli: [], chat: null, previsto: false, snodo: true, stato: [q.coda.aspettano ? 'aspetta' : 'fermo', q.coda.aspettano ? `${q.coda.aspettano} ${T.stato.waitingOnYou}` : `${q.coda.voci.length} ${T.stato.open}`], msg: 0, vivo: false, msgWorker: 0, worker: [], fermi: 0, aspettano: q.coda.aspettano, inCoda: q.coda.voci.length }
  const diBot = (b) => {
    const suoi = diOggi.filter((m) => m.sessione === b.id)
    const stato = statoBot(b)
    return {
      nome: b.nome,
      aperti: b.attese,
      ico: chiaveIcona(b),
      chat: chatDi(b),
      previsto: false,
      stato,
      msg: suoi.length,
      // Il filo si accende quando la sessione lavora (o ha cambiato stato da poco); è ambra quando aspetta te.
      vivo: stato[0] === 'lavoro' || recente(suoi),
      figli: b.figli || [],
      msgWorker: 0,
      worker: b.worker.map((w) => ({ nome: w.nome, stato: w.agenti[0].stato, da: w.agenti[0].da, apri: { sessione: b.id } })),
      fermi: 0
    }
  }
  return {
    lead: snodo.nome,
    diTutti: true,
    orchestratore: snodo,
    bot: q.bot.map(diBot),
    ufficio: contiTabellone(q),
    messaggiOggi: diOggi.length
  }
}

const tronca = (t, n) => (String(t).length <= n ? String(t) : String(t).slice(0, Math.max(1, n - 1)) + '…')
/** Una riga di un nodo: se «N waiting on you» non ci sta, si dice in meno lettere («N for you») prima di troncare. */
const stringi = (t, n) => tronca(String(t).length > n ? String(t).replace(T.stato.waitingOnYou, T.stato.forYou) : t, n)
/** Dove passa un filo (solo M, L, H, V): il riquadro che lo contiene, quanto è lungo e il punto d'arrivo, tirato indietro di 3. */
function tracciato(d) {
  const punti = []
  let x = 0, y = 0
  for (const [, c, a] of d.matchAll(/([MLHV])\s*([\d.\s-]+)/g)) {
    const n = a.trim().split(/\s+/).map(Number)
    if (c === 'H') x = n[0]
    else if (c === 'V') y = n[0]
    else [x, y] = n
    punti.push([x, y])
  }
  const xs = punti.map((p) => p[0]), ys = punti.map((p) => p[1])
  const [fx, fy] = punti[punti.length - 1], [px, py] = punti[punti.length - 2] || [fx, fy - 1]
  const l = Math.hypot(fx - px, fy - py) || 1
  const r = (v) => Math.round(v * 10) / 10
  const lungo = punti.slice(1).reduce((t, p, i) => t + Math.hypot(p[0] - punti[i][0], p[1] - punti[i][1]), 0)
  return { punti, lungo, capo: [r(fx - ((fx - px) / l) * 3), r(fy - ((fy - py) / l) * 3)] }
}
// Un trattino ogni 12 (7 pieno, 5 vuoto); la luce è lunga 26 e ripassa ogni 118 (in unità del disegno) su ogni
// filo, corto o lungo: così va alla stessa velocità dappertutto.
const TRATTINO = 12, LUCE = 26, GIRO = 118
/**
 * Un filo acceso, fuori dall'SVG: una striscia HTML per ogni tratto dritto, girata lungo il tratto. Dentro, i
 * trattini e la luce sono due strati che scorrono con `transform` e basta, così li muove il compositore e la
 * pagina non si ridisegna a ogni fotogramma (una maschera SVG animata costava più di un core intero).
 * La misura di ogni striscia sta in `data-g` (x, y, lunghezza, angolo in gradi, e da dove riprendono trattini
 * e luce dopo i tratti prima): regia.js la passa al CSS come variabili, perché la pagina non ammette `style=`.
 */
function filoAcceso(t, classe) {
  const r = (v) => Math.round(v * 10) / 10
  let fatto = 0
  const pezzi = t.punti.slice(1).map(([x, y], i) => {
    const [x0, y0] = t.punti[i], l = Math.hypot(x - x0, y - y0), da = fatto
    fatto += l
    if (!l) return ''
    const g = `x:${r(x0)} y:${r(y0)} l:${r(l)} a:${r((Math.atan2(y - y0, x - x0) * 180) / Math.PI)} o:${r(da % TRATTINO)} p:${r((da + LUCE) % GIRO)}`
    return `<i class="pezzo" data-g="${g}"><i class="trattini"></i><i class="luce"></i></i>`
  })
  return `<span class="flusso mosso ${classe}">${pezzi.join('')}<i class="capo" data-g="x:${t.capo[0]} y:${t.capo[1]}"></i></span>`
}
// Quanto corre e quanto brilla un filo acceso: cresce coi messaggi (o le attese) di oggi su quel filo.
export const passoDi = (n) => (n >= 10 ? 3 : n >= 3 ? 2 : 1)
const ACCESI = ['vivo', 'aspetta', 'finito', 'errore']
// Una scritta accanto a un filo: con `extra` (azione e riquadro) si preme e risponde al mouse come il filo.
const scritta = (x, y, t, classe = '', ancora = 'middle', extra = '') => `<text class="arco-testo ${classe}${/data-(apri|vai|vista)=/.test(extra) ? ' clic' : ''}${extra ? ' sensibile' : ''}" x="${Math.round(x)}" y="${Math.round(y)}" text-anchor="${ancora}"${extra}${extra ? ' aria-hidden="true"' : ''}>${e(t)}</text>`
const STATO_WORKER = { 'al lavoro': 'lavoro', 'aspetta te': 'aspetta', finito: 'finito', errore: 'errore' }

/**
 * Un nodo: riquadro, icona e fino a tre righe. `k` è lo stato (dà il colore), `forma` è «riga»
 * (icona a sinistra) o «carta» (icona sopra). L'ultima riga, se `k` è acceso, prende il colore dello stato.
 * Con `foto` (la mascotte di un bot) o `sua` (la foto che il bot tiene nella sua casa) al posto dell'icona
 * c'è la foto profilo, un po' più grande. `azione` è cosa fa al clic, `dice` le righe del riquadro
 * al passaggio del mouse (l'ultima dice cosa fa il clic). `pillola` stacca l'ultima riga in un tasto a sé.
 */
/** Quante lettere del nome stanno in una carta larga `w` (col carattere grande, o piccolo sotto i 62 di altezza). */
const lettereNome = (w, grande = true) => Math.floor((w - 8) / (grande ? 7.6 : 6.1))
/**
 * Un nome su una riga o, se non ci sta, su due: si va a capo a uno spazio quando c'è, altrimenti dove
 * finisce la riga. Solo se non basta nemmeno la seconda riga si tronca, e lì.
 */
export function spezza(nome, n) {
  const t = String(nome)
  if (t.length <= n) return [t]
  const spazio = t.lastIndexOf(' ', n)
  const taglio = spazio >= Math.min(3, n) ? spazio : n
  return [t.slice(0, taglio).trimEnd(), tronca(t.slice(taglio).trimStart(), n)]
}

// ---------- gli agenti avviati da un bot: il bollino sul nodo e i nodini appesi sotto ----------
const STATO_FIGLIO = { lavoro: T.stato.working, aspetta: T.stato.waitingOnYou, finito: T.stato.done, errore: T.stato.failed, fermo: T.stato.idle }
const TIPO_FIGLIO = T.figlio.type
const ATTIVO = (f) => f.stato === 'lavoro' || f.stato === 'aspetta' || f.stato === 'errore'
/** Quanti figli per stato, in parole: «2 working, 1 waiting on you, 3 done». */
export function contaFigli(figli) {
  const n = (s) => figli.filter((f) => f.stato === s).length
  const fatti = n('finito') + n('fermo')
  return { attivi: figli.filter(ATTIVO).length, fatti, peggiore: n('aspetta') ? 'aspetta' : n('errore') ? 'errore' : n('lavoro') ? 'lavoro' : 'finito', parole: [[n('lavoro'), T.stato.working], [n('aspetta'), T.stato.waitingOnYou], [n('errore'), T.stato.failed], [fatti, T.stato.idle]].filter(([x]) => x).map(([x, t]) => `${x} ${t}`).join(', ') }
}
/**
 * I figli di un nodo: un bollino col numero di quelli attivi, a cavallo dell'angolo in alto a sinistra, e
 * una fila di nodini appesi sotto, ognuno col suo filo. Un quadretto è un worker o un agente in un
 * terminale, un tondo un sub-agente. Chi lavora pulsa e ha i trattini che scorrono sul filo; chi aspetta è
 * ambra, chi è in errore rosso, chi ha finito resta spento. `nati` compaiono con un'animazione, `usciti`
 * (quelli che non ci sono più) si dissolvono, `spenti` hanno appena finito. Oltre `max` il resto è «+N».
 */
function figliSvg({ lista = [], usciti = [], nati = [], spenti = [], max = 5 }, sinistra, sotto, sopra, padre) {
  const tutti = [...lista.map((f) => ({ ...f, classe: nati.includes(f.chiave) ? ' nasce' : spenti.includes(f.chiave) ? ' spegne' : '' })), ...usciti.map((f) => ({ ...f, classe: ' esce' }))]
  if (!tutti.length) return { html: '', vivi: '', cassa: null }
  const c = contaFigli(lista)
  const mostrati = tutti.slice(0, tutti.length > max ? max - 1 : max), resto = tutti.length - mostrati.length
  const pip = (f, i) => {
    const px = sinistra + 9 + i * 15, py = sotto + 7
    const da = f.da ? T.tempo.forDur(durata((padre.ora - f.da) / 1000)) : ''
    const azione = f.classe === ' esce' ? '' : azApri(f.apri)
    const forma = f.tipo === 'sub' ? `<circle class="pip" cx="${px + 5}" cy="${py + 5}" r="5"/>` : `<rect class="pip" x="${px}" y="${py}" width="10" height="10"/>`
    return `<g class="figlio c-${f.stato}${f.classe}${azione ? ' clic' : ''}"${azione}${info(T.figlio.kindOf(f.nome, TIPO_FIGLIO[f.tipo] || TIPO_FIGLIO.agente, padre.nome), f.classe === ' esce' ? T.figlio.gone : `${STATO_FIGLIO[f.stato] || f.stato}${da}`, f.agente, azione ? T.hover.itsTerminal : '')} aria-hidden="true"><path class="stelo" d="M${px + 5} ${sotto} V${py}"/>${forma}<rect class="presa" x="${px - 2.5}" y="${sotto}" width="15" height="19"/></g>`
  }
  const piu = resto ? `<text class="figli-piu" x="${sinistra + 9 + mostrati.length * 15}" y="${sotto + 16}"${info(T.figlio.moreStartedBy(plurale(resto, ...T.n.moreAgent), padre.nome), T.figlio.listedBelow)}>+${resto}</text>` : ''
  const lb = String(c.attivi).length * 5.6 + 8
  const bollo = c.attivi ? `<g class="figli-n c-${c.peggiore}"${info(T.figlio.startedBy(plurale(c.attivi, ...T.n.agent), padre.nome), c.parole)} aria-hidden="true"><rect x="${sinistra - 3}" y="${sopra - 6}" width="${lb}" height="12"/><text x="${sinistra - 3 + lb / 2}" y="${sopra + 3.2}" text-anchor="middle">${c.attivi}</text></g>` : ''
  // Chi lavora pulsa, e sul suo filo scorrono i trattini: quel movimento sta nello strato dei fili (HTML, mosso
  // dal compositore), non nell'SVG, che così resta fermo. Qui il nodino al lavoro lascia solo il contorno.
  const vivi = mostrati.map((f, i) => {
    if (f.stato !== 'lavoro' || f.vecchio || f.classe) return ''
    const px = sinistra + 9 + i * 15, py = sotto + 7, tondo = f.tipo === 'sub' ? ' tondo' : ''
    return `<span class="figlio-v"><i class="pezzo" data-g="x:${px + 5} y:${sotto} l:7 a:90 o:0 p:0"><i class="trattini"></i></i><i class="lume${tondo}" data-g="x:${px} y:${py}"></i><i class="pip-v${tondo}" data-g="x:${px} y:${py}"></i></span>`
  }).join('')
  return { html: `${bollo}<g class="figli">${mostrati.map(pip).join('')}${piu}</g>`, vivi, cassa: [sinistra + 4, sotto, sinistra + 14 + (mostrati.length + (resto ? 1.4 : 0)) * 15, sotto + 19] }
}

function nodo({ x, y, w, h, figli = null, ora = 0, k = 'fermo', forma = 'carta', ico, id = '', nome, righe = [], classe = '', azione = '', dice = [], pillola = null, aCapo = false, bollino = null }) {
  const acceso = k === 'lavoro' || k === 'aspetta' || k === 'errore'
  const riquadro = `<rect x="${x - w / 2}" y="${y - h / 2}" width="${w}" height="${h}"/>`
  let dentro, tasto = ''
  if (forma === 'riga') {
    const s = h >= 50 ? 24 : 20, ix = x - w / 2 + 10, tx = ix + s + 9, larghi = Math.floor((w - (tx - (x - w / 2)) - 5) / 5.75)
    const y0 = y - (righe.length * 12) / 2 + 3, ultima = righe.length - 1
    const faccia = ritrattoSvg(ico, ix, y - s / 2, s)
    dentro = `${faccia}<text class="nome" x="${tx}" y="${y0}">${e(tronca(nome, Math.floor(larghi * 0.76)))}</text>${righe.map((r, i) => (pillola && i === ultima ? '' : `<text class="ruolo${i === ultima && righe.length > 1 ? ' st' : ''}" x="${tx}" y="${y0 + 12.5 * (i + 1)}">${e(stringi(r, larghi))}</text>`)).join('')}`
    if (pillola) {
      const t = stringi(righe[ultima], larghi - 3) + ' ›', yp = y0 + 12.5 * righe.length
      tasto = `<g class="pillola clic c-${k}"${pillola.azione}${info(pillola.dice)}${premibile(pillola.chiave, pillola.dice.join('. '))}><rect x="${tx - 4.5}" y="${yp - 10}" width="${Math.round(t.length * (id === 'l' ? 6.35 : 5.75) + 9)}" height="14"/><text class="ruolo" x="${tx}" y="${yp}">${e(t)}</text></g>`
    }
  } else {
    const s = h >= 62 ? 28 : 16, alto = y - h / 2, larghi = Math.floor((w - 8) / 5.75)
    const yn = alto + s + (h >= 62 ? 23 : 19)
    // Con `aCapo` il nome resta intero: se non sta su una riga va su due, e la carta è più alta di 13.
    const nomi = aCapo ? spezza(nome, lettereNome(w, h >= 62)) : [tronca(nome, lettereNome(w, h >= 62))]
    const giu = (nomi.length - 1) * 13
    // Il bollino: un conteggio in alto a destra, dentro la carta, quando la scritta sul filo non ci starebbe.
    // Dice «3 msg», non solo «3»: accanto al bollino dei figli (in alto a sinistra) un numero nudo si
    // leggerebbe come «tre agenti al lavoro».
    const scritto = bollino ? T.diagramma.msgBadge(bollino.n) : ''
    const lb = bollino ? scritto.length * 4.9 + 6 : 0
    const segno = bollino ? `<g class="bollino${bollino.vivo ? ' vivo' : ''}"><rect x="${x + w / 2 - lb - 4}" y="${alto + 4}" width="${lb}" height="12"/><text x="${x + w / 2 - 4 - lb / 2}" y="${alto + 13}" text-anchor="middle">${e(scritto)}</text></g>` : ''
    dentro = `${ritrattoSvg(ico, x - s / 2, alto + 7, s)}${nomi.map((t, i) => `<text class="nome${h >= 62 ? '' : ' piccolo'}" x="${x}" y="${yn + i * 13}" text-anchor="middle">${e(t)}</text>`).join('')}${righe.map((r, i) => `<text class="ruolo${i === righe.length - 1 ? ' st' : ''}" x="${x}" y="${yn + giu + 12.5 * (i + 1)}" text-anchor="middle">${e(tronca(r, larghi))}</text>`).join('')}${segno}`
  }
  const preme = azione ? premibile('nodo:' + nome, [nome, ...righe, bollino ? bollino.dice : '', dice[dice.length - 1] || ''].filter(Boolean).join(', ')) : ''
  const appesi = figli ? figliSvg(figli, x - w / 2, y + h / 2, y - h / 2, { nome, ora }).html : ''
  return `<g class="nodo c-${k}${acceso ? ' acceso' : ''}${azione ? ' clic' : ''} ${classe}"${azione}${dice.length ? info(dice) : ''}${preme}>${riquadro}${dentro}</g>${tasto}${appesi}`
}

function disegno(f, largo, vista = {}) {
  const id = largo ? 'l' : 's'
  const W = largo ? 900 : 340
  // Le misure dei due tagli: stretto (pannello laterale) e largo.
  const m = largo
    ? { tu: [450, 150], lead: [318, 210], uff: [600, 190], bot: 150, passoBot: 190, perRiga: 6, wk: 138, quanti: 6 }
    : { tu: [170, 128], lead: [88, 160], uff: [261, 146], bot: 104, passoBot: 999, perRiga: 3, wk: 104, quanti: 3 }
  // L'ordinata dei sub-agenti scende quando le sessioni stanno su più righe (vedi il punto 2).
  const Y = { tu: 29, lead: 116, bot: 242, wk: 362 }
  const A = { tu: 46, lead: 58, bot: 74, wk: 58 }
  const archi = [], scritte = [], nodi = []
  // I figli di un bot: quelli che ha adesso, più quelli appena spariti, che si dissolvono.
  const figliDi = (b) => {
    const usciti = (vista.usciti || []).filter((u) => u.bot === b.nome)
    return b.figli.length || usciti.length ? { lista: b.figli, usciti, nati: vista.nati || [], spenti: vista.spenti || [], max: largo ? 7 : 5 } : null
  }
  const dicePerFigli = (b) => (b.figli.length ? T.hover.startedAgents(plurale(b.figli.length, ...T.n.agent), contaFigli(b.figli).parole) : '')
  // I fili non hanno frecce: sono trattini che scorrono da chi passa il lavoro a chi lo riceve (il verso
  // in cui è scritto `d`), e su un filo acceso una luce li percorre, come il punto della prova 2; `n`
  // (messaggi o attese di oggi) dà il passo. Un filo fermo è tratteggiato e immobile, con un quadratino su
  // chi riceve: lo stesso quadratino compare sui fili accesi quando il CSS ferma tutto (prefers-reduced-motion).
  // I fili stanno in uno strato a sé sotto il disegno (`sotto` quelli fermi, in SVG; `accesi` gli altri, in
  // HTML: `filoAcceso`), così quelli accesi passano sopra quelli fermi che fanno la stessa strada e sotto
  // carte e scritte. Nel disegno resta, per ogni filo, il gemello invisibile e più largo che prende il mouse:
  // `extra` porta il riquadro e, se c'è, l'azione. I fili si premono solo col mouse: da tastiera la stessa
  // azione è sul nodo. `arco` mette il filo nel suo strato e restituisce il gemello.
  const sotto = [], accesi = []
  const arco = (d, classe, n = 0, extra = '') => {
    const k = classe.split(' ')[0], t = tracciato(d)
    const tocco = extra ? `<path class="tocco${/data-(apri|vai|vista)=/.test(extra) ? ' clic' : ''}" d="${d}"${extra} aria-hidden="true"/>` : ''
    if (ACCESI.includes(k)) accesi.push(filoAcceso(t, `${classe} v${k === 'vivo' || k === 'aspetta' ? passoDi(n) : 0}`))
    else sotto.push(`<g class="flusso ${classe}"><path class="arco" d="${d}"/><rect class="capo" x="${t.capo[0] - 2.5}" y="${t.capo[1] - 2.5}" width="5" height="5"/></g>`)
    return tocco
  }
  /** Mette in fila dei nodi larghi `w` attorno alle ascisse volute, senza sovrapporli e senza uscire. */
  const inFila = (volute, w) => {
    const xs = [...volute]
    // Il primo sta dentro il bordo sinistro prima di spingere gli altri: se lo si rimette dentro solo alla
    // fine (il worker del primo bot vuole stare a x = 0), finisce sopra il secondo.
    if (xs.length) xs[0] = Math.max(xs[0], 6 + w / 2)
    for (let i = 1; i < xs.length; i++) xs[i] = Math.max(xs[i], xs[i - 1] + w + 8)
    if (xs.length) xs[xs.length - 1] = Math.min(xs[xs.length - 1], W - 6 - w / 2)
    for (let i = xs.length - 2; i >= 0; i--) xs[i] = Math.min(xs[i], xs[i + 1] - w - 8)
    return xs.map((x) => Math.max(x, 6 + w / 2))
  }
  const messaggi = (n) => plurale(n, ...T.n.message)

  // 1. Tu in cima; sotto, il bot che tiene la coda (o la coda di tutti) e l'ufficio.
  const o = f.orchestratore
  const [xt, wt] = m.tu, [xh, wh] = m.lead, [xu, wu] = m.uff
  const yTu = Y.tu + A.tu / 2, yLead = Y.lead - A.lead / 2, yLeadGiu = Y.lead + A.lead / 2
  const chatLead = o ? (o.snodo ? azVai('coda') : azApri(o.chat, 'bot:' + o.nome)) : ''
  const clicChat = (b) => (b.snodo ? T.hover.queueView : T.hover.botChat(b.nome, b.chat))
  const codaDice = o ? [T.hover.toYou(o.nome), T.hover.tasksWaitingAnswer(plurale(o.aspettano, ...T.n.taskIs)), T.hover.inQueueOverall(o.inCoda), T.hover.queueView] : []
  if (o && o.aspettano) {
    const vaiCoda = azVai('coda') + info(codaDice)
    archi.push(arco(`M${xh + 22} ${yLead} L${xt - 22} ${yTu + 2}`, 'aspetta', o.aspettano, vaiCoda))
    scritte.push({ gruppo: 'alto', x: (xh + xt) / 2 - 8, y: (yLead + yTu) / 2 + 3, t: T.diagramma.nForYou(o.aspettano), classe: 'aspetta', ancora: 'end', extra: vaiCoda })
  } else archi.push(arco(`M${xt - 22} ${yTu} L${xh + 22} ${yLead - 2}`, o ? (o.stato[0] === 'lavoro' ? 'vivo' : 'fermo') : 'previsto tratto', 0, chatLead + info(T.hover.youTo(f.lead), o ? (o.snodo ? T.hover.nothingWaitingQueue : T.hover.nothingWaitingItsQueue) : T.hover.notOrcaBot, o ? clicChat(o) : '')))
  const u = f.ufficio
  if (u.aspettano) {
    const vaiUfficio = azVista('ufficio', 'aspetta te') + info(T.hover.officeToYou, T.hover.agentsWaitingTerminals(plurale(u.aspettano, ...T.n.agentIs)), T.hover.officeViewWaiting)
    archi.push(arco(`M${xu - 22} ${yLead} L${xt + 22} ${yTu + 2}`, 'aspetta', u.aspettano, vaiUfficio))
    scritte.push({ gruppo: 'alto', x: (xu + xt) / 2 + 8, y: (yLead + yTu) / 2 + 3, t: T.diagramma.nInTerminals(u.aspettano), classe: 'aspetta', ancora: 'start', extra: vaiUfficio })
  } else archi.push(arco(`M${xt + 22} ${yTu} L${xu - 22} ${yLead - 2}`, 'fermo', 0, azVista('ufficio', '') + info(T.hover.youToOffice, T.hover.agentsWorking(plurale(u.agenti, ...T.n.agent), u.lavoro), T.hover.noOneWaitingTerminals, T.hover.officeView)))
  nodi.push({ x: xt, y: Y.tu, w: wt, h: A.tu, forma: 'riga', ico: '·tu', nome: T.diagramma.you, righe: [], classe: 'tu', dice: [T.diagramma.you, o ? (o.aspettano ? T.hover.tasksWaitingIn(plurale(o.aspettano, ...T.n.taskIs), o.snodo ? T.coda.theQueue : T.coda.botQueue(o.nome)) : T.hover.nothingWaitingIn(o.snodo ? T.coda.theQueue : T.coda.botQueue(o.nome))) : '', u.aspettano ? T.hover.agentsWaitingTerminals(plurale(u.aspettano, ...T.n.agentIs)) : T.hover.noAgentWaitingTerminals] })
  nodi.push(
    o
      ? { x: xh, y: Y.lead, w: wh, h: A.lead, k: o.stato[0], forma: 'riga', ico: o.ico, id, nome: o.nome, righe: [o.snodo ? T.diagramma.allBots : T.diagramma.orchestrator, o.stato[1]], azione: chatLead, figli: figliDi(o), ora: f.ora, dice: [o.snodo ? T.hover.queueNode : T.hover.orchestrator(o.nome), o.stato[1], dicePerFigli(o), T.hover.queueLine(o.aspettano, o.inCoda), clicChat(o)], pillola: o.aspettano && o.stato[0] === 'aspetta' ? { azione: azVai('coda'), chiave: 'coda:' + o.nome, dice: [T.hover.tasksWaiting(plurale(o.aspettano, ...T.n.taskIs)), T.hover.queueView] } : null }
      : { x: xh, y: Y.lead, w: wh, h: A.lead, k: 'previsto', forma: 'riga', ico: f.lead, nome: f.lead, righe: [T.diagramma.orchestrator, T.diagramma.notBotYet], classe: 'previsto', dice: [T.hover.orchestrator(f.lead), T.hover.notOrcaBot, T.hover.checkSetting] }
  )
  const statoUfficio = u.aspettano ? `${u.aspettano} ${T.stato.waitingOnYou}` : u.errori ? `${u.errori} ${T.stato.failing}` : T.diagramma.noOneWaiting
  nodi.push({ x: xu, y: Y.lead, w: wu, h: A.lead, k: u.aspettano ? 'aspetta' : u.errori ? 'errore' : u.lavoro ? 'lavoro' : 'fermo', forma: 'riga', ico: '·ufficio', nome: T.diagramma.office, righe: [T.diagramma.ofWorking(u.lavoro, u.agenti), statoUfficio], azione: azVista('ufficio', ''), dice: [T.hover.officeNode, T.hover.agentsWorking(plurale(u.agenti, ...T.n.agent), u.lavoro), statoUfficio, T.hover.officeView] })

  // 2. I bot a cui passa il lavoro: quelli veri e quelli in arrivo, tratteggiati.
  // Fino a `perRiga` stanno su una riga, come sempre. Di più, vanno su più righe in una griglia, e il
  // diagramma si allunga: così le carte non si stringono e i nomi restano interi (al massimo su due righe).
  const n = f.bot.length, per = m.perRiga
  const piu = n > per
  const colonne = Math.max(1, Math.min(n, per)), spazio = piu ? 14 : 8
  // Tra una riga di bot e l'altra serve più posto quando qualcuno ha dei figli appesi sotto.
  const tra = [f.orchestratore, ...f.bot].some((b) => b && figliDi(b)) ? 34 : 24
  const wb = Math.min(m.bot, (W - 12 - (colonne - 1) * spazio) / colonne)
  const passo = piu ? wb + spazio : Math.min(m.passoBot, (W - 12) / Math.max(n, 1))
  const posto = (i) => ({ r: piu ? Math.floor(i / per) : 0, c: piu ? i % per : i })
  const xb = f.bot.map((_, i) => W / 2 + (posto(i).c - (colonne - 1) / 2) * passo)
  // Ogni riga è alta quanto serve al suo nome più lungo: 13 in più se uno va a capo.
  const maxNome = lettereNome(wb)
  const righeBot = Math.max(1, Math.ceil(n / per))
  const altaRiga = Array.from({ length: piu ? righeBot : 1 }, (_, r) => A.bot + (f.bot.some((b, i) => posto(i).r === r && spezza(b.nome, maxNome).length > 1) ? 13 : 0))
  const cima = [Y.bot - A.bot / 2]
  for (let r = 1; r < altaRiga.length; r++) cima.push(cima[r - 1] + altaRiga[r - 1] + tra)
  const ultima = altaRiga.length - 1
  const scende = cima[ultima] + altaRiga[ultima] - (Y.bot + A.bot / 2)
  Y.wk += scende
  // I canali: gli spazi tra una colonna e l'altra. Ci scendono i fili verso le righe sotto la prima (a
  // sinistra nel canale quelli che arrivano dal centro, a destra quelli che vanno ai worker), invece di passare
  // dietro le carte. I fili che fanno la stessa strada si sovrappongono e fanno da dorsale.
  const canale = (c) => W / 2 + (Math.min(c, colonne - 2) - (colonne - 1) / 2) * passo + passo / 2
  const arrivo = f.bot.map((_, i) => (posto(i).r ? canale(posto(i).c) - 3 : xb[i]))
  const mete = [...new Set(arrivo)].sort((x, y) => x - y)
  const filiBot = [], carteBot = []
  f.bot.forEach((b, i) => {
    const { r } = posto(i), x = xb[i], su = cima[r]
    // Dal centro parte un filo per ogni bot della prima riga e uno per ogni canale.
    const xa = xh + (mete.indexOf(arrivo[i]) - (mete.length - 1) / 2) * Math.min(26, (wh - 30) / Math.max(mete.length, 1))
    const chat = azApri(b.chat, 'bot:' + b.nome)
    const filo = chat + info(`${f.lead} ↔ ${b.nome}`, b.stato[1], T.hover.today(messaggi(b.msg)), b.vivo ? T.hover.active15 : '', clicChat(b))
    const via = r ? `M${xa} ${yLeadGiu} L${arrivo[i]} ${cima[0] - 12} V${su - 9} H${x} V${su - 2}` : `M${xa} ${yLeadGiu} L${x} ${su - 2}`
    // I fili accesi si disegnano dopo, sopra quelli fermi che fanno la stessa strada.
    filiBot.push([b.stato[0] === 'aspetta' ? 2 : b.vivo ? 1 : 0, arco(via, b.stato[0] === 'aspetta' ? 'aspetta' : b.vivo ? 'vivo' : 'fermo', b.msg || b.aperti, filo)])
    if (b.msg) scritte.push({ gruppo: 'bot', x: xa + (x - xa) * 0.6, y: yLeadGiu + (su - yLeadGiu) * 0.6 + 3, t: T.diagramma.msgToday(b.msg), classe: b.vivo ? 'vivo' : '', ancora: 'middle', extra: filo })
    // Con le carte strette lo stato si dice in meno lettere.
    const breve = wb < 96 ? b.stato[1].replace(T.stato.workersBusy, wb < 80 ? T.stato.working : T.stato.workersBusy).replace(T.stato.waitingOnYou, T.stato.forYou) : b.stato[1]
    carteBot.push({ x, y: su + altaRiga[r] / 2, w: wb, h: altaRiga[r], k: b.stato[0], ico: b.ico, id, nome: b.nome, aCapo: true, righe: [breve], azione: chat, figli: figliDi(b), ora: f.ora, msg: b.msg ? { n: b.msg, vivo: b.vivo, dice: T.hover.today(messaggi(b.msg)) } : null, dice: [T.hover.botKind(b.nome), b.stato[1], T.hover.today(messaggi(b.msg)), dicePerFigli(b), clicChat(b)] })
  })
  archi.push(...filiBot.sort((x, y) => x[0] - y[0]).map((x) => x[1]))
  nodi.push(...carteBot)

  // 3. I worker con un agente dentro, sotto il bot che li ha mandati.
  const padroni = [...(o ? [{ b: o, x: xh, y: yLeadGiu, r: -1, c: 0 }] : []), ...f.bot.map((b, i) => ({ b, x: xb[i], y: cima[posto(i).r] + altaRiga[posto(i).r], ...posto(i) }))]
  const tutti = padroni.flatMap((p) => p.b.worker.map((w, j) => ({ ...w, padrone: p, voluta: p.b === o ? 0 : p.x + (j - (p.b.worker.length - 1) / 2) * (m.wk + 8) })))
  const mostrati = tutti.slice(0, tutti.length > m.quanti ? m.quanti - 1 : m.quanti)
  const resto = tutti.length - mostrati.length
  const ww = Math.min(m.wk, (W - 12 - (mostrati.length + (resto ? 1 : 0) - 1) * 8) / Math.max(mostrati.length + (resto ? 1 : 0), 1))
  const xw = inFila([...mostrati.map((w) => w.voluta), ...(resto ? [W] : [])], ww)
  const yWk = Y.wk - A.wk / 2
  mostrati.forEach((w, i) => {
    const k = STATO_WORKER[w.stato] || 'fermo'
    const da = w.da ? ' ' + durata((f.ora - w.da) / 1000) : '', per = w.da ? T.tempo.forDur(durata((f.ora - w.da) / 1000)) : ''
    const p = w.padrone, capo = p.b
    const terminale = azApri(w.apri)
    const dice = [T.hover.workerOf(w.nome, capo.nome), `${dici(w.stato)}${per}`, terminale ? T.hover.itsTerminal : '']
    // I worker del bot al centro stanno a sinistra: il loro filo gira attorno ai bot lungo il margine, invece di passarci dietro.
    // Quelli di un bot che ha altre righe di bot sotto scendono per il canale accanto alla sua colonna.
    const via = o && capo === o ? `M${xh - wh / 2} ${Y.lead} H3 V${yWk - 10} H${xw[i]} V${yWk - 2}` : p.r < ultima ? `M${p.x} ${p.y} V${p.y + 8} H${canale(p.c) + 3} V${yWk - 16} H${xw[i]} V${yWk - 2}` : `M${p.x} ${p.y} L${xw[i]} ${yWk - 2}`
    archi.push(arco(via, k === 'lavoro' ? 'vivo' : k === 'aspetta' ? 'aspetta' : k === 'finito' ? 'finito' : k === 'errore' ? 'errore' : 'fermo', 0, terminale + info(`${capo.nome} → ${w.nome}`, `${dici(w.stato)}${per}`, terminale ? T.hover.workerTerminal : '')))
    nodi.push({ x: xw[i], y: Y.wk, w: ww, h: A.wk, k, ico: '·worker', nome: w.nome, righe: [dici(w.stato) + da], azione: terminale, dice })
  })
  if (resto) nodi.push({ x: xw[mostrati.length], y: Y.wk, w: ww, h: A.wk, k: 'previsto', ico: '·worker', nome: `+${resto}`, righe: [T.n.moreWorker[resto === 1 ? 0 : 1]], classe: 'previsto', azione: azVista('ufficio', ''), dice: [`${plurale(resto, ...T.n.moreWorker)}`, T.hover.noRoom, T.hover.officeView] })
  if (!tutti.length) {
    nodi.push({ x: W / 2, y: Y.wk, w: Math.max(m.wk, 168), h: A.wk, k: 'previsto', ico: '·worker', nome: T.diagramma.workers, righe: [T.diagramma.noneWorking], classe: 'previsto', dice: [T.diagramma.workers, T.hover.noWorkerAgent] })
  }
  // 5. Le scritte accanto ai fili restano solo dove non toccano niente: né una carta né un'altra scritta.
  // Quelle in alto («2 per te») hanno sempre il loro posto. I messaggi di oggi tra il centro e i bot stanno sui
  // fili tutti insieme oppure, se anche una sola non ci sta (o i bot sono su più righe), diventano tutti
  // bollini sulle carte: mai metà e metà. Lo stesso per le consegne sotto i bot, che se non ci stanno si
  // leggono nel riquadro al passaggio del mouse; le PR una per una.
  const lc = largo ? 6.8 : 5.9
  const cassa = (l) => {
    const lungo = l.t.length * lc + 4, x0 = l.ancora === 'middle' ? l.x - lungo / 2 : l.ancora === 'end' ? l.x - lungo : l.x
    return [x0, l.y - 9, x0 + lungo, l.y + 2.5]
  }
  const tocca = (a, b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3]
  const pieno = nodi.map((d) => [d.x - d.w / 2 - 2, d.y - d.h / 2 - 2, d.x + d.w / 2 + 2, d.y + d.h / 2 + 2])
  // Anche i nodini appesi sotto un bot occupano posto: una scritta non ci passa sopra.
  for (const d of nodi) {
    const suoi = d.figli ? figliSvg(d.figli, d.x - d.w / 2, d.y + d.h / 2, d.y - d.h / 2, { nome: d.nome, ora: f.ora }) : null
    if (suoi && suoi.cassa) pieno.push(suoi.cassa)
    if (suoi && suoi.vivi) accesi.push(suoi.vivi)
  }
  const libera = (l) => !(cassa(l)[0] < 2 || cassa(l)[2] > W - 2) && !pieno.some((r) => tocca(cassa(l), r))
  const tenute = scritte.filter((l) => l.gruppo === 'alto')
  for (const l of tenute) pieno.push(cassa(l))
  const provaTutte = (gruppo, vietate = false) => {
    const sue = scritte.filter((l) => l.gruppo === gruppo)
    const messe = []
    const stanno = !vietate && sue.every((l) => libera(l) && !messe.some((c) => tocca(cassa(l), c)) && messe.push(cassa(l)))
    if (stanno) {
      tenute.push(...sue)
      pieno.push(...messe)
    }
    return stanno
  }
  if (!provaTutte('bot', piu)) for (const d of carteBot) d.bollino = d.msg


  const etichetta = T.diagramma.ariaLabel(plurale(f.bot.length, ...T.n.otherBot), plurale(tutti.length, ...T.n.worker))
  const taglio = largo ? 'largo' : 'stretto', H = Y.wk + A.wk / 2 + 8
  // Lo strato dei fili viene dopo nel testo ma sta sotto (z-index): è grande quanto il disegno, e `w` dice al
  // CSS quante unità del disegno ci stanno nella sua larghezza.
  return `<svg class="${taglio}" viewBox="0 0 ${W} ${H}" role="group" aria-label="${e(etichetta)}">${archi.join('')}${tenute.map((l) => scritta(l.x, l.y, l.t, l.classe, l.ancora, l.extra)).join('')}${nodi.map(nodo).join('')}</svg><div class="strato ${taglio}" data-g="w:${W}" aria-hidden="true"><svg viewBox="0 0 ${W} ${H}">${sotto.join('')}</svg>${accesi.join('')}</div>`
}

/** Il diagramma nei due tagli (il CSS mostra quello adatto alla larghezza) con la sua legenda. */
export function diagramma(q, ora, vista = {}) {
  const f = { ...flusso(q, ora), ora }
  return `<figure class="diagramma">${disegno(f, false, vista)}${disegno(f, true, vista)}</figure>
    <div class="legenda fili">
      <span class="c-aspetta"><i class="filo spesso"></i>${T.diagramma.legend.waiting}</span>
      <span class="c-lavoro"><i class="filo spesso"></i>${T.diagramma.legend.active}</span>
      <span class="c-finito"><i class="filo medio"></i>${T.diagramma.legend.done}</span>
      <span class="c-filo"><i class="filo"></i>${T.diagramma.legend.quiet}</span>
      <span class="c-lavoro"><i class="pip-l"></i>${T.diagramma.legend.subAgent}</span>
      <span class="muto">${plurale(f.messaggiOggi, ...T.n.messageToday)}</span>
    </div>
    ${comeSiLegge(T.diagramma.help)}`
}

// ---------- la coda: «Decidi adesso», i contatori, le corsie per progetto ----------
// Una voce è una sessione di PromptOps che non è ferma. Pallino, progetto, testo e scadenza li ha già letti il
// plugin dal nome della sessione (src/plugin.js). Qui si disegna. Le opzioni di una domanda sono tasti: un clic
// chiede a PromptOps di copiare l'opzione e aprire la sessione, dove la si incolla o la si sceglie. All'agente
// non arriva niente dal pannello.
const LETTERE = 'ABCDEFGH'
const PRIORITA = T.coda.priority
const STATO_BREVE = { needs_you: ['aspetta', T.stato.waitingOnYou], in_progress: ['lavoro', T.stato.working] }
const SENZA_PROGETTO = T.coda.noProject
const nomeCorsia = (p) => p || SENZA_PROGETTO

/** Il pallino della priorità: il colore, e una forma diversa per i due estremi (P0 con l'anello, P3 vuoto). */
const pallino = (v) => {
  const dice = v.conPallino ? T.coda.priorityLine(v.priorita, PRIORITA[v.priorita]) : T.coda.noPriority
  return `<span class="pal p${v.priorita}${v.conPallino || v.priorita < 3 ? '' : ' senza'}" role="img" aria-label="${dice}" title="${dice}"></span>`
}

const giorniTra = (a, b) => Math.round((new Date(a.getFullYear(), a.getMonth(), a.getDate()) - new Date(b.getFullYear(), b.getMonth(), b.getDate())) / 86_400_000)
/**
 * La scadenza a parole, in inglese come tutto il pannello: «today 17:00», «tomorrow», «in 2 days»,
 * «1 Dec», e «overdue…» quando è passata.
 * `tono`: scaduto, oggi, presto (entro la settimana) o poi. Null: la voce non ha scadenza.
 */
export function scadenzaUmana(v, ora) {
  if (!v.scadenza) return null
  const d = new Date(v.scadenza), adesso = new Date(ora), g = giorniTra(d, adesso)
  const hm = v.conOra ? `${d.getHours()}:${due(d.getMinutes())}` : ''
  if (v.scadenza < ora) return { tono: 'scaduto', testo: g === 0 ? (hm ? T.scad.overdueSince(hm) : T.scad.overdueToday) : g === -1 ? T.scad.overdueYesterday : T.scad.overdueBy(-g) }
  if (g === 0) return { tono: 'oggi', testo: hm ? T.scad.todayAt(hm) : T.scad.today }
  if (g === 1) return { tono: 'presto', testo: hm ? T.scad.tomorrowAt(hm) : T.scad.tomorrow }
  if (g <= 6) return { tono: 'presto', testo: T.scad.inDays(g) }
  return { tono: 'poi', testo: `${d.getDate()} ${MESI[d.getMonth()]}${d.getFullYear() === adesso.getFullYear() || g < 300 ? '' : ' ' + d.getFullYear()}` }
}
const scadenza = (v, ora) => {
  const s = scadenzaUmana(v, ora)
  return s ? `<span class="scad ${s.tono}" title="${T.scad.due(e(giornoOra(v.scadenza, ora).replace(/ ?23:59$/, '') || T.scad.today))}">${e(s.testo)}</span>` : ''
}
/** Da quanto aspetta (o da quanto è in questo stato): dal momento che il plugin l'ha visto. Vuoto: non si sa. */
const eta = (v, ora) => (v.da ? durata((ora - v.da) / 1000) : '')

/** Le domande di una voce. */
const quesitiDi = (v) => (v.domanda && Array.isArray(v.domanda.domande) ? v.domanda.domande : [])

/**
 * Dove si ricorda una scelta: la voce, l'evento della domanda (una domanda nuova è un evento nuovo) e quale
 * domanda; per una domanda a più scelte anche l'opzione.
 */
export const chiaveScelta = (uid, evento, q, o) => `${uid}:${evento}:${q}${o === undefined ? '' : ':' + o}`

/**
 * La scelta di una domanda che ha un esito: sempre una sola, l'ultima premuta, anche quando se ne possono scegliere
 * più d'una. Ogni clic sostituisce quello che PromptOps ha copiato, quindi segnarne due direbbe una cosa falsa.
 */
const esitiDomanda = (v, q, x, esiti) => [esiti[chiaveScelta(v.uid, v.domanda.evento, q)]].filter((es) => es && x.opzioni[es.o])

/** Cosa dice una domanda dopo il clic su una sua opzione: copiata, e la sessione `chi` è aperta. */
const esitoScelta = (opzione, chi) => `<p class="dopo-scelta c-aspetta" role="status">${T.coda.answerThere(`«${e(opzione.etichetta)}»`, e(chi))}</p>`

/**
 * Le domande aperte di una voce: per ogni domanda il suo testo e un tasto per opzione, con la consigliata in
 * evidenza (quella che finisce con «(Recommended)»); più domande, un gruppo per domanda. Il tasto porta solo i
 * numeri della scelta (voce, evento, domanda, opzione): nessun testo dell'agente finisce negli attributi. Una
 * domanda senza opzioni (un permesso) resta testo. Il contesto (chi aspetta, quando non c'è una domanda) si
 * mostra solo allora. `dove` distingue i tasti della stessa voce in «Decide now» e nella sua corsia; `esiti`
 * sono le scelte già premute, per `chiaveScelta`.
 */
function domanda(v, dove, esiti) {
  const d = v.domanda
  const quesiti = quesitiDi(v)
  if (!d || !(quesiti.length || d.contesto)) return `<p class="chiede muto">${T.coda.noQuestion}</p>`
  if (!quesiti.length) return `<p class="contesto">${e(d.contesto)}</p>`
  const molti = quesiti.length > 1
  return `<div class="quesiti">${quesiti
    .map((x, q) => {
      const fatti = esitiDomanda(v, q, x, esiti || {})
      const tasti = x.opzioni.map((o, i) => {
        const si = x.consigliata === i
        const premuta = fatti.some((es) => es.o === i)
        const dice = `${LETTERE[i] || '·'}: ${o.etichetta}${si ? ` (${T.coda.recommended})` : ''}. ${T.coda.copiesAndOpens(v.bot)}`
        return `<button type="button" class="scelta${si ? ' si' : ''}${premuta ? ' premuta aperta' : ''}" data-scelta="${e(v.uid)}" data-evento="${e(d.evento)}" data-q="${q}" data-o="${i}" data-k="scelta:${dove}:${e(v.uid)}:${q}:${i}" title="${e(dice)}"${premuta ? ' aria-current="true"' : ''}><b class="lettera" aria-hidden="true">${LETTERE[i] || '·'}</b><span class="op-testo">${e(o.etichetta)}${o.dettaglio ? `<span class="spiega">${e(o.dettaglio)}</span>` : ''}</span>${si ? `<span class="consigliata">${T.coda.recommended}</span>` : ''}</button>`
      })
      const nota = x.multi ? `<p class="muto nota-multi">${T.coda.pickMany}</p>` : ''
      const testa = x.intestazione && x.intestazione !== x.chiede ? `<span class="muto">${e(x.intestazione)} · </span>` : ''
      return `<div class="quesito" role="group" aria-label="${e(x.chiede)}"><p class="chiede">${molti ? `<b class="num">${q + 1}.</b> ` : ''}${testa}${e(x.chiede)}</p>${tasti.length ? `<div class="scelte">${tasti.join('')}</div>${nota}` : ''}${fatti.map((es) => esitoScelta(x.opzioni[es.o], v.bot)).join('')}</div>`
    })
    .join('')}</div>`
}

/** Dove si risponde a una voce: la sua sessione, in PromptOps. */
const versoChat = (v) => ({ azione: azApri({ sessione: v.sessione }), dice: T.coda.answerIn(v.bot) })

/**
 * Una decisione in cima: la testa (progetto, scadenza, titolo) è un tasto che apre la sessione, sotto ci sono
 * le domande coi loro tasti, in fondo il link alla sessione. Una carta senza opzioni lo mostra sempre.
 */
function decisione(v, ora, verso, esiti) {
  const da = eta(v, ora)
  const conTasti = quesitiDi(v).some((x) => x.opzioni.length)
  return `<li class="dec p${v.priorita}${conTasti ? ' con-tasti' : ''}"><button type="button" class="dec-tasto"${verso.azione} data-k="dec:${e(v.uid)}" title="${e(verso.dice)}">
    <span class="dec-testa">${pallino(v)}<span class="prog taglia">${e(nomeCorsia(v.progetto))}</span>${scadenza(v, ora)}</span>
    <span class="dec-cosa">${e(v.testo)}</span>
  </button>
  <div class="dec-domande">${domanda(v, 'dec', esiti)}</div>
  <div class="dec-piede">${da ? `<span class="muto num">${T.coda.waiting(da)}</span>` : ''}<button type="button" class="va collega"${verso.azione} data-k="va:${e(v.uid)}">${e(verso.dice)} ›</button></div></li>`
}

/** Una voce in corsia: pallino, testo senza il progetto, stato breve, età, scadenza. Un clic apre la domanda. */
function voceCorsia(v, ora, aperta, verso, esiti) {
  const [k, testo] = STATO_BREVE[v.stato] || [chiave((STATO_ITEM[v.stato] || ['fermo'])[0]), (STATO_ITEM[v.stato] || [0, v.stato])[1]]
  const da = eta(v, ora), id = `task-${v.numero}`
  return `<li class="voce p${v.priorita}${v.conPallino || v.priorita < 3 ? '' : ' grigia'}${aperta ? ' aperta' : ''}"><button type="button" class="voce-testa" data-voce="${e(v.uid)}" data-k="voce:${e(v.uid)}" aria-expanded="${aperta ? 'true' : 'false'}" aria-controls="${id}">${pallino(v)}<span class="cosa">${e(v.testo)}</span><span class="sotto"><span class="st c-${k}">${e(testo)}</span>${da ? `<span class="num">${T.coda.forDur(da)}</span>` : ''}${scadenza(v, ora)}</span></button>
    <div class="dettaglio" id="${id}"${aperta ? '' : ' hidden'}>${v.stato === 'needs_you' ? domanda(v, 'voce', esiti) : ''}${v.chi ? `<div class="muto">${e(v.chi)}</div>` : ''}<button type="button" class="collega"${verso.azione}>${e(verso.dice)} ›</button></div></li>`
}

const FILTRI = { oggi: (v) => v.oggi, decidere: (v) => v.stato === 'needs_you', corso: (v) => v.stato === 'in_progress' }
const NIENTE = T.coda.nothing

/**
 * Le corsie: le voci raggruppate per progetto, nell'ordine deciso dal plugin, già in ordine di priorità.
 * `filtro` è «oggi», «decidere», «corso» o niente; `progetto` tiene una corsia sola (undefined: tutte).
 */
export function corsie(c, filtro = '', progetto = undefined) {
  const passa = FILTRI[filtro] || (() => true)
  return (c.progetti || [])
    .filter((p) => progetto === undefined || p === progetto)
    .map((p) => {
      const tutte = c.voci.filter((v) => v.progetto === p)
      return { progetto: p, nome: nomeCorsia(p), aperti: tutte.length, voci: tutte.filter(passa) }
    })
    .filter((x) => x.voci.length)
}

/** I tre contatori: oggi, da decidere, in corso. Si premono: filtrano le corsie. */
function contatori(c, filtro) {
  const uno = (id, n, nome, k) => `<button type="button" class="conto-coda c-${k}${n ? '' : ' zero'}" data-filtro-coda="${filtro === id ? '' : id}" data-k="conto:${id}" aria-pressed="${filtro === id}" title="${filtro === id ? T.coda.clearFilter : T.coda.showOnly}"><b class="num">${n}</b><span>${nome}</span></button>`
  return `<div class="conti" role="group" aria-label="${T.coda.threeNumbers}">${uno('oggi', c.oggi, T.coda.today, 'p0')}${uno('decidere', c.aspettano, T.coda.toDecide, 'aspetta')}${uno('corso', c.inCorso, T.stato.inProgress, 'lavoro')}</div>`
}

/**
 * La vista «Coda». Dall'alto: «Decidi adesso» (al massimo cinque), i tre contatori, i filtri, le corsie.
 * `vista`: filtro («oggi», «decidere», «corso»), progetto (una corsia sola), chiuse (le corsie richiuse,
 * ricordate nello storage del plugin), aperte (le voci con la domanda aperta), esiti (le scelte premute).
 */
export function coda(q, ora, vista = {}) {
  const c = q.coda
  if (!c.presente) return `<p class="niente">${T.coda.noSnapshot}</p>`
  if (!c.voci.length) return `<div class="quieto"><b>${T.coda.empty}</b><span>${T.coda.noSession}</span></div>`
  const verso = (v) => versoChat(v)
  const cosa = T.coda.project
  const perUid = new Map(c.voci.map((v) => [v.uid, v]))
  const prime = c.decidi.map((uid) => perUid.get(uid)).filter(Boolean)
  const filtro = vista.filtro in FILTRI ? vista.filtro : ''
  const progetto = typeof vista.progetto === 'string' && c.progetti.includes(vista.progetto) ? vista.progetto : undefined
  const chiuse = new Set(vista.chiuse || []), aperte = new Set(vista.aperte || [])
  const esiti = vista.esiti || {}
  const fila = corsie(c, filtro, progetto)
  const quante = fila.reduce((n, x) => n + x.voci.length, 0)

  const decidi = prime.length
    ? `<ol class="decidi">${prime.map((v) => decisione(v, ora, verso(v), esiti)).join('')}</ol>
      <p class="sola-lettura muto">${T.coda.readOnly}${c.aspettano > prime.length ? T.coda.otherWait(c.aspettano - prime.length) : ''}</p>`
    : `<div class="quieto"><b>${T.coda.nothingToDecideToday}</b><span>${T.coda.whenChoice}</span></div>`

  const tasto = (id, nome, n) => `<button type="button" data-filtro-coda="${id}" data-k="filtro:${id || 'tutto'}" aria-pressed="${filtro === id && (id || progetto === undefined)}">${nome} <b class="num">${n}</b></button>`
  const scelta = `<label class="scegli"><span class="suono">${T.coda.labelProject}</span><select data-filtro-progetto data-k="filtro:progetto"${progetto === undefined ? '' : ' class="scelto"'}><option value="·tutti"${progetto === undefined ? ' selected' : ''}>${T.coda.allOf(cosa)}</option>${c.progetti.map((p) => `<option value="${e(p)}"${p === progetto ? ' selected' : ''}>${e(nomeCorsia(p))} (${c.voci.filter((v) => v.progetto === p).length})</option>`).join('')}</select></label>`
  const filtri = `<div class="filtri-coda" role="group" aria-label="${T.coda.filtersLabel}">${tasto('', T.coda.all, c.voci.length)}${tasto('decidere', T.coda.toDecide, c.aspettano)}${scelta}</div>`

  const corsia = (x) => {
    const chiusa = chiuse.has(x.progetto) && progetto === undefined
    const urgenti = [0, 1].map((p) => [p, x.voci.filter((v) => v.priorita === p).length]).filter(([, n]) => n)
    const id = 'corsia-' + (c.progetti.indexOf(x.progetto) + 1)
    return `<section class="corsia${chiusa ? ' chiusa' : ''}"><h3><button type="button" class="corsia-testa" data-corsia="${e(x.progetto)}" data-k="corsia:${e(x.progetto)}" aria-expanded="${chiusa ? 'false' : 'true'}" aria-controls="${id}"><span class="apre" aria-hidden="true">${chiusa ? '▸' : '▾'}</span><span class="nome taglia">${e(x.nome)}</span>${urgenti.length ? `<span class="urgenti">${urgenti.map(([p, n]) => `<span class="u" title="${n} ${PRIORITA[p]}"><span class="pal p${p}" aria-hidden="true"></span><span class="num">${n}</span><span class="suono"> ${PRIORITA[p]}</span></span>`).join('')}</span>` : ''}<span class="quanti num" title="${plurale(x.aperti, ...T.n.openItem)}">${x.voci.length === x.aperti ? x.aperti : T.coda.nOf(x.voci.length, x.aperti)}</span></button></h3>
      <ol class="voci" id="${id}"${chiusa ? ' hidden' : ''}>${x.voci.map((v) => voceCorsia(v, ora, aperte.has(v.uid), verso(v), esiti)).join('')}</ol></section>`
  }
  const vuoto = `<div class="quieto"><b>${NIENTE[filtro]}${progetto === undefined ? '' : T.coda.inLane(e(nomeCorsia(progetto)))}</b><span><button type="button" class="collega" data-filtro-coda="">${T.coda.showWhole}</button></span></div>`

  return `<div class="vcoda">
    <section class="vc-decidi" id="decidi" tabindex="-1" aria-label="${T.coda.decideNow}">
      <h2>${T.coda.decideNow}${prime.length ? ` <small class="num">${c.aspettano > prime.length ? T.coda.nOf(prime.length, c.aspettano) : prime.length}</small>` : ''}</h2>
      ${decidi}
    </section>
    <section class="vc-tutto" aria-label="${T.coda.wholeBy(cosa)}">
      ${contatori(c, filtro)}
      <h2>${T.coda.by(cosa)} <small class="num">${filtro || progetto !== undefined ? T.coda.nOf(quante, c.voci.length) : `${c.voci.length} ${T.stato.open}`}</small></h2>
      ${filtri}
      <div class="corsie">${fila.map(corsia).join('') || vuoto}</div>
      <p class="legenda-p muto" aria-hidden="true">${PRIORITA.map((t, p) => `<span><span class="pal p${p}"></span>${t}</span>`).join('')}</p>
    </section>
  </div>`
}

/**
 * La coda in breve, in fondo alla Panoramica: i tre numeri e i titoli di «Decidi adesso».
 * Tutto il resto è nella vista «Coda», a un clic.
 */
export function codaInBreve(q, ora) {
  const c = q.coda
  const apre = `<section class="coda c-${c.decidi.length ? 'aspetta' : 'quieto'}" id="coda" aria-label="${T.coda.inShort(laCoda())}"><h3 class="coda-testa"><span class="t">${laCoda().replace(/^t/, 'T')}</span></h3>`
  if (!c.presente) return `${apre}<p class="niente">${T.coda.noSnapshot}</p></section>`
  if (!c.voci.length) return `${apre}<p class="niente">${T.coda.noSession}</p></section>`
  const perUid = new Map(c.voci.map((v) => [v.uid, v]))
  const prime = c.decidi.map((uid) => perUid.get(uid)).filter(Boolean)
  const numero = (n, nome, k) => `<span class="c-${k}${n ? ' vivo' : ''}"><b class="num">${n}</b> ${nome}</span>`
  return `${apre}<p class="breve-numeri">${numero(c.oggi, T.coda.today, 'p0')}<span class="muto" aria-hidden="true">·</span>${numero(c.aspettano, T.coda.toDecide, 'aspetta')}<span class="muto" aria-hidden="true">·</span>${numero(c.inCorso, T.stato.inProgress, 'lavoro')}</p>
    ${prime.length ? `<ol class="breve">${prime.map((v) => `<li>${pallino(v)}<span class="cosa taglia">${v.progetto ? `<span class="prog">${e(v.progetto)}</span> ` : ''}${e(v.testo)}</span>${scadenza(v, ora)}</li>`).join('')}</ol>` : `<p class="muto breve-niente">${T.coda.briefNothing}</p>`}
    <button type="button" class="tasto apri-coda"${azVista('coda')}>${T.coda.openQueue}</button></section>`
}

/**
 * La scheda di una sessione nella Panoramica: chi è, in che stato e da quanto, cosa ti chiede, e i sub-agenti che
 * ha avviato. Una riga che direbbe solo «niente» non si scrive.
 */
function tabellaBot(b, ora, n, q) {
  const [k, testo] = statoBot(b)
  const testa = `<div class="bot-testa">${ritratto({ nome: b.nome, ico: chiaveIcona(b), bot: true })}<div class="bot-chi"><div class="bot-riga"><span class="bot-nome taglia">${e(b.nome)}</span><span class="stato ${k}">${segno(k)}${e(testo)}</span></div><p class="bot-cosa">${e(b.specialita)}</p><button type="button" class="collega chat"${azApri(chatDi(b))}>${T.bot.openChat}</button></div></div>`
  const secondi = b.da ? (ora - b.da) / 1000 : null
  const sessione = `<span class="c-${chiave(b.stato)} vivo">${e(dici(b.stato, b.statoParola))}</span>${secondi === null ? '' : T.tempo.forDur(durata(secondi))}`
  const conSegno = fornitoreDi(b) !== 'altri'
  const scheda = `<span class="stat">${rigaStat('agente', T.stat.agent, conSegno ? `${marchio(fornitoreDi(b), { vivo: b.stato === 'al lavoro', loghi: conLoghi(q), dice: b.agente, solo: true })} ${e(b.agente)}` : e(b.agente))}${rigaStat('sessione', T.stat.session, sessione)}</span>`
  const chiude = (resto) => `<article class="bot box c-${k}${k === 'fermo' ? '' : ' acceso'}" data-bot="${e(b.nome)}" tabindex="-1"><span class="tag">${nn(n)} ${T.bot.tag}</span>${testa}${scheda}${resto}</article>`
  const riga = (nome, valore, vuota = false) => (vuota ? '' : `<tr><th scope="row">${nome}</th><td>${valore}</td></tr>`)

  // Cosa ti chiede: le domande aperte della sessione (con l'intestazione), un permesso, o chi aspetta senza dire cosa.
  const v = q.coda.voci.find((x) => x.uid === b.id)
  const quesiti = v && v.domanda ? v.domanda.domande : []
  const chiede = v && v.stato === 'needs_you'
    ? `<span class="c-aspetta vivo">${plurale(Math.max(1, quesiti.length), ...T.n.question)} ${T.bot.forYou}</span> · <button type="button" class="collega"${azVai('coda')}>${T.bot.goQueue}</button>${quesiti.length ? `<ul class="righe">${quesiti.slice(0, 4).map((x) => `<li class="c-aspetta"><span class="m" aria-hidden="true">◆</span><span>${x.intestazione && x.intestazione !== x.chiede ? `<span class="muto">${e(x.intestazione)} · </span>` : ''}${e(x.chiede)}${x.opzioni.length ? ` <span class="muto">· ${plurale(x.opzioni.length, ...T.n.option)}</span>` : ''}</span></li>`).join('')}</ul>` : v.domanda && v.domanda.contesto ? `<ul class="righe"><li class="c-aspetta"><span class="m" aria-hidden="true">◆</span><span>${e(v.domanda.contesto)}</span></li></ul>` : ''}`
    : ''

  // I sub-agenti che la sessione ha avviato: quanti e in che stato, poi uno per riga.
  const figli = b.figli || [], totali = contaFigli(figli)
  const SEGNO_FIGLIO = { lavoro: 'lavoro', aspetta: 'aspetta', finito: 'finito', errore: 'errore', fermo: 'fermo' }
  const righeFigli = figli.slice(0, 6).map((f) => {
    const kk = SEGNO_FIGLIO[f.stato] || 'fermo'
    return `<li class="c-${kk}">${segno(kk)}<span><span class="nome-figlio">${e(f.nome)}</span> <span class="vivo">${STATO_FIGLIO[f.stato] || e(f.stato)}${f.da ? T.tempo.forDur(durata((ora - f.da) / 1000)) : ''}</span>
      <span class="etichette"><span class="etichetta">${TIPO_FIGLIO[f.tipo] || TIPO_FIGLIO.agente}</span>${f.agente ? `<span class="etichetta">${e(f.agente)}</span>` : ''}</span></span></li>`
  }).join('')
  const lavori = figli.length
    ? `<b class="num">${figli.length + (b.altriSub || 0)}</b> ${T.bot.started}: ${[['lavoro', T.stato.working, 'lavoro'], ['aspetta', T.stato.waitingOnYou, 'aspetta'], ['errore', T.stato.failed, 'errore']].map(([st, t, kk]) => [figli.filter((f) => f.stato === st).length, t, kk]).filter(([x]) => x).map(([x, t, kk]) => `<span class="c-${kk} vivo">${x} ${t}</span>`).concat(totali.fatti ? [`<span class="muto">${totali.fatti} ${T.stato.idle}</span>`] : []).join(', ')}<ul class="righe">${righeFigli}${figli.length > 6 ? `<li class="muto"><span></span><span>${T.bot.andMore(figli.length - 6)}</span></li>` : ''}${b.altriSub ? `<li class="muto"><span></span><span>${T.bot.notShown(b.altriSub)}</span></li>` : ''}</ul>`
    : ''
  const adesso = `<span class="c-${k} vivo">${e(testo)}</span>${secondi === null ? '' : `<span class="muto">${T.tempo.forDur(durata(secondi))}</span>`}`

  return chiude(`<table class="tab"><tbody>${riga(T.bot.rows.now, adesso)}${riga(T.bot.rows.asks, chiede, !chiede)}${riga(T.bot.rows.spawned, lavori, !figli.length)}</tbody></table>`)
}

export function tabelle(q, ora) {
  return `<h2>${T.bot.title} <small>${T.bot.nActive(q.bot.length)}</small></h2>
    <div class="bots">${q.bot.map((b, i) => tabellaBot(b, ora, i, q)).join('')}</div>
    ${q.bot.length ? '' : `<p class="niente">${T.bot.noBots}</p>`}`
}

/** Dall'alto: il diagramma, poi le schede delle sessioni, poi la coda in breve; intera, nella vista «Coda». */
export function panoramica(q, ora, vista = {}) {
  return `<h2>${T.who} <small>${T.panoramica.between}</small></h2>
    ${diagramma(q, ora, vista)}
    ${tabelle(q, ora)}
    <div class="coda-sola box c-quieto">${codaInBreve(q, ora)}</div>`
}

// ---------- Flussi ----------
// In PromptOps gli agenti non si scrivono messaggi: qui ci sono i cambi di stato che il plugin ha visto tra un quadro
// e il successivo (partito, aspetta te, finito, errore), gli ultimi cinquanta, tenuti in memoria finché l'app è aperta.
export const TIPI = {
  avviato: [T.flussi.type.started, 'lavoro', '→'],
  attesa: [T.flussi.type.waiting, 'aspetta', '?'],
  finito: [T.flussi.type.done, 'finito', SEGNI.finito],
  errore: [T.flussi.type.error, 'errore', SEGNI.errore]
}

export function flussi(q, ora, vista = {}) {
  const tipo = vista.tipo || ''
  const scelti = q.messaggi.filter((m) => !tipo || m.tipo === tipo)
  const mostrati = vista.tutti ? scelti : scelti.slice(0, 8)
  const riga = (m) => {
    const [nome, k, d] = TIPI[m.tipo] || [m.tipo, 'fermo', SEGNI.fermo]
    return `<li><span class="segno c-${k}" role="img" aria-label="${e(nome)}" title="${e(nome)}">${d}</span>
      <span class="chi taglia c-${k}">${e(m.da.nome)}<span class="freccia">→</span>${e(m.a.nome)}</span><span class="ora">${giornoOra(m.quando, ora)}</span>
      <span class="testo">${m.oggetto ? `<b>${e(m.oggetto)}.</b> ` : ''}${e(m.primaRiga)}</span></li>`
  }
  const filtri = Object.keys(TIPI).map((t) => [t, q.messaggi.filter((m) => m.tipo === t).length]).filter(([, n]) => n)
  return `<h2>${T.who}</h2>
    ${diagramma(q, ora, vista)}
    <h2>${T.flussi.recent} <small class="num">${q.messaggi.length}</small></h2>
    ${q.messaggi.length ? `<div class="filtri legenda"><button type="button" data-filtro-tipo="" aria-pressed="${!tipo}"><i></i>${T.flussi.all} <b>${q.messaggi.length}</b></button>${filtri.map(([t, n]) => `<button type="button" class="c-${TIPI[t][1]}" data-filtro-tipo="${t}" aria-pressed="${tipo === t}"><i></i>${TIPI[t][0]} <b>${n}</b></button>`).join('')}</div>
    <ul class="posta">${mostrati.map(riga).join('')}</ul>
    ${scelti.length > 8 ? `<button class="piu tasto" type="button" data-tutti="${vista.tutti ? '' : '1'}">${vista.tutti ? T.flussi.showLast8 : T.flussi.showAll(scelti.length)}</button>` : ''}` : `<p class="niente">${T.flussi.noMessages}</p>`}
    ${comeSiLegge(T.flussi.note)}`
}

// ---------- Ufficio ----------
const PESO = { 'aspetta te': 0, errore: 1, 'al lavoro': 2, finito: 3, fermo: 4 }
/** Da quanto un agente è in questo stato, in parole. Senza un momento noto, solo lo stato. */
const daQuanto = (a, ora) => {
  const secondi = a.da ? (ora - a.da) / 1000 : null
  if (secondi === null) return dici(a.stato, a.statoParola)
  return a.stato === 'al lavoro' ? T.ufficio.workingFor(durata(secondi)) : a.stato === 'aspetta te' ? T.ufficio.waitingFor(durata(secondi)) : T.ufficio.idleFor(dici(a.stato, a.statoParola), durata(secondi))
}
/** La scheda di un agente nell'elenco: foto profilo, chi è e cosa fa. Un clic apre la sua sessione. */
function scrivania(a, ora, n = 0, q = null) {
  const k = chiave(a.stato)
  const viva = k === 'lavoro' || k === 'aspetta' || k === 'errore'
  // La CLI la dice il segno nel cartellino; la parola resta per chi un segno non ce l'ha.
  const tipo = cheCosa(a, q)
  const fa = a.stato === 'aspetta te' && a.domanda ? a.domanda : a.dettaglio
  return `<li><button type="button" class="scrivania carta c-${k} ${k}${viva ? ' viva' : ' ferma'}"${apri({ sessione: a.sessione })}>
    <span class="tag">${nn(n)} ${e(tipo)}</span>
    <span class="chi">${ritratto({ nome: a.nome, bot: a.bot, ico: a.nome, ...cartDi(a, q) })}
      <span class="nome taglia">${e(a.nome)}</span>
      <span class="s taglia">${segno(k)} <span class="da">${e(daQuanto(a, ora))}</span></span>
      ${fa ? `<span class="fa">${e(fa)}</span>` : ''}</span>
    ${a.padre ? `<span class="meta"><span>${e(T.ufficio.of(a.padre))}</span></span>` : ''}
  </button></li>`
}

/**
 * L'Office. Di solito è la mappa dall'alto (una stanza per progetto, un avatar per sessione e per sub-agente);
 * con `vista.lista` l'elenco di schede. I filtri per stato e per fornitore valgono per tutte e due.
 * `vista.scelto`: l'agente di cui è aperta la scheda sotto la mappa.
 */
export function ufficio(q, ora, vista = {}) {
  const filtro = vista.stato || ''
  // Dal tabellone si arriva anche filtrati per fornitore.
  const fornitore = FORNITORI.some(([id]) => id === vista.fornitore) ? vista.fornitore : ''
  const tutti = q.progetti.flatMap((p) => p.agenti).filter((a) => !fornitore || fornitoreDi(a) === fornitore)
  const nomeFornitore = !fornitore ? '' : fornitore === 'altri' ? NOME_FORNITORE.altri : nomeCli(fornitore, tutti, conLoghi(q))
  const conta = (s) => tutti.filter((a) => a.stato === s).length
  const stati = ['al lavoro', 'aspetta te', 'errore', 'finito', 'fermo'].filter(conta)
  const ordine = (x, y) => (PESO[x.stato] ?? 9) - (PESO[y.stato] ?? 9)
  // Le stanze restano nell'ordine del plugin (quello della coda): non si spostano quando qualcuno cambia stato.
  const piene = q.progetti
    .map((p) => ({ ...p, tutti: p.agenti.length, agenti: p.agenti.filter((a) => (!filtro || a.stato === filtro) && (!fornitore || fornitoreDi(a) === fornitore)).map((a) => ({ ...a, chiave: chiaveAgente(a, p.nome) })) }))
    .filter((p) => p.agenti.length)
  const filtri = `<div class="filtri legenda"><button type="button" data-filtro-stato="" aria-pressed="${!filtro}"><i></i>${T.coda.all} <b>${tutti.length}</b></button>${fornitore ? `<button type="button" class="c-menta" data-vista="ufficio" data-stato="${e(filtro)}" data-fornitore="" aria-pressed="true" aria-label="${e(T.ufficio.onlyAria(nomeFornitore))}">${marchio(fornitore, { loghi: conLoghi(q), dice: nomeFornitore })}${T.ufficio.only}</button>` : ''}${stati.map((s) => `<button type="button" class="c-${chiave(s)}" data-filtro-stato="${s}" aria-pressed="${filtro === s}"><i></i>${dici(s)} <b>${conta(s)}</b></button>`).join('')}</div>`
  const modo = `<div class="modo-ufficio" role="group" aria-label="${T.ufficio.howToShow}"><button type="button" data-ufficio-lista="" data-k="modo:mappa" aria-pressed="${!vista.lista}">${T.ufficio.map}</button><button type="button" data-ufficio-lista="1" data-k="modo:lista" aria-pressed="${Boolean(vista.lista)}">${T.ufficio.list}</button></div>`
  if (vista.lista) {
    return `${filtri}${modo}
    <div class="uffici">${piene.map((p, i) => `<fieldset class="stanza"><legend><span class="t">${nn(i)} ${e(p.nome)}</span> <span>${plurale(p.tutti, ...T.n.agent)}, ${plurale(p.schede.length, ...T.n.tab)}</span></legend><ul class="scrivanie">${[...p.agenti].sort(ordine).map((a, j) => scrivania(a, ora, j, q)).join('')}</ul></fieldset>`).join('') || `<p class="niente">${T.ufficio.noAgents}</p>`}</div>
    ${comeSiLegge(`${T.ufficio.notes} ${T.ufficio.clickDesk}`)}`
  }
  const stanze = piene.map((p) => ({ nome: p.nome, schede: p.schede.length, agenti: p.agenti }))
  // Chi è appena uscito resta un attimo nella sua stanza, per andarsene con la sua animazione.
  for (const u of vista.partiti || []) {
    const stanza = stanze.find((x) => x.nome === u.progetto)
    if (stanza && !stanza.agenti.some((a) => a.chiave === u.chiave)) stanza.agenti.push({ ...u, esce: true })
  }
  if (!stanze.length) return `${filtri}${modo}<p class="niente">${T.ufficio.noAgents}</p>`
  const scelto = vista.scelto ? stanze.flatMap((x) => x.agenti.map((a) => ({ a, stanza: x.nome }))).find((x) => x.a.chiave === vista.scelto && !x.a.esce) : null
  const dati = { q, ora, entrati: vista.entrati || [], scelto: scelto ? scelto.a.chiave : '' }
  return `${filtri}${modo}
    <figure class="mappa">${mappa(stanze, false, dati)}${mappa(stanze, true, dati)}</figure>
    <div class="legenda mappa-legenda">
      <span class="c-lavoro"><i class="pip-l"></i>${T.ufficio.legend.working}</span>
      <span class="c-aspetta"><i class="pip-l"></i>${T.ufficio.legend.waiting}</span>
      <span class="c-errore"><i class="pip-l"></i>${T.ufficio.legend.error}</span>
      <span class="c-quieto"><i class="pip-l vuoto"></i>${T.ufficio.legend.couch}</span>
      <span class="c-lavoro"><i class="pip-l tondo"></i>${T.diagramma.legend.subAgent}</span>
      <span class="c-lavoro"><i class="filo spesso"></i>${T.ufficio.legend.messages}</span>
    </div>
    ${scelto ? schedaAgente(scelto.a, scelto.stanza, dati) : `<p class="come muto">${T.ufficio.clickAvatar}</p>`}
    ${comeSiLegge(`${T.ufficio.mapHelp} ${T.ufficio.notes}`)}`
}

// ---------- Office: la mappa dall'alto ----------
// Disegno originale, a mano, nello stile del pannello: stanze a bordo sottile col cartellino, pavimento a
// puntini, scrivanie e divano fatti di rettangoli. Tutto SVG, in due tagli come il diagramma.
/** Chi è un agente da un quadro all'altro: la sessione, e per un sub-agente anche il suo id. */
export const chiaveAgente = (a, progetto) => (a.bot ? `bot:${progetto}/${a.nome}` : a.terminale || `${progetto}/${a.nome}`)
const SVEGLIO = (a) => a.stato === 'al lavoro' || a.stato === 'aspetta te' || a.stato === 'errore'
/** Un posto alla scrivania e uno sul divano. */
const POSTO = { w: 50, h: 58, lato: 26 }, DIVANO = { w: 21, lato: 17 }

/**
 * Dove sta ogni cosa: le stanze in colonne (due nel pannello stretto, quattro in quello largo), ognuna
 * nella colonna più corta; dentro, in alto le scrivanie di chi è sveglio (lavora, aspetta, è in errore) e
 * in basso il divano di chi è fermo o ha finito. Funzione pura: serve anche alle prove.
 */
export function pianta(stanze, largo) {
  const W = largo ? 900 : 340, colonne = largo ? 4 : 2, spazio = 8
  const w = (W - spazio * (colonne + 1)) / colonne
  const perRiga = Math.max(1, Math.floor((w - 10) / POSTO.w)), perDivano = Math.max(1, Math.floor((w - 10) / DIVANO.w))
  const alte = Array.from({ length: colonne }, () => spazio)
  const messe = stanze.map((st) => {
    const svegli = st.agenti.filter(SVEGLIO), quieti = st.agenti.filter((a) => !SVEGLIO(a))
    const righe = Math.ceil(svegli.length / perRiga), sedute = Math.ceil(quieti.length / perDivano)
    const h = 22 + righe * POSTO.h + (righe && sedute ? 7 : 0) + sedute * DIVANO.w + 8
    const c = alte.indexOf(Math.min(...alte))
    const x = spazio + c * (w + spazio), y = alte[c]
    alte[c] += h + spazio
    const yDivano = y + 22 + righe * POSTO.h + (righe && sedute ? 7 : 0)
    const posti = [
      ...svegli.map((a, i) => ({ a, seduto: true, lato: POSTO.lato, sx: x + 5 + (i % perRiga) * POSTO.w, sy: y + 22 + Math.floor(i / perRiga) * POSTO.h })).map((p) => ({ ...p, x: p.sx + (POSTO.w - POSTO.lato) / 2, y: p.sy + 16 })),
      ...quieti.map((a, i) => ({ a, seduto: false, lato: DIVANO.lato, sx: x + 5 + (i % perDivano) * DIVANO.w, sy: yDivano + Math.floor(i / perDivano) * DIVANO.w })).map((p) => ({ ...p, x: p.sx + 2, y: p.sy + 2 }))
    ]
    return { nome: st.nome, schede: st.schede, x, y, w, h, yDivano: sedute ? yDivano : null, righeDivano: sedute, posti }
  })
  return { W, H: Math.max(...alte), stanze: messe }
}

/** Un avatar è appena entrato o sta uscendo: per quell'attimo si muove tutto intero. */
const mossaDi = (a, dati) => (a.esce ? ' esce' : dati.entrati.includes(a.chiave) ? ' entra' : '')
/**
 * Quello che in un avatar si muove sempre: i tre tasti di chi scrive, la nuvoletta di chi aspetta e i pallini
 * dei sub-agenti al lavoro. Sta nello strato HTML sopra la mappa, alle stesse misure dell'SVG (dove il CSS
 * nasconde i suoi gemelli fermi), così lo muove il compositore e la mappa non si ridisegna.
 * Niente per chi sta entrando o uscendo: lì resta l'SVG, fermo.
 */
function avatarVivo(p, dati) {
  const { a, x, y, lato: s } = p
  if (mossaDi(a, dati)) return ''
  const k = chiave(a.stato), cx = x + s / 2, r = (v) => Math.round(v * 10) / 10
  const tasti = p.seduto && k === 'lavoro' ? [0, 1, 2].map((i) => `<i class="batte-v b${i}" data-g="x:${r(cx - 6 + i * 5)} y:${r(y - 8.5)}"></i>`).join('') : ''
  const nuvola = k === 'aspetta' ? `<i class="nuvola-v" data-g="x:${r(x + s - 5)} y:${r(y - 9)}">?</i>` : ''
  const sub = a.subAttivi ? Array.from({ length: Math.min(a.subAttivi, 3) }, (_, i) => `<i class="sub-v" data-g="x:${r(x - 7.8)} y:${r(y + 1.2 + i * 8)}"></i>`).join('') : ''
  return tasti + nuvola + sub
}
/** Un avatar: l'icona della sessione (o il volto dal nome, per un sub-agente) in un riquadro con l'anello del colore di stato. */
function avatar(p, stanza, id, dati) {
  const { a, x, y, lato: s } = p
  const k = chiave(a.stato), viva = SVEGLIO(a)
  const faccia = a.bot
    ? ritrattoSvg(a.nome, x, y, s)
    : `<svg class="volto" x="${x}" y="${y}" width="${s}" height="${s}" viewBox="-3 -3 34 34" aria-hidden="true">${voltoDalNome(a.nome)}</svg>`
  const cx = x + s / 2
  // Chi lavora ha la scrivania davanti: il piano, lo schermo e tre tasti che battono.
  const tavolo = p.seduto ? `<rect class="tavolo" x="${cx - 17}" y="${y - 13}" width="34" height="9"/><rect class="schermo" x="${cx - 7}" y="${y - 14.5}" width="14" height="3"/>${k === 'lavoro' ? [0, 1, 2].map((i) => `<rect class="batte b${i}" x="${cx - 6 + i * 5}" y="${y - 8.5}" width="2.5" height="2.5"/>`).join('') : ''}` : ''
  const nuvola = k === 'aspetta' || k === 'errore' ? `<g class="nuvola"><rect x="${x + s - 5}" y="${y - 9}" width="12" height="12"/><text x="${x + s + 1}" y="${y + 0.6}" text-anchor="middle">${k === 'aspetta' ? '?' : '!'}</text></g>` : ''
  const sub = a.subAttivi ? `<g class="subs">${Array.from({ length: Math.min(a.subAttivi, 3) }, (_, i) => `<circle cx="${x - 5}" cy="${y + 4 + i * 8}" r="2.8"/>`).join('')}${a.subAttivi > 3 ? `<text x="${x - 5}" y="${y + 33}" text-anchor="middle">+${a.subAttivi - 3}</text>` : ''}</g>` : ''
  const nome = p.seduto ? `<text class="chi" x="${cx}" y="${y + s + 10}" text-anchor="middle">${e(tronca(a.nome, 9))}</text>` : ''
  const tipo = a.bot ? T.bot.tag : a.agente || T.ufficio.agent
  const dice = [`${a.nome} · ${tipo}`, a.esce ? T.figlio.gone : daQuanto(a, dati.ora), a.stato === 'aspetta te' && a.domanda ? a.domanda : a.dettaglio, a.padre ? T.ufficio.of(a.padre) : '', a.subAttivi ? plurale(a.subAttivi, ...T.n.subAgentWorking) : '', a.esce ? '' : T.hover.itsCard]
  const mossa = mossaDi(a, dati)
  const presa = `<rect class="presa" x="${x - 3}" y="${y - (p.seduto ? 15 : 2)}" width="${s + 6}" height="${s + (p.seduto ? 28 : 4)}"/>`
  const cosaApre = ` data-scegli="${e(a.chiave)}"${premibile('av:' + a.chiave, T.ufficio.avatarAria(a.nome, tipo, dici(a.stato, a.statoParola), stanza.nome))}`
  return `<g class="avatar c-${k}${viva ? ' viva' : ' quieta'}${mossa}${dati.scelto === a.chiave ? ' scelto' : ''}"${a.esce ? ' aria-hidden="true"' : cosaApre}${info(dice)}>${tavolo}<rect class="sfondo" x="${x}" y="${y}" width="${s}" height="${s}"/>${faccia}<rect class="anello" x="${x}" y="${y}" width="${s}" height="${s}"/>${nuvola}${sub}${nome}${presa}</g>`
}

/**
 * La mappa in uno dei due tagli. Sotto, le stanze: muri, cartellino, porta in basso, pavimento, divano.
 * In mezzo, gli impulsi: una luce che corre tra una sessione e i suoi sub-agenti al lavoro (o che aspettano te).
 * Sopra, gli avatar.
 */
function mappa(stanze, largo, dati) {
  const id = largo ? 'ml' : 'ms'
  const pi = pianta(stanze, largo)
  const dove = new Map(), delleSessioni = new Map()
  for (const st of pi.stanze) {
    for (const p of st.posti) {
      if (p.a.esce) continue
      const centro = [Math.round((p.x + p.lato / 2) * 10) / 10, Math.round((p.y + p.lato / 2) * 10) / 10]
      dove.set(p.a.chiave, centro)
      if (p.a.bot) delleSessioni.set(p.a.sessione, centro)
    }
  }
  const fili = []
  for (const b of dati.q.bot) {
    const suo = delleSessioni.get(b.id)
    for (const figlio of b.figli || []) {
      const lui = dove.get(figlio.chiave)
      if (suo && lui && (figlio.stato === 'lavoro' || figlio.stato === 'aspetta')) fili.push([suo, lui, figlio.stato === 'aspetta' ? 'aspetta' : 'vivo', `${b.nome} → ${figlio.nome}`, `${TIPO_FIGLIO[figlio.tipo] || T.ufficio.agent} ${STATO_FIGLIO[figlio.stato]}`])
    }
  }
  const impulsi = fili.map(([da, a, tono, chi, cosa]) => {
    const d = `M${da[0]} ${da[1]} L${a[0]} ${a[1]}`
    return `<g class="impulso ${tono}"${info(chi, cosa)} aria-hidden="true"><path class="scia" d="${d}"/></g>`
  }).join('')
  // La luce che percorre la scia sta in uno strato HTML sopra la mappa (la muove il compositore, e l'SVG non si
  // ridisegna): parte e arriva al bordo dei due avatar, sotto i quali prima spariva.
  const luci = fili.map(([da, a, tono]) => {
    const l = Math.hypot(a[0] - da[0], a[1] - da[1]), bordo = Math.min(13, l / 4), r = (v) => Math.round(v * 10) / 10
    if (!l) return ''
    const x = da[0] + ((a[0] - da[0]) / l) * bordo, y = da[1] + ((a[1] - da[1]) / l) * bordo
    return `<i class="pezzo impulso-v ${tono}" data-g="x:${r(x)} y:${r(y)} l:${r(l - 2 * bordo)} a:${r((Math.atan2(a[1] - da[1], a[0] - da[0]) * 180) / Math.PI)}"><i class="punto"></i></i>`
  }).join('')
  const stanza = (st, n) => {
    const porta = st.x + st.w / 2
    const divano = st.yDivano === null ? '' : `<rect class="divano" x="${st.x + 3}" y="${st.yDivano - 1}" width="${st.w - 6}" height="${st.righeDivano * DIVANO.w + 3}"/>`
    return `<g class="stanza-m${st.posti.some((p) => SVEGLIO(p.a)) ? ' viva' : ''}" data-stanza="${e(st.nome)}"><rect class="muro" x="${st.x}" y="${st.y}" width="${st.w}" height="${st.h}"/><rect class="pavimento" x="${st.x + 1}" y="${st.y + 1}" width="${st.w - 2}" height="${st.h - 2}" fill="url(#pav-${id})"/><path class="porta" d="M${porta - 9} ${st.y + st.h} H${porta + 9}"/>${divano}<text class="nome-stanza" x="${st.x + 6}" y="${st.y + 13}">${e(tronca(`${nn(n)} ${st.nome}`, Math.floor((st.w - 30) / 6.9)))}</text><text class="conta-stanza" x="${st.x + st.w - 6}" y="${st.y + 13}" text-anchor="end">${st.posti.filter((p) => !p.a.esce).length}</text></g>`
  }
  const tutti = pi.stanze.flatMap((st) => st.posti.map((p) => avatar(p, st, id, dati)))
  const vivi = pi.stanze.flatMap((st) => st.posti.map((p) => avatarVivo(p, dati))).join('')
  const quanti = pi.stanze.reduce((n, st) => n + st.posti.filter((p) => !p.a.esce).length, 0)
  return `<svg class="${largo ? 'largo' : 'stretto'}" viewBox="0 0 ${pi.W} ${pi.H}" role="group" aria-label="${e(T.ufficio.mapAria(plurale(pi.stanze.length, ...T.n.room), plurale(quanti, ...T.n.agent)))}"><defs><pattern id="pav-${id}" width="8" height="8" patternUnits="userSpaceOnUse"><rect class="punto-p" x="3.5" y="3.5" width="1" height="1"/></pattern></defs>${pi.stanze.map(stanza).join('')}${impulsi}${tutti.join('')}</svg><div class="strato sopra ${largo ? 'largo' : 'stretto'}" data-g="w:${pi.W}" aria-hidden="true">${luci}${vivi}</div>`
}

/** La scheda dell'avatar scelto: chi è, cosa sta facendo, e il tasto che apre la sua sessione. */
function schedaAgente(a, stanza, dati) {
  const k = chiave(a.stato)
  const bot = a.bot ? dati.q.bot.find((b) => b.id === a.sessione) : null
  const fa = a.stato === 'aspetta te' && a.domanda ? a.domanda : a.dettaglio
  const tipo = cheCosa(a, dati.q)
  const figli = bot && (bot.figli || []).length ? `<p class="muto">${T.hover.startedAgents(plurale(bot.figli.length, ...T.n.agent), contaFigli(bot.figli).parole)}</p>` : ''
  const altro = a.padre ? [T.ufficio.of(a.padre)] : []
  const va = a.sessione ? `<button type="button" class="tasto"${azApri({ sessione: a.sessione })}>${T.ufficio.openChat} ›</button>` : ''
  return `<aside class="scheda-agente box c-${k}${SVEGLIO(a) ? ' acceso' : ''}" id="scheda-agente" aria-label="${e(a.nome)}"><span class="tag">${e(tipo)} · ${e(stanza)}</span><button type="button" class="chiudi" data-scegli="" data-k="scheda:chiudi" aria-label="${T.ufficio.closeCard}" title="${T.ufficio.close}">✕</button>
    <div class="chi">${ritratto({ nome: a.nome, bot: a.bot, ico: a.nome, ...cartDi(a, dati.q) })}<div><div class="nome taglia">${e(a.nome)}</div><div class="s c-${k}">${segno(k)} ${e(daQuanto(a, dati.ora))}</div>${fa ? `<div class="fa">${e(fa)}</div>` : `<div class="fa muto">${T.ufficio.nothingToReport}</div>`}</div></div>
    ${figli}${altro.length ? `<p class="meta">${altro.map((t) => `<span>${e(t)}</span>`).join('')}</p>` : ''}
    <p class="azioni">${va}</p></aside>`
}
