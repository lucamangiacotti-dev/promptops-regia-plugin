// Built by tools/build.mjs from src/plugin.js and panel/: do not edit, edit those and build again.
// Regia: a control room for your PromptOps agents, at the top of the session sidebar.
// A port of Regia for Orca (same author, MIT): the same panel, fed by PromptOps instead of Orca.
//
// It answers four questions without opening a terminal: what is waiting on you, what is in the queue,
// who is working on what, and where everybody sits. It never writes to an agent or a terminal: a click on an
// option asks PromptOps to copy it and open the session, where you answer.
//
// The page is an HTML panel (docs/plugins/html-panel-contract.md). `panel` returns the page, built from panel/
// by tools/build.mjs and inlined below; `open` and `event` return the model the page draws. The model has the
// shape of Regia for Orca's «quadro» (its keys are Italian, like the panel's code), computed here from the
// snapshot of folders, workspaces and sessions (`sessions:read`) and from the questions your agents are
// asking you (`sessions:questions`). No network, no files.
(() => {
  'use strict';

  const PAGE = 'regia';
  // The panel's HTML. tools/build.mjs writes it here in dist/plugin.js; src/plugin.js keeps it empty.
  const PANEL_HTML = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Regia</title>
    <style>
/* Stile del pannello: un design system scuro, da terminale.
   Token, bordi, barre, cartellini e animazioni vengono da lì. Il design system è scuro: il pannello
   resta in questi colori finché PromptOps non chiede il tema chiaro (sotto). */
:root {
  --bg: #050c0a; --pan: #08130f; --pan2: #0b1a15; --riga: #1b4638; --riga2: #12312a;
  --menta: #7fe7c4; --menta2: #4fb596; --tenue: #6c9889; --spento: #3d6a5c; --testo: #d3ece2;
  --ambra: #f0a460; --blu: #74c7f7; --rosso: #f2706a; --verde: #6fe3b4;
  --fondo: #06100d; --carta: #07120fe6; --inchiostro: #04100c; --testo2: #a8cabd;
  /* Le priorità della coda (rosso, arancio, giallo): passate al validatore di tavolozze sul fondo scuro. */
  --p0: #ec4f5c; --p1: #f79a3c; --p2: #eeea72;
  --mono: ui-monospace, "SF Mono", "JetBrains Mono", Menlo, Consolas, monospace;
  /* Le superfici: il fondo dei nodi e dei cartellini, la testata, il passaggio del mouse, la riga in fondo. */
  --sup: #07120f; --velo: #07120fd0; --fumetto: #07120ff7; --testata: #0c1613; --sopra: #0e241d; --riga-piede: #0b1d18;
  --trama: #1a3a30; --guasto-f: #2a0d0b55; --avviso-f: #2a1a0a55; --lume: #fff; --alone1: #12392d66; --alone2: #3b2a1244;
  color-scheme: dark;
}
/* Il tema chiaro: regia.js mette \`light\` su <html> quando PromptOps manda theme: 'light'. Gli stessi token, su carta chiara; i colori
   di stato sono più scuri, per restare leggibili (contrasto di almeno 4.5:1 sul fondo). */
html.light {
  --bg: #f3f6f4; --pan: #ffffff; --pan2: #e9f0ed; --riga: #b4cdc3; --riga2: #d5e3dd;
  --menta: #0b6e53; --menta2: #2a7f67; --tenue: #56766b; --spento: #7d9a8f; --testo: #10231c;
  --ambra: #a85400; --blu: #125f9e; --rosso: #b8302a; --verde: #17754d;
  --fondo: #f3f6f4; --carta: #ffffffe6; --inchiostro: #ffffff; --testo2: #33504a;
  --p0: #c81e3a; --p1: #b85c00; --p2: #8a7a00;
  --sup: #ffffff; --velo: #ffffffd0; --fumetto: #fffffff7; --testata: #e4ece8; --sopra: #e3f1ec; --riga-piede: #e4ece8;
  --trama: #c9dbd3; --guasto-f: #fbe9e755; --avviso-f: #fdf1e055; --lume: #06261c; --alone1: #cfe9df66; --alone2: #f4e6d244;
  color-scheme: light;
}
* { box-sizing: border-box; }
html, body { margin: 0; min-height: 100%; background: var(--bg); color: var(--testo); }
body { font: 12.5px/1.45 var(--mono); -webkit-font-smoothing: antialiased; overflow-x: hidden; }
h1, h2, h3, p, ul, ol, dl, dd, dt, figure { margin: 0; padding: 0; font-size: inherit; font-weight: inherit; }
ul, ol { list-style: none; }
button, input { font: inherit; color: inherit; }
button { background: none; border: 0; padding: 0; cursor: pointer; text-align: inherit; }
:focus-visible { outline: 1px solid var(--menta); outline-offset: 2px; }
[hidden] { display: none !important; }

/* Il colore di un elemento è --c, come nella prova 2; qui lo danno le classi di stato. */
.c-lavoro { --c: var(--blu); } .c-aspetta { --c: var(--ambra); } .c-finito { --c: var(--verde); }
.c-errore { --c: var(--rosso); } .c-fermo, .c-previsto { --c: var(--menta2); } .c-menta { --c: var(--menta); }
.c-filo { --c: var(--riga); } .c-quieto { --c: var(--menta2); }

.app { container-type: inline-size; container-name: app; min-height: 100vh; display: flex; flex-direction: column;
  background: radial-gradient(1100px 620px at 68% 42%, var(--alone1), transparent 62%), radial-gradient(800px 520px at 16% 88%, var(--alone2), transparent 60%), var(--fondo); }

/* Barra della finestra e schede */
.testa { position: sticky; top: 0; z-index: 5; background: var(--fondo); }
.barra { display: flex; align-items: center; gap: 7px; padding: 8px 12px; background: var(--testata); color: var(--spento); font-size: 11.5px; }
.barra i { width: 10px; height: 10px; border-radius: 50%; background: #f25f57; flex: none; }
.barra i:nth-child(2) { background: #f8bc2f; } .barra i:nth-child(3) { background: #2bc840; }
.barra h1 { flex: 1; min-width: 0; text-align: center; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.aggiorna { color: var(--tenue); white-space: nowrap; flex: none; }
.aggiorna:hover { color: var(--menta); }
.aggiorna[disabled] { opacity: 0.45; cursor: default; }
.viste { display: flex; justify-content: center; flex-wrap: wrap; gap: 4px; padding: 10px 0 7px; margin: 0 12px; letter-spacing: 0.05em; font-weight: 600; font-size: 11.5px; border-bottom: 1px solid var(--riga2); }
.viste button { color: var(--tenue); text-transform: uppercase; padding: 2px 1px; border-bottom: 2px solid transparent; white-space: nowrap; }
.viste button:hover { color: var(--testo); }
.viste button.amb { color: var(--ambra); }
.viste button[aria-selected="true"] { color: var(--menta); border-color: var(--menta); }
.viste button.amb[aria-selected="true"] { color: var(--ambra); border-color: var(--ambra); }
.viste .conta { margin-left: 6px; color: var(--testo); font-variant-numeric: tabular-nums; }
.viste button.amb .conta { color: inherit; }
.viste .p { color: var(--spento); }

/* Il tabellone, dal totale al dettaglio: quanti lavorano adesso (grande), poi un simbolo per ogni fornitore
   che ha agenti al lavoro, e a destra chi aspetta una risposta e chi è in errore. Un numero apre sotto l'elenco
   di quegli agenti (al passaggio del mouse, premuto, o al tocco). */
.tabellone { position: relative; margin: 0 12px; padding: 5px 0; border-bottom: 1px solid var(--riga2); font-size: 11px; }
.tabellone:empty { display: none; }
.tab-riga { display: flex; align-items: stretch; gap: 0; white-space: nowrap; overflow: hidden; }
.tab-n { display: inline-flex; align-items: center; gap: 5px; padding: 1px 7px; border: 1px solid transparent; color: var(--tenue); flex: none; }
.tab-n b { color: var(--c); font-weight: 700; font-size: 12.5px; display: inline-block; }
.tab-n.primo { padding-left: 2px; }
.tab-n.primo b { font-size: 18px; line-height: 1; }
.tab-n.primo span { color: var(--testo); letter-spacing: 0.05em; text-transform: uppercase; font-weight: 600; }
.tab-n.zero b { color: var(--spento); } .tab-n.zero { color: var(--spento); cursor: default; }
.tab-n:not(.zero):hover, .tab-n[aria-expanded="true"] { color: var(--testo); border-color: var(--riga); }
.tab-n[aria-expanded="true"] { border-color: var(--c); }
.tab-n.filtra { border-color: var(--c); color: var(--testo); background: color-mix(in srgb, var(--c) 12%, transparent); }
.tab-n.forn { --m: 16px; --px: 2; gap: 6px; }
.tab-forn { display: inline-flex; min-width: 0; overflow: hidden; border-left: 1px solid var(--riga2); margin-left: 3px; padding-left: 1px; }
.tab-forn:empty { display: none; }
.tab-altri { display: inline-flex; margin-left: auto; flex: none; border-left: 1px solid var(--riga2); }
/* L'elenco sotto un numero: sta sopra la pagina, non la sposta. */
.tab-chi { position: absolute; left: 0; right: 0; top: 100%; z-index: 6; background: var(--fumetto); border: 1px solid var(--c); border-top: 0; box-shadow: 0 10px 26px #000c; padding: 7px 8px 8px; max-height: min(60vh, 420px); overflow: auto; }
.tab-chi-t { display: flex; justify-content: space-between; flex-wrap: wrap; gap: 2px 12px; color: var(--testo); margin-bottom: 5px; }
.tab-chi ul { display: grid; gap: 2px; }
.tab-chi > .muto { margin-top: 5px; }
.chi-r { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; grid-template-areas: "f n d" "f a a"; gap: 0 8px; align-items: center; width: 100%; padding: 3px 4px; border: 1px solid transparent; }
.chi-r:hover { border-color: var(--riga); background: var(--pan2); }
.chi-r .pfp { --lato: 26px; grid-area: f; border-width: 1px; }
.chi-nome { grid-area: n; color: var(--testo); font-weight: 600; }
.chi-dove { grid-area: d; color: var(--tenue); font-size: 10.5px; }
.chi-fa { grid-area: a; color: var(--testo2); }

/* I segni dei fornitori. Dove le regole del marchio lo permettono, il segno della CLI (il «>_» di Codex, il
   segno di Grok CLI), mostrato com'è: mai deformato (larghezza e altezza scritte, \`object-fit: contain\`).
   Gli altri: forme semplici disegnate qui, col nome accanto. Quando il fornitore ha agenti al lavoro il
   segno respira con \`scale()\` (uguale sui due assi) e opacità; con prefers-reduced-motion resta fermo. */
.marchio { display: inline-flex; align-items: center; gap: 4px; flex: none; vertical-align: middle; }
.marchio img { width: var(--m, 14px); height: var(--m, 14px); display: block; object-fit: contain; filter: none; image-rendering: pixelated; }
/* Il segno di Grok CLI è bianco, come nel terminale; sulla carta chiara è nero (la versione monocromatica scura). */
html.light .marchio.m-grok img { filter: invert(1); }
/* Il «>_» di Codex CLI: caratteri del terminale, come li scrive la CLI, nel carattere a spaziatura fissa. */
.marchio .segno-m { display: inline-block; font: 700 calc(var(--m, 14px) * 0.86)/1 var(--mono); color: var(--testo); white-space: nowrap; }
.marchio svg { width: calc(var(--m, 14px) * 0.72); height: calc(var(--m, 14px) * 0.72); display: block; fill: currentColor; }
.marchio svg .vuoto { fill: none; stroke: currentColor; stroke-width: 1.4; }
.marchio .nome-m { display: none; }
.marchio.neutro .nome-m, .marchio.rotta .nome-m { display: inline; }
.marchio.neutro.solo .nome-m { display: none; }
.marchio.rotta img { display: none; }
.marchio.vivo img, .marchio.vivo svg, .marchio.vivo .segno-m { animation: respiro 2.6s ease-in-out infinite; }
@keyframes respiro { 0%, 100% { transform: scale(1); opacity: 0.84; } 50% { transform: scale(1.14); opacity: 1; } }
/* Nel cartellino sotto la foto: sempre su fondo scuro, anche quando la scheda è accesa. */
.pfp .cart.marca, .acceso .pfp .cart.marca, .viva .pfp .cart.marca { --m: 12px; padding: 1px 3px; background: var(--sup); color: var(--c, var(--menta2)); border-color: var(--riga); overflow: visible; font-weight: 400; line-height: 1; }
.carta.ferma .pfp .cart.marca { display: block; --m: 9px; bottom: -7px; }
/* Il segno dentro il cartellino non prende il filtro delle foto profilo. */
.pfp .cart .marchio img, .pfp.rotta .cart .marchio:not(.rotta) img { display: block; filter: none; object-fit: contain; width: var(--m, 14px); height: var(--m, 14px); }
html.light .pfp .cart .marchio.m-grok img { filter: invert(1); }
.legenda button .marchio { --m: 13px; margin-right: -1px; }
.stat .marchio { --m: 13px; }
.tab-n b.sale { animation: sale 0.7s cubic-bezier(0.16, 1, 0.3, 1); }
.tab-n b.scende { animation: scende 0.7s cubic-bezier(0.16, 1, 0.3, 1); }
@keyframes sale { from { transform: translateY(5px); opacity: 0.2; } }
@keyframes scende { from { transform: translateY(-5px); opacity: 0.2; } }

/* Da dove arrivano i dati, e gli avvisi */
.fonti { display: grid; gap: 4px; padding: 8px 12px 0; font-size: 11.5px; color: var(--tenue); }
.fonti:empty { display: none; }
.fonte { display: flex; gap: 7px; align-items: baseline; min-width: 0; }
.fonte .segno { color: var(--verde); }
.fonte.guasto { border: 1px solid var(--rosso); color: var(--testo); padding: 4px 9px; background: var(--guasto-f); }
.fonte.guasto .segno { color: var(--rosso); }
.fonte.avviso { border: 1px solid var(--ambra); color: var(--testo); padding: 4px 9px; background: var(--avviso-f); }
.fonte.avviso .segno { color: var(--ambra); }
/* Il file di stato è fermo: una fascia rossa in testa al pannello, in tutte le viste, che resta su mentre si scorre.
   Rosso perché è uno stato (un guasto), non un'azione. Niente animazioni: deve solo essere lì. */
.motore-fermo { display: grid; gap: 3px; border: 1px solid var(--rosso); border-left-width: 4px; background: var(--guasto-f); color: var(--testo); padding: 8px 11px; font-size: 12px; line-height: 1.4; min-width: 0; }
.motore-fermo .mf-t { display: flex; flex-wrap: wrap; align-items: baseline; gap: 2px 9px; font-size: 13px; }
.motore-fermo .mf-t .segno { color: var(--rosso); }
.motore-fermo .mf-t b { color: var(--rosso); font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase; }
.motore-fermo .mf-da { font-variant-numeric: tabular-nums; }
.motore-fermo .mf-c { color: var(--chiaro, var(--testo)); }
.motore-fermo .mf-r { color: var(--tenue); }
.motore-fermo code { font: inherit; color: var(--testo); user-select: all; overflow-wrap: anywhere; }
.testa .fonti { padding: 6px 12px 8px; }
/* Un dato dell'ultimo file di stato, che ora è fermo: resta, spento, col suo cartellino. */
.non-agg { color: var(--rosso); font-size: 11px; white-space: nowrap; }
/* Chi vive su un server Orca abbinato: i due ripiani accanto al nome, nel colore di chi li porta. */
.su-server { display: inline-block; width: 1em; height: 1em; margin-right: 0.4em; vertical-align: -0.12em; color: var(--c, var(--menta2)); flex: none; }
.su-server svg, svg.su-server { fill: none; stroke: currentColor; stroke-width: 2.2; stroke-linecap: square; stroke-linejoin: miter; overflow: visible; }
.su-server svg { display: block; width: 100%; height: 100%; }
svg.su-server { color: var(--c, var(--menta2)); }
.avatar .srv-m > rect { fill: var(--sup); stroke: var(--c, var(--menta2)); stroke-width: 1; }
.stat .non-agg { justify-self: start; border: 1px dashed var(--rosso); padding: 0 6px; margin-bottom: 2px; }
.stat.vecchia .v, .stat.vecchia .barra-v, .stat.vecchia .seg { opacity: 0.55; }
.stat.vecchia .conto { text-decoration: line-through; }
.carta.ferma .stat .non-agg { margin-left: var(--sep); }
.avatar.stato-vecchio .volto, .avatar.stato-vecchio image, .avatar.stato-vecchio .anello, .avatar.stato-vecchio .tavolo, .avatar.stato-vecchio .schermo { opacity: 0.4; }
.avatar.stato-vecchio .batte { display: none; }
.avatar.stato-vecchio .anello { stroke-dasharray: 3 3; }
.subs.vecchi circle { fill: none; stroke: var(--spento); stroke-width: 1.2; }
.scrivania.stato-vecchio .chi { opacity: 0.6; }
.figlio.vecchio .pip { stroke-dasharray: 2 2; }
.righe li.vecchio .nome-figlio { color: var(--tenue); }
.avviso { margin: 6px 12px 0; border: 1px solid var(--ambra); color: var(--ambra); padding: 4px 9px; background: var(--avviso-f); font-size: 11.5px; }

main { padding: 14px 12px 12px; flex: 1; min-width: 0; width: 100%; max-width: 1240px; margin: 0 auto; }
h2 { color: var(--menta); font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase; margin: 22px 0 9px; display: flex; flex-wrap: wrap; align-items: baseline; gap: 2px 10px; }
h2:first-child { margin-top: 0; }
h2 small { font-size: 11.5px; font-weight: 400; letter-spacing: 0; text-transform: none; color: var(--tenue); }
h2 small.num { margin-left: auto; color: var(--testo); font-weight: 600; font-size: inherit; }
.t { color: var(--c, var(--menta)); font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase; }
.muto { color: var(--tenue); }
.num { font-variant-numeric: tabular-nums; }
.dx { margin-left: auto; color: var(--testo); font-weight: 600; white-space: nowrap; text-align: right; }
.mono { color: var(--testo); word-break: break-all; }
.taglia { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; min-width: 0; }

/* Riquadri, cartellini, tasti */
.box { position: relative; border: 1.5px solid var(--c, var(--menta2)); background: var(--carta); padding: 9px 12px; min-width: 0; }
.box.acceso { box-shadow: 0 0 0 1px var(--c, var(--menta)) inset, 0 0 18px -4px var(--c, var(--menta)); }
.box.tratt { border-style: dashed; }
.tag { position: absolute; top: -9px; left: 8px; font-size: 10px; line-height: 1.45; padding: 0 5px; border: 1px solid var(--c, var(--menta2)); color: var(--c, var(--menta2)); background: var(--sup); max-width: calc(100% - 16px); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-weight: 400; letter-spacing: 0; }
.acceso > .tag, .viva > .tag { background: var(--c); color: var(--inchiostro); font-weight: 700; }
.tasto { border: 1px solid var(--menta2); padding: 2px 8px; color: var(--menta); display: inline-block; }
.tasto:hover { background: var(--menta); color: var(--inchiostro); }
.collega { color: var(--menta2); text-align: left; }
.collega:hover { color: var(--menta); text-decoration: underline; }
.etichetta { font-size: 11.5px; padding: 0 6px; border: 1px solid var(--riga); color: var(--tenue); white-space: nowrap; max-width: 100%; overflow: hidden; text-overflow: ellipsis; }
.niente, .scheletro { border: 1px dashed var(--riga); padding: 18px 14px; text-align: center; color: var(--tenue); }
.nota { margin-top: 14px; font-size: 11.5px; color: var(--tenue); max-width: 75ch; }

/* Stato: sempre un segno e una parola, mai solo il colore. */
.segno { color: var(--c, var(--tenue)); flex: none; display: inline-block; min-width: 1ch; text-align: center; }
/* Chi lavora ha il segno che gira (/ - \\ |): quattro righe una sotto l'altra, viste una alla volta da una
   finestrella alta una riga, che scattano con transform. Niente timer che riscrive il testo. Da fermo resta
   il segno scritto nell'HTML. */
.gira { line-height: 1.25; height: 1.25em; overflow: hidden; vertical-align: bottom; }
.gira::before { content: "/\\A-\\A\\\\\\A|"; white-space: pre; display: block; animation: gira 0.56s linear infinite; }
/* Gli scatti sono scritti nei fotogrammi, non con steps(): con steps() WebKit anima sul filo principale, a ogni fotogramma. */
@keyframes gira { 0%, 24.99% { transform: translateY(0); } 25%, 49.99% { transform: translateY(-25%); } 50%, 74.99% { transform: translateY(-50%); } 75%, 100% { transform: translateY(-75%); } }
.stato { display: inline-flex; align-items: baseline; gap: 6px; font-size: 11.5px; color: var(--c); white-space: nowrap; }
.stato.lavoro { --c: var(--blu); } .stato.aspetta { --c: var(--ambra); } .stato.finito { --c: var(--verde); }
.stato.errore { --c: var(--rosso); } .stato.fermo, .stato.previsto { --c: var(--menta2); }
.stato .segno { color: inherit; }

/* Barre: piene fin dove serve, tratteggiate nel resto. Quadratini per le consegne. */
.barra-v { display: block; width: 100%; height: 9px; background: repeating-linear-gradient(-45deg, var(--trama) 0 2px, transparent 2px 4px); }
.barra-v rect { fill: var(--c, var(--menta)); }
.pips { display: inline-flex; gap: 3px; align-items: center; }
.pips i { width: 8px; height: 8px; background: var(--riga); }
.pips i.completed { background: var(--menta); } .pips i.working { background: var(--blu); } .pips i.failed { background: var(--rosso); }
.pallino { display: inline-block; width: 8px; height: 8px; background: var(--c, var(--menta2)); flex: none; }

/* Legenda: quadratini colorati e contatori. Nell'Ufficio e nei Flussi fa anche da filtro. */
.legenda { display: flex; flex-wrap: wrap; gap: 4px 14px; margin-bottom: 14px; }
.legenda button, .legenda > span { color: var(--tenue); display: inline-flex; align-items: center; gap: 7px; padding: 2px 4px; border: 1px solid transparent; white-space: nowrap; }
.legenda button i { width: 8px; height: 8px; background: var(--c, var(--menta)); display: inline-block; flex: none; }
.legenda button b { color: var(--testo); font-weight: 600; font-variant-numeric: tabular-nums; }
.legenda button:hover { color: var(--testo); }
.legenda button[aria-pressed="true"] { border-color: var(--c, var(--menta)); color: var(--testo); }
.legenda.fili { margin: 10px 0 0; font-size: 11.5px; gap: 2px 14px; }
.filo { width: 24px; border-top: 1.2px dashed var(--c); display: inline-block; flex: none; }
.filo.medio { border-top-width: 1.6px; filter: drop-shadow(0 0 3px var(--c)); }
.filo.spesso { border-top-width: 2.6px; filter: drop-shadow(0 0 4px var(--c)); }
.filo.tratto { border-top-style: dotted; }

/* Icone: tratto a 1.6 con gli angoli vivi, del colore di chi le porta. Le parti piene hanno la classe «p». */
.ico { width: 18px; height: 18px; flex: none; color: var(--c, var(--menta2)); fill: none; stroke: currentColor; stroke-width: 1.6; stroke-linecap: square; stroke-linejoin: miter; overflow: visible; }
.ico .p { fill: currentColor; stroke: none; }
.ico .sigla { fill: currentColor; stroke: none; font: 700 11px var(--mono); letter-spacing: 0; }
.vivo { color: var(--c); }

/* Foto profilo: un riquadro con la cornice del colore di stato e il cartellino sotto. La mascotte di un
   bot va in bicromia (grigi moltiplicati per il menta del tema) con le righe di uno schermo sopra; chi non
   ha una mascotte porta l'icona disegnata, e un agente il volto a quadretti ricavato dal nome. */
.pfp { --lato: 56px; position: relative; display: block; flex: none; width: var(--lato); height: var(--lato); border: 1.5px solid var(--c, var(--menta2)); background: var(--pan2); }
.pfp .vetro { position: absolute; inset: 0; overflow: hidden; display: grid; place-items: center; }
.pfp img { width: 100%; height: 100%; display: block; object-fit: cover; filter: grayscale(1) contrast(1.2); }
.pfp.foto .vetro::after { content: ""; position: absolute; inset: 0; background: var(--menta); mix-blend-mode: multiply; }
.pfp.foto::after { content: ""; position: absolute; inset: 0; background: repeating-linear-gradient(0deg, #04100c4d 0 1px, transparent 1px 3px); pointer-events: none; }
.pfp .ico { width: 62%; height: 62%; }
.pfp.foto .ico, .pfp.rotta img, .pfp.rotta .vetro::after { display: none; }
.pfp.foto.rotta .ico { display: block; }
/* La foto che un bot tiene nella sua casa (pfp.*): a colori, su fondo scuro, dentro la stessa cornice.
   Una figura su fondo trasparente (.intera) si vede tutta, centrata, con un filo di margine; una foto piena
   riempie il riquadro e si ritaglia ai lati. Finché l'immagine non c'è (.rotta) resta l'icona disegnata. */
.pfp.sua { background: var(--bg); }
.pfp.sua img { filter: none; object-fit: cover; object-position: center; }
.pfp.sua.intera img { object-fit: contain; box-sizing: border-box; padding: 3px; }
.pfp.sua:not(.rotta) .ico { display: none; }
/* Un bot che in Orca ha un'emoji come avatar: l'emoji com'è, su fondo scuro. */
.pfp.faccina { background: var(--bg); }
.pfp .emoji { font: calc(var(--lato) * 0.56)/1 "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif; }
.pfp .volto { width: 100%; height: 100%; display: block; fill: var(--menta); shape-rendering: crispEdges; }
.pfp .volto .o { fill: var(--menta2); }
.pfp .cart { z-index: 1; position: absolute; left: 50%; bottom: -8px; transform: translateX(-50%); font-size: 9px; line-height: 1.35; padding: 0 4px; border: 1px solid var(--c, var(--menta2)); color: var(--c, var(--menta2)); background: var(--sup); white-space: nowrap; letter-spacing: 0.04em; max-width: calc(100% + 12px); overflow: hidden; text-overflow: ellipsis; }
.acceso .pfp .cart, .viva .pfp .cart { background: var(--c); color: var(--inchiostro); font-weight: 700; }
.acceso .pfp, .viva .pfp { box-shadow: 0 0 12px -3px var(--c); }

/* Statistiche: righe da terminale, l'etichetta a sinistra, i puntini, il valore a destra. */
.stat { display: grid; gap: 2px; font-size: 11.5px; min-width: 0; text-align: left; }
.stat .r { display: flex; align-items: baseline; gap: 7px; min-width: 0; }
.stat .k { color: var(--tenue); flex: 1; display: flex; align-items: baseline; gap: 7px; min-width: max-content; }
.stat .k::after { content: ""; flex: 1; min-width: 8px; border-bottom: 1px dotted var(--riga); transform: translateY(-3px); }
.stat .v { color: var(--testo); white-space: nowrap; text-align: right; font-variant-numeric: tabular-nums; min-width: 0; overflow: hidden; text-overflow: ellipsis; }
.stat .v.vivo { color: var(--c); }
.stat .v b { font-weight: 700; }
.stat .ctx .k { flex: none; }
.stat .ctx .k::after { display: none; }
.stat .ctx .barra-v { flex: 1; min-width: 24px; align-self: center; }
.stat .ctx.vuota .k { flex: 1; }
.stat .ctx.vuota .k::after { display: block; }
.seg { color: var(--spento); letter-spacing: 1px; }
.seg b { color: var(--menta); font-weight: 400; }
.conto { color: var(--menta); }
.fredda, .manca { color: var(--spento); }
.manca { font-style: normal; }
.stat .mancanti { display: none; color: var(--spento); }

/* Panoramica: il diagramma in cima, poi le schede dei bot; nella scheda del bot che tiene la coda c'è la coda in breve */
.diagramma { border: 1px solid var(--riga); background: var(--velo); padding: 10px 6px 6px; }
.diagramma svg { display: block; width: 100%; height: auto; overflow: visible; }
.diagramma > .largo { display: none; }
.nodo rect { fill: var(--sup); stroke: var(--c, var(--menta2)); stroke-width: 1.5; }
.nodo.acceso rect { stroke-width: 2; filter: drop-shadow(0 0 5px var(--c)); }
.nodo.tu { --c: var(--inchiostro); } .nodo.tu rect { fill: var(--menta); stroke: var(--menta); }
.nodo.tu .nome, .nodo.tu .ruolo { fill: var(--inchiostro); }
.nodo.previsto { --c: var(--tenue); } .nodo.previsto rect { stroke: var(--riga); stroke-dasharray: 4 4; fill: none; }
.nodo .nome { font: 700 12.5px var(--mono); fill: var(--testo); }
.nodo .nome.piccolo { font-size: 10px; }
.nodo .ruolo { font: 400 9.5px var(--mono); fill: var(--tenue); }
.nodo.acceso .ruolo.st { fill: var(--c); font-weight: 600; }
.nodo.previsto .nome { fill: var(--tenue); }
/* Il bollino su un bot: i messaggi di oggi col bot al centro, quando la scritta sul filo non ci starebbe. Blu se il canale è attivo. */
.nodo .bollino rect { fill: var(--sup); stroke: var(--riga); stroke-width: 1; filter: none; }
.nodo .bollino text { font: 600 8px var(--mono); fill: var(--tenue); }
.nodo .bollino.vivo rect { fill: var(--blu); stroke: var(--blu); }
.nodo .bollino.vivo text { fill: var(--inchiostro); font-weight: 700; }
.nodo rect.cornice { fill: none; stroke: var(--c, var(--menta2)); stroke-width: 1.5; filter: none; }
.nodo .ritratto rect.fondo { fill: var(--bg); stroke: none; filter: none; }
.ritratto.rotta rect.fondo { display: none; }
.nodo .ritratto text.emoji { font: 18px/1 "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif; fill: var(--testo, #fff); }
.ritratto .ico { display: none; }
.ritratto.rotta image { display: none; }
.ritratto.rotta .ico { display: block; }
.nodo rect.cornice { stroke-width: 1; }
/* Gli agenti avviati da un bot. Il bollino a cavallo dell'angolo dice quanti sono attivi, nel colore del
   più urgente. Sotto il nodo, un nodino per agente appeso al suo filo: quadretto un worker o un agente,
   tondo un sub-agente. Chi lavora pulsa, e sul suo filo scorrono i trattini; chi ha finito resta spento. */
.figlio, .figli-n { --c: var(--menta2); }
.figlio.c-lavoro, .figli-n.c-lavoro { --c: var(--blu); } .figlio.c-aspetta, .figli-n.c-aspetta { --c: var(--ambra); }
.figlio.c-errore, .figli-n.c-errore { --c: var(--rosso); } .figlio.c-finito { --c: var(--verde); } .figlio.c-fermo { --c: var(--spento); }
.figli-n rect { fill: var(--c); stroke: var(--sup); stroke-width: 1.5; }
.figli-n text { font: 700 9px var(--mono); fill: var(--inchiostro); }
.figlio { transform-box: fill-box; transform-origin: 50% 0; }
.figlio .stelo { fill: none; stroke: var(--c); stroke-width: 1.2; }
.figlio .pip { fill: var(--c); stroke: var(--sup); stroke-width: 1; }
.figlio .presa { fill: transparent; stroke: none; }
/* Chi lavora: il nodino pieno che pulsa, il suo alone e i trattini sul filo sono nello strato dei fili
   (.figlio-v, tre strati mossi con transform e opacity); nell'SVG restano il contorno e il posto per il mouse.
   Mentre nasce, si spegne o esce è ancora tutto nell'SVG, per quell'attimo. */
.figlio.c-lavoro .stelo { stroke-dasharray: 2.5 2; }
.figlio.c-lavoro:not(.nasce, .spegne, .esce) .stelo { stroke: none; }
.figlio.c-lavoro:not(.nasce, .spegne, .esce) .pip { fill: none; }
.figlio-v { --c: var(--blu); --per: 4.5; --on: 2.5; --tr: 1.2; --alone: 0; --passo: 0.5s; --pieno: var(--c); }
.strato .lume, .strato .pip-v { position: absolute; left: calc(var(--x) * var(--u)); top: calc(var(--y) * var(--u)); width: calc(10 * var(--u)); height: calc(10 * var(--u)); }
.strato .tondo { border-radius: 50%; }
.pip-v { background: var(--c); animation: batte 1.5s ease-in-out infinite; }
.lume { box-shadow: 0 0 calc(5 * var(--u)) var(--c); animation: lume 1.5s ease-in-out infinite; }
.figlio.c-aspetta .pip { filter: drop-shadow(0 0 3px var(--c)); }
.figlio.c-finito, .figlio.c-fermo { opacity: 0.5; }
.figlio.c-finito .pip, .figlio.c-fermo .pip { fill: var(--sup); stroke: var(--c); stroke-width: 1.4; }
.figlio.clic:hover .pip { stroke: var(--testo); stroke-width: 1.5; }
.figlio.clic:hover { opacity: 1; }
.figlio.nasce { animation: nasce 0.6s cubic-bezier(0.16, 1, 0.3, 1) both; }
.figlio.spegne { animation: spegne 1.2s ease-out both; }
.figlio.esce { animation: esce 1.2s ease-out both; pointer-events: none; }
.figli-piu { font: 600 9.5px var(--mono); fill: var(--tenue); pointer-events: auto; }
@keyframes batte { 50% { opacity: 0.45; } }
@keyframes lume { 50% { opacity: 0; } }
@keyframes nasce { from { opacity: 0; transform: translateY(-7px) scale(0.2); } }
@keyframes spegne { from { opacity: 1; } to { opacity: 0.5; } }
@keyframes esce { from { opacity: 0.9; } to { opacity: 0; transform: translateY(4px) scale(0.5); } }
.pip-l { width: 8px; height: 8px; background: var(--c); display: inline-block; flex: none; }
.pip-l.tondo { border-radius: 50%; }
.nome-figlio { color: var(--testo); font-weight: 700; }

/* I fili: niente frecce. Sono trattini che scorrono da chi passa il lavoro a chi lo riceve, e una luce
   li percorre (il bagliore è del colore di stato). --giro è il tempo di un passaggio della luce, --passo
   quello di un trattino, --alone il bagliore: v1, v2, v3 crescono coi messaggi di oggi.
   Stanno in uno strato a sé (.strato) sotto il disegno, grande quanto lui: i fili fermi in un SVG, quelli
   accesi in HTML (viste.js: filoAcceso). --u è un'unità del disegno in pixel (--w è quante ce ne stanno
   nella larghezza), e le misure di ogni pezzo arrivano da regia.js come variabili (--x, --y, --l…).
   Un filo acceso non ridisegna la pagina: i trattini e la luce sono due strati dipinti una volta sola,
   che scorrono con transform dentro la striscia che li ritaglia. Niente maschere e niente filtri: una
   maschera SVG animata si ridisegnava per intero, in software, a ogni fotogramma. */
.diagramma, .mappa { position: relative; }
.diagramma > svg, .mappa > svg { position: relative; z-index: 1; }
.strato { position: absolute; inset: 10px 6px 6px; z-index: 0; container-type: inline-size; pointer-events: none; --u: calc(100cqw / var(--w, 340)); }
.mappa > .strato { inset: 0; } .strato.sopra { z-index: 2; }
.diagramma .strato > svg { position: absolute; inset: 0; height: 100%; }
/* Un filo acceso ha le classi di stato (vivo, aspetta…) che altrove hanno un pallino davanti: qui no. */
.strato .flusso::before, .strato .flusso::after { content: none; }
.flusso { --c: var(--riga); }
.flusso.vivo { --c: var(--blu); } .flusso.aspetta { --c: var(--ambra); }
.flusso.finito { --c: var(--verde); } .flusso.errore { --c: var(--rosso); }
.flusso, .arco-testo { pointer-events: none; }
.arco-testo.sensibile { pointer-events: auto; }
.arco { fill: none; stroke: var(--c); stroke-width: 1.2; stroke-dasharray: 7 5; }
.flusso.tratto .arco { stroke-dasharray: 1.5 4.5; }
.capo { fill: var(--c); }
.mosso { --per: 12; --on: 7; --tr: 2.6; --passo: 0.8s; --giro: 2.6s; --alone: 5; --pieno: color-mix(in srgb, var(--c) 72%, transparent); }
.mosso.v0 { --tr: 1.6; --passo: 1.5s; --giro: 4.4s; --alone: 3.5; }
.mosso.v2 { --passo: 0.55s; --giro: 2s; --alone: 6.5; }
.mosso.v3 { --passo: 0.36s; --giro: 1.5s; --alone: 8; }
/* La striscia di un tratto dritto: parte da (--x, --y), è lunga --l e girata di --a gradi; è alta quanto il
   trattino più il bagliore sopra e sotto, e ritaglia quello che ci scorre dentro. */
.pezzo { --alta: calc(var(--tr) + 2 * var(--alone)); position: absolute; left: calc(var(--x) * var(--u)); top: calc((var(--y) - var(--alta) / 2) * var(--u)); width: calc(var(--l) * var(--u)); height: calc(var(--alta) * var(--u)); transform-origin: 0 50%; transform: rotate(calc(var(--a) * 1deg)); overflow: hidden; }
.pezzo > i { position: absolute; top: 0; bottom: 0; }
/* I trattini (7 pieni, 5 vuoti), ognuno col suo bagliore; --o è dove riprendono dopo i tratti prima. */
.trattini {
  left: calc((0 - var(--per) - var(--o)) * var(--u)); right: calc(-1 * var(--per) * var(--u));
  background:
    repeating-linear-gradient(90deg, var(--pieno) 0 calc(var(--on) * var(--u)), transparent calc(var(--on) * var(--u)) calc(var(--per) * var(--u))) 0 50% / 100% calc(var(--tr) * var(--u)) no-repeat,
    radial-gradient(closest-side, color-mix(in srgb, var(--c) 30%, transparent), transparent) calc(-2.5 * var(--u)) 50% / calc(12 * var(--u)) 100% repeat-x;
  animation: scorre var(--passo) linear infinite;
}
/* La luce: lunga 26, una ogni 118; --p è dove riprende dopo i tratti prima. */
.luce {
  left: calc((-118 - var(--p)) * var(--u)); right: calc(-118 * var(--u));
  background:
    repeating-linear-gradient(90deg, var(--lampo) 0 calc(26 * var(--u)), transparent calc(26 * var(--u)) calc(118 * var(--u))) 0 50% / 100% calc(var(--tr) * var(--u)) no-repeat,
    radial-gradient(ellipse calc(17 * var(--u)) 50% at calc(13 * var(--u)) 50%, color-mix(in srgb, var(--c) 34%, transparent), transparent) 0 50% / calc(118 * var(--u)) 100% repeat-x;
  --lampo: color-mix(in srgb, var(--c) 35%, var(--lume));
  animation: luce var(--giro) linear infinite;
}
.strato i.capo { display: none; position: absolute; left: calc((var(--x) - 2.5) * var(--u)); top: calc((var(--y) - 2.5) * var(--u)); width: calc(5 * var(--u)); height: calc(5 * var(--u)); background: var(--c); }
@keyframes scorre { to { transform: translateX(calc(var(--per) * var(--u))); } }
@keyframes luce { to { transform: translateX(calc(118 * var(--u))); } }
.arco-testo { font: 600 9.5px var(--mono); fill: var(--testo); paint-order: stroke; stroke: var(--sup); stroke-width: 4px; stroke-linejoin: round; }
.arco-testo.aspetta { fill: var(--ambra); } .arco-testo.vivo { fill: var(--blu); } .arco-testo.muto { fill: var(--tenue); font-weight: 400; }

/* ---------- La coda: «Decide now», i contatori, le corsie per progetto ----------
   Tre famiglie di colore, ognuna con un solo significato: il pallino dice la priorità (rosso, arancio,
   giallo, vuoto), l'ambra e il blu dicono lo stato come nel resto del pannello (aspetta te, in corso),
   il rosso pieno dice «scaduto». Il resto è testo. La priorità non è mai solo colore: P0 ha l'anello,
   P3 è vuoto, e le voci sono già in ordine. */
.pal { display: inline-block; flex: none; width: 9px; height: 9px; border-radius: 50%; background: var(--pc); box-sizing: border-box; }
.pal.p0 { --pc: var(--p0); box-shadow: 0 0 0 2px var(--fondo), 0 0 0 3px var(--p0); }
.pal.p1 { --pc: var(--p1); } .pal.p2 { --pc: var(--p2); }
.pal.p3 { background: none; border: 1.5px solid var(--tenue); }
.pal.senza { border-style: dotted; border-color: var(--spento); }
.scad { flex: none; font-size: 11px; line-height: 1.5; padding: 0 6px; border: 1px solid var(--riga); color: var(--testo); white-space: nowrap; font-variant-numeric: tabular-nums; }
.scad.poi { color: var(--tenue); border-color: var(--riga2); }
.scad.oggi { color: var(--p0); border-color: var(--p0); font-weight: 700; }
.scad.scaduto { color: var(--inchiostro); background: var(--p0); border-color: var(--p0); font-weight: 700; }
.suono { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
.consigliata { font-size: 10px; color: var(--inchiostro); background: var(--ambra); padding: 0 5px; font-weight: 700; white-space: nowrap; margin-left: auto; flex: none; align-self: center; }

.vcoda { display: grid; gap: 26px; min-width: 0; }
.vcoda section { min-width: 0; }
.vc-decidi:focus { outline: none; }
/* Decide now: un elenco solo, in un riquadro, con una riga tra una decisione e l'altra. La testa di ogni
   decisione è un tasto che apre la chat; sotto, le domande coi tasti delle opzioni; in fondo il link. */
.decidi { border: 1px solid var(--riga); background: var(--carta); }
.dec { display: grid; min-width: 0; }
.dec + .dec { border-top: 1px solid var(--riga2); }
.dec-tasto { width: 100%; display: grid; gap: 6px; padding: 12px 12px 6px; min-width: 0; }
.dec-domande { padding: 0 12px; min-width: 0; }
.dec-tasto:hover { background: var(--pan2); }
.dec-tasto:active { background: var(--riga2); }
.dec-tasto:focus-visible { outline-offset: -2px; }
.dec-testa { display: flex; align-items: center; gap: 9px; min-width: 0; }
.prog { color: var(--tenue); font-size: 10.5px; font-weight: 700; letter-spacing: 0.07em; text-transform: uppercase; }
.dec-testa .prog { flex: 1; }
.dec-cosa { font-size: 13.5px; line-height: 1.35; font-weight: 700; color: var(--testo); overflow-wrap: anywhere; }
.chiede, .contesto { font-size: 11.5px; color: var(--testo2); overflow-wrap: anywhere; }
.dec .chiede, .dec .contesto { display: -webkit-box; -webkit-line-clamp: 4; -webkit-box-orient: vertical; overflow: hidden; }
.chiede.muto { color: var(--tenue); }
.dec .chiede:not(.muto) { color: var(--testo); }
/* Le opzioni di una domanda sono tasti veri, uno per riga: lettera, etichetta (con la sua nota sotto) e,
   per la consigliata, bordo e lettera ambra col cartellino «recommended». Più domande: un gruppo ciascuna.
   Il tasto premuto resta segnato in menta, con sotto cosa è successo. */
.quesiti { display: grid; gap: 12px; min-width: 0; justify-self: stretch; }
.quesito { display: grid; gap: 6px; min-width: 0; }
.quesito .chiede .num { color: var(--tenue); }
.scelte { display: grid; gap: 4px; min-width: 0; }
.scelta { display: flex; gap: 8px; align-items: baseline; width: 100%; min-width: 0; padding: 6px 9px; border: 1px solid var(--riga); background: var(--pan); color: var(--testo); font-size: 11.5px; line-height: 1.35; text-align: left; overflow-wrap: anywhere; }
.scelta:hover { border-color: var(--menta2); background: var(--pan2); }
.scelta:active { background: var(--riga2); }
.scelta:focus-visible { outline-offset: 1px; }
.scelta .lettera { color: var(--tenue); font-weight: 700; flex: none; }
.scelta .op-testo { flex: 1; min-width: 0; }
.scelta .spiega { display: block; margin-top: 2px; color: var(--tenue); font-size: 10.5px; }
.scelta.si { border-color: var(--ambra); }
.scelta.si .lettera { color: var(--ambra); }
/* Dopo il clic: il tasto premuto resta segnato (blu mentre parte, verde quando è partito, rosso se non è
   partito); gli altri della stessa domanda si spengono finché la scelta parte o è partita. */
.scelta.premuta { --sc: var(--menta); border-color: var(--sc); box-shadow: inset 3px 0 0 var(--sc); }
.scelta.premuta.invio { --sc: var(--blu); }
.scelta.premuta.inviata { --sc: var(--verde); }
.scelta.premuta.errore { --sc: var(--rosso); }
.scelta.premuta .lettera { color: var(--sc); }
.scelta[disabled] { cursor: default; }
.scelta[disabled]:not(.premuta) { opacity: 0.45; }
.scelta[disabled]:hover { border-color: var(--riga); background: var(--pan); }
.scelta.premuta[disabled]:hover { border-color: var(--sc); }
.scelta .spunta { color: var(--verde); font-weight: 700; margin-left: auto; flex: none; }
.nota-multi { font-size: 10.5px; }
.dopo-scelta { font-size: 11px; color: var(--c); overflow-wrap: anywhere; }
/* Avviso in coda per una voce che parla di una carta «Create bot», che Orca disegna solo nella chat del bot. */
.crea-bot { display: grid; gap: 6px; padding: 10px 11px; margin-bottom: 8px; border: 1px solid var(--ambra); border-left-width: 3px; background: var(--pan); min-width: 0; }
.cb-testa { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; min-width: 0; }
.cb-badge { font-size: 10px; font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase; color: var(--ambra); }
.cb-nome { font-size: 12px; color: var(--testo); }
.cb-dove { font-size: 10.5px; color: var(--tenue); }
.cb-testo { font-size: 11.5px; color: var(--testo2); margin: 0; overflow-wrap: anywhere; }
.cb-apri { justify-self: start; padding: 5px 10px; border: 1px solid var(--ambra); background: var(--carta); color: var(--testo); font-size: 11.5px; font-weight: 600; cursor: pointer; }
.cb-apri:hover { border-color: var(--menta); color: var(--menta); }
/* Il menu «Send choices to» sotto «Decide now»: come il filtro dei progetti; acceso (menta) quando c'è un bot. */
.invio-scelte { margin-top: 10px; font-size: 11px; min-width: 0; }
.invio-scelte .scegli { max-width: 100%; }
.server-abbinati p { margin-top: 4px; }
.dec-piede { display: flex; justify-content: space-between; align-items: baseline; gap: 10px; font-size: 11px; padding: 8px 12px 10px; }
.dec-piede .va { margin-left: auto; color: var(--menta2); }
.dec-piede .va:hover { color: var(--menta); }
.sola-lettura { margin-top: 8px; font-size: 11px; }

/* I tre contatori: numeri grandi, senza cornici in più. Si premono, e filtrano le corsie. */
.conti { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; margin-bottom: 22px; }
.conto-coda { display: grid; gap: 3px; padding: 9px 10px 8px; border: 1px solid var(--riga); background: var(--carta); min-width: 0; }
.conto-coda b { font-size: 26px; line-height: 1; font-weight: 700; color: var(--c); }
.conto-coda span { font-size: 10.5px; letter-spacing: 0.06em; text-transform: uppercase; color: var(--tenue); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.conto-coda.zero b { color: var(--spento); }
.conto-coda:hover { border-color: var(--menta2); }
.conto-coda[aria-pressed="true"] { border-color: var(--c); background: color-mix(in srgb, var(--c) 12%, transparent); }
.conto-coda[aria-pressed="true"] span { color: var(--testo); }
.c-p0 { --c: var(--p0); }

.filtri-coda { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 6px; font-size: 11.5px; }
.filtri-coda button, .scegli select { border: 1px solid var(--riga); padding: 2px 8px; color: var(--tenue); background: none; white-space: nowrap; line-height: 1.45; }
.filtri-coda button b { color: var(--testo); font-weight: 600; margin-left: 2px; }
.filtri-coda button:hover, .scegli select:hover { color: var(--testo); border-color: var(--menta2); }
.filtri-coda button[aria-pressed="true"], .scegli select.scelto { border-color: var(--menta); color: var(--menta); }
.scegli { position: relative; display: inline-flex; min-width: 0; }
.scegli select { appearance: none; -webkit-appearance: none; border-radius: 0; font: inherit; padding-right: 22px; max-width: 100%; cursor: pointer; text-overflow: ellipsis; }
.scegli::after { content: "▾"; position: absolute; right: 7px; top: 50%; transform: translateY(-50%); color: var(--tenue); pointer-events: none; }

/* Le corsie: una per progetto. L'intestazione si preme e richiude la corsia; a destra, quanti item aperti. */
.corsia { border-top: 1px solid var(--riga2); }
.corsia:first-child { border-top: 0; }
.corsia-testa { width: 100%; display: flex; align-items: center; gap: 9px; padding: 11px 2px 9px; min-width: 0; }
.corsia-testa .apre { color: var(--tenue); width: 1ch; flex: none; }
.corsia-testa .nome { color: var(--menta); font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase; }
.corsia-testa .urgenti { display: inline-flex; gap: 9px; flex: none; font-size: 11px; color: var(--tenue); }
.corsia-testa .u { display: inline-flex; align-items: center; gap: 6px; }
.corsia-testa .quanti { margin-left: auto; color: var(--testo); font-weight: 600; flex: none; }
.corsia-testa:hover .nome { color: var(--testo); }
.corsia-testa:hover .apre { color: var(--menta); }
.corsia.chiusa .nome { color: var(--menta2); }
.voci { padding-bottom: 8px; }
.voce + .voce { border-top: 1px dashed var(--riga2); }
.voce-testa { width: 100%; display: grid; grid-template-columns: 9px minmax(0, 1fr); gap: 3px 10px; padding: 7px 4px 7px 5px; min-width: 0; }
.voce-testa .pal { margin-top: 5px; }
.voce-testa:hover, .voce.aperta { background: var(--pan2); }
.voce-testa:active { background: var(--riga2); }
.voce-testa:focus-visible { outline-offset: -2px; }
.voce .cosa { color: var(--testo); overflow-wrap: anywhere; }
.voce.grigia .cosa { color: var(--tenue); }
.voce .sotto { grid-column: 2; display: flex; flex-wrap: wrap; align-items: center; gap: 2px 12px; font-size: 11px; color: var(--tenue); min-width: 0; }
.voce .st { color: var(--testo2); }
.voce .st.c-lavoro { color: var(--blu); } .voce .st.c-previsto, .voce .st.c-fermo { color: var(--tenue); }
.voce .scad { margin-left: auto; }
.dettaglio { padding: 2px 8px 11px 24px; display: grid; gap: 5px; font-size: 11.5px; justify-items: start; }
.legenda-p { display: flex; flex-wrap: wrap; gap: 4px 16px; margin-top: 16px; padding-top: 10px; border-top: 1px solid var(--riga2); font-size: 11px; }
.legenda-p span { display: inline-flex; align-items: center; gap: 7px; white-space: nowrap; }
.legenda-p .pal.p0 { margin-left: 3px; }

/* Stati vuoti: detti con calma, senza allarmi. */
.quieto { border: 1px dashed var(--riga); padding: 22px 14px; text-align: center; display: grid; gap: 4px; justify-items: center; }
.quieto::before { content: "✓"; color: var(--verde); font-size: 15px; line-height: 1; }
.quieto b { color: var(--testo); font-weight: 700; }
.quieto span { color: var(--tenue); font-size: 11.5px; }

/* La coda in breve, dentro la scheda del bot che la tiene, nella Panoramica: i tre numeri, le decisioni in una riga, il tasto. */
.coda { min-width: 0; margin-top: 10px; padding-top: 8px; border-top: 1px dashed var(--riga2); }
.coda-testa { display: flex; flex-wrap: wrap; align-items: baseline; gap: 2px 10px; margin-bottom: 4px; }
.breve-numeri { display: flex; flex-wrap: wrap; gap: 2px 8px; font-size: 11.5px; color: var(--tenue); margin-bottom: 7px; }
.breve-numeri .vivo b { color: var(--c); }
.breve-numeri b { color: var(--spento); font-weight: 700; }
.breve { border-top: 1px solid var(--riga2); margin-bottom: 9px; }
.breve li { display: flex; align-items: center; gap: 9px; padding: 5px 2px; border-bottom: 1px solid var(--riga2); min-width: 0; }
.breve .cosa { flex: 1; color: var(--testo); font-size: 11.5px; }
.breve .prog { margin-right: 4px; }
.breve-niente { margin-bottom: 9px; }
.coda-sola { margin-top: 22px; }
.coda-sola .coda { margin: 0; padding: 0; border: 0; }
.fuori { margin-top: 8px; display: grid; gap: 4px; font-size: 11.5px; color: var(--tenue); }
.fuori li { display: flex; gap: 7px; align-items: baseline; overflow-wrap: anywhere; min-width: 0; }
.fuori b { color: var(--ambra); font-weight: 700; }
.fuori .tasto { margin-left: 4px; }

.bots { display: grid; gap: 22px 14px; grid-template-columns: 1fr; padding-top: 4px; align-items: start; }
.bot { min-width: 0; padding: 12px 12px 9px; }
.bot.previsto { position: relative; border: 1.5px dashed var(--riga); --c: var(--tenue); background: transparent; opacity: 0.85; }
.bot-testa { display: flex; gap: 11px; align-items: flex-start; min-width: 0; margin-bottom: 14px; }
.bot-testa .pfp { --lato: 60px; }
.bot.previsto .pfp { border-style: dashed; border-color: var(--riga); background: transparent; --lato: 44px; }
.bot.previsto .pfp .cart { border-color: var(--riga); border-style: dashed; }
.bot.previsto .bot-testa { margin-bottom: 10px; }
.bot-chi { flex: 1; min-width: 0; }
.bot-riga { display: flex; gap: 4px 9px; align-items: baseline; flex-wrap: wrap; min-width: 0; }
.bot-nome { font-size: 13.5px; font-weight: 700; color: var(--testo); }
.bot-riga .stato { margin-left: auto; }
.bot-cosa { color: var(--tenue); margin-top: 3px; font-size: 11.5px; display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; }
.bot .stat { padding-top: 7px; border-top: 1px dashed var(--riga2); }
.senza { margin-top: 5px; font-size: 11.5px; }
.bot-chi .chat { font-size: 11.5px; margin-top: 3px; }
/* La scheda con la coda: nel pannello stretto la coda sta sotto la scheda e sopra la tabella. */
.bot.con-coda { display: flex; flex-direction: column; }
.bot-sx { display: contents; }
.bot.con-coda .coda { order: 1; }
.bot.con-coda .tab, .bot.con-coda .bot-sx > .blocco { order: 2; }
.bot.con-coda .tab { margin-top: 10px; }
.bot:focus { outline: none; }
.blocco { margin-top: 8px; padding-top: 7px; border-top: 1px dashed var(--riga2); }
.blocco.muto, .blocco .muto { font-size: 11.5px; }
.blocco-titolo { color: var(--c, var(--menta)); font-weight: 700; letter-spacing: 0.05em; text-transform: uppercase; margin-bottom: 3px; display: flex; gap: 6px; }
.tab { width: 100%; border-collapse: collapse; margin-top: 8px; table-layout: fixed; }
.tab th, .tab td { vertical-align: baseline; text-align: left; padding: 5px 0; border-top: 1px dashed var(--riga2); font-weight: 400; overflow-wrap: anywhere; }
.tab th { width: 68px; color: var(--menta); font-size: 10.5px; font-weight: 700; letter-spacing: 0.05em; text-transform: uppercase; padding-right: 8px; white-space: nowrap; }
.tab td { color: var(--testo); font-size: 11.5px; }
.tab td b { font-weight: 700; }
.tab .pezzo { display: block; }
.tab .pezzo + .pezzo { margin-top: 2px; }
.righe { display: grid; gap: 3px; margin-top: 3px; }
.righe li { display: grid; grid-template-columns: 1.2ch minmax(0, 1fr); gap: 0 7px; align-items: baseline; }
.righe .m { color: var(--c, var(--spento)); }
.etichette { display: flex; flex-wrap: wrap; gap: 3px 6px; margin-top: 2px; }
.etichetta.vivo { border-color: var(--c); }
.collega.nome { color: var(--testo); font-weight: 700; }
.collega.nome:hover { color: var(--menta); }

/* Flussi: lo stesso diagramma, poi i messaggi */
.posta { border: 1px solid var(--riga); padding: 4px 10px; }
.posta li { --c: var(--menta2); display: grid; grid-template-columns: auto minmax(0, 1fr) auto; gap: 0 8px; padding: 5px 0; border-top: 1px solid var(--riga2); align-items: baseline; }
.posta li:first-child { border-top: 0; }
.posta .chi { font-weight: 700; color: var(--c); min-width: 0; }
.posta .chi .freccia { color: var(--spento); font-weight: 400; padding: 0 5px; }
.posta .ora { color: var(--spento); font-size: 11.5px; white-space: nowrap; font-variant-numeric: tabular-nums; text-align: right; }
.posta .testo { grid-column: 2 / -1; color: var(--tenue); font-size: 11.5px; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; overflow-wrap: anywhere; }
.posta .testo b { color: var(--testo); font-weight: 600; }
.piu { margin-top: 8px; }

/* Ufficio: una stanza per progetto, una carta per agente */
.stanza { border: 1px solid var(--riga); padding: 12px 9px 10px; margin: 0 0 14px; min-width: 0; }
.stanza legend { padding: 0 6px; display: flex; gap: 8px; align-items: baseline; max-width: 100%; min-width: 0; }
.stanza legend .t { color: var(--testo); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; min-width: 0; }
.stanza legend span + span { font-size: 11px; color: var(--tenue); white-space: nowrap; }
.scrivanie { display: grid; gap: 18px 10px; grid-template-columns: 1fr; }
.scrivanie li { min-width: 0; display: grid; }
.carta { position: relative; border: 1.5px solid var(--c); background: var(--carta); padding: 13px 10px 9px; text-align: left; min-width: 0; width: 100%; color: var(--tenue); display: grid; gap: 8px; align-content: start; transition: box-shadow 0.3s, transform 0.15s; }
.carta .chi { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: 1px 11px; align-content: start; min-width: 0; padding-bottom: 5px; }
.carta .chi .pfp { grid-row: 1 / span 3; }
.carta:hover { transform: translateY(-2px); color: var(--testo); }
.carta.viva { box-shadow: 0 0 0 1px var(--c) inset, 0 0 20px -5px var(--c); }
.carta.ferma { opacity: 0.72; }
.carta .nome { font-size: 13.5px; font-weight: 700; color: var(--testo); }
.carta .s { font-size: 11px; color: var(--c); }
.carta .s .segno { color: inherit; }
.carta .fa { font-size: 11px; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; overflow-wrap: anywhere; }
.carta .meta { font-size: 10.5px; color: var(--spento); display: flex; gap: 0 10px; flex-wrap: wrap; min-width: 0; overflow-wrap: anywhere; }
/* Chi è fermo ha la scheda stretta: foto piccola, i valori in fila senza etichette, la barra sotto. */
.carta.ferma { gap: 5px; padding-bottom: 8px; }
.carta.ferma .chi { padding-bottom: 0; }
.carta.ferma .pfp { --lato: 40px; }
.carta.ferma .pfp .cart { display: none; }
.carta.ferma .fa { -webkit-line-clamp: 1; }
/* I valori in fila sono separati da un punto che sta davanti a ognuno: quello a inizio riga resta fuori dal ritaglio. */
.carta.ferma .stat { --sep: 18px; display: flex; flex-wrap: wrap; gap: 1px 0; font-size: 11px; margin-left: calc(-1 * var(--sep)); clip-path: inset(0 0 0 var(--sep)); }
.carta.ferma .stat .r { flex: none; gap: 0; }
.carta.ferma .stat .k, .carta.ferma .stat .vuota, .carta.ferma .stat .zero, .carta.ferma .stat .lungo { display: none; }
.carta.ferma .stat .r:not(.ctx)::before { content: "·"; color: var(--spento); width: var(--sep); text-align: center; flex: none; }
.carta.ferma .stat .ctx, .carta.ferma .stat .mancanti { padding-left: var(--sep); }
.carta.ferma .stat .v { color: var(--tenue); }
.carta.ferma .stat .cache .v::before { content: "cache "; }
.carta.ferma .stat .sub .v::before { content: "↳ sub "; }
.carta.ferma .stat .ctx { order: 9; flex: 1 0 100%; gap: 8px; margin-top: 2px; }
.carta.ferma .stat .mancanti { display: block; order: 8; }
.vuote { display: flex; flex-wrap: wrap; gap: 4px 8px; }

/* ---------- Office: la mappa dall'alto ----------
   Una stanza per progetto, vista da sopra. Muri a bordo sottile, pavimento a puntini, una porta in basso.
   In alto le scrivanie di chi è sveglio, in basso il divano di chi è fermo. Ogni agente è la sua foto in
   un riquadro con l'anello del colore di stato: gli stessi colori del resto del pannello. */
.modo-ufficio { display: flex; gap: 0; margin: -6px 0 12px; font-size: 11.5px; }
.modo-ufficio button { border: 1px solid var(--riga); padding: 2px 10px; color: var(--tenue); }
.modo-ufficio button + button { border-left: 0; }
.modo-ufficio button:hover { color: var(--testo); }
.modo-ufficio button[aria-pressed="true"] { border-color: var(--menta); color: var(--menta); box-shadow: 1px 0 0 var(--menta); }
.mappa { border: 1px solid var(--riga); background: var(--velo); padding: 0; }
.mappa svg { display: block; width: 100%; height: auto; overflow: visible; }
.mappa > .largo { display: none; }
.stanza-m .muro { fill: var(--pan); stroke: var(--riga); stroke-width: 1.5; }
.stanza-m.viva .muro { stroke: var(--menta2); }
.stanza-m .pavimento { stroke: none; pointer-events: none; }
.punto-p { fill: var(--riga2); }
.stanza-m .porta { stroke: var(--sup); stroke-width: 3; fill: none; }
.stanza-m .divano { fill: var(--pan2); stroke: var(--riga2); stroke-width: 1; stroke-dasharray: 3 3; }
.nome-stanza { font: 700 9.5px var(--mono); fill: var(--tenue); letter-spacing: 0.06em; text-transform: uppercase; }
.stanza-m.viva .nome-stanza { fill: var(--menta); }
.conta-stanza { font: 600 9.5px var(--mono); fill: var(--testo); }
.avatar { --c: var(--menta2); cursor: pointer; transform-box: fill-box; transform-origin: 50% 100%; }
.avatar.c-lavoro { --c: var(--blu); } .avatar.c-aspetta { --c: var(--ambra); } .avatar.c-errore { --c: var(--rosso); }
.avatar.c-finito { --c: var(--verde); } .avatar.c-fermo, .avatar.c-previsto { --c: var(--spento); }
.avatar .sfondo { fill: var(--pan2); stroke: none; }
.avatar .anello { fill: none; stroke: var(--c); stroke-width: 1.5; }
.avatar.viva .anello { stroke-width: 2; filter: drop-shadow(0 0 4px var(--c)); }
.avatar.quieta { opacity: 0.62; }
.avatar.quieta .anello { stroke-width: 1; }
.avatar .volto { fill: var(--menta); shape-rendering: crispEdges; }
.avatar .volto .o { fill: var(--menta2); }
.avatar .ico { color: var(--c); }
.avatar .ritratto rect.fondo { fill: var(--bg); stroke: none; }
.avatar rect.cornice { fill: none; stroke: none; }
.avatar .ritratto text.emoji { font: 15px/1 "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif; }
.avatar.quieta .ritratto text.emoji { font-size: 10px; }
.avatar .tavolo { fill: var(--sopra); stroke: var(--riga); stroke-width: 1; }
.avatar .schermo { fill: var(--riga); }
.avatar.c-lavoro .schermo { fill: var(--blu); filter: drop-shadow(0 0 3px var(--blu)); }
/* I tre tasti di chi scrive, la nuvoletta di chi aspetta e i pallini dei sub-agenti al lavoro si muovono nello
   strato sopra la mappa (.batte-v, .nuvola-v, .sub-v: viste.js, avatarVivo), con transform e opacity. Qui nell'SVG
   i loro gemelli sono fermi, e nascosti finché l'avatar non sta entrando o uscendo e ha lo stato aggiornato. */
.avatar .batte { fill: var(--blu); }
.avatar:not(.entra, .entra-s, .esce, .stato-vecchio) .batte, .avatar.c-aspetta:not(.entra, .entra-s, .esce, .stato-vecchio) .nuvola, .avatar:not(.entra, .entra-s, .esce, .stato-vecchio) .subs:not(.vecchi) circle { visibility: hidden; }
.strato .batte-v, .strato .nuvola-v, .strato .sub-v { position: absolute; left: calc(var(--x) * var(--u)); top: calc(var(--y) * var(--u)); }
.strato .batte-v { width: calc(2.5 * var(--u)); height: calc(2.5 * var(--u)); background: var(--blu); animation: batte-t 0.9s linear infinite; }
.strato .batte-v.b1 { animation-delay: 0.3s; } .strato .batte-v.b2 { animation-delay: 0.6s; }
.strato .nuvola-v { width: calc(12 * var(--u)); height: calc(12 * var(--u)); background: var(--ambra); outline: calc(1 * var(--u)) solid var(--sup); outline-offset: calc(-0.5 * var(--u)); color: var(--inchiostro); font: 700 calc(10 * var(--u)) / calc(12 * var(--u)) var(--mono); text-align: center; animation: dondola 1.6s ease-in-out infinite; }
.strato .sub-v { width: calc(5.6 * var(--u)); height: calc(5.6 * var(--u)); border-radius: 50%; background: var(--blu); outline: calc(1 * var(--u)) solid var(--sup); outline-offset: calc(-0.5 * var(--u)); box-shadow: 0 0 calc(4 * var(--u)) var(--blu); animation: batte 1.5s ease-in-out infinite; }
.avatar .nuvola rect { fill: var(--c); stroke: var(--sup); stroke-width: 1; }
.avatar .nuvola text { font: 700 10px var(--mono); fill: var(--inchiostro); }
.avatar .subs circle { fill: var(--blu); stroke: var(--sup); stroke-width: 1; }
.avatar .subs text { font: 600 7.5px var(--mono); fill: var(--blu); }
.avatar .chi { font: 400 8px var(--mono); fill: var(--tenue); }
.avatar.viva .chi { fill: var(--testo); }
.avatar .presa { fill: transparent; stroke: none; }
.avatar:hover { opacity: 1; }
.avatar:hover .anello, .avatar.scelto .anello { stroke: var(--testo); stroke-width: 2; }
.avatar.scelto { opacity: 1; }
.avatar:focus-visible { outline: 1.5px solid var(--testo); outline-offset: 2px; }
.avatar.entra { animation: entra 0.9s cubic-bezier(0.16, 1, 0.3, 1) both; }
.avatar.esce { animation: esce-a 1.2s ease-in both; pointer-events: none; }
/* A scatti, ma scritti nei fotogrammi e non con steps(), che WebKit anima sul filo principale. */
@keyframes batte-t { 0%, 32.99% { opacity: 0.25; } 33%, 100% { opacity: 1; } }
@keyframes dondola { 50% { transform: translateY(calc(-2 * var(--u))); } }
@keyframes entra { from { opacity: 0; transform: translateY(26px); } }
@keyframes esce-a { to { opacity: 0; transform: translateY(26px); } }
/* I messaggi: una scia appena visibile tra i due avatar, e una luce che la percorre. */
.impulso { --c: var(--blu); pointer-events: none; }
.impulso.aspetta { --c: var(--ambra); }
.impulso .scia { fill: none; stroke: var(--c); stroke-width: 1; stroke-dasharray: 2 4; opacity: 0.35; }
/* La luce è nello strato sopra la mappa (viste.js: mappa): un punto col suo alone, che corre da un capo all'altro
   della striscia con transform e basta. */
.impulso-v { --c: var(--blu); --tr: 3; --alone: 4; }
.impulso-v.aspetta { --c: var(--ambra); }
.impulso-v > .punto { top: calc(var(--alone) * var(--u)); bottom: calc(var(--alone) * var(--u)); left: 0; width: calc(var(--l) * 0.05 * var(--u)); border-radius: calc(1.5 * var(--u)); background: color-mix(in srgb, var(--c) 55%, var(--lume)); box-shadow: 0 0 calc(3 * var(--u)) var(--c); animation: impulso 2.2s linear infinite; }
@keyframes impulso { from { transform: translateX(-100%); } to { transform: translateX(calc(var(--l) * var(--u))); } }
.mappa-legenda { margin: 10px 0 0; font-size: 11.5px; gap: 2px 14px; }
.pip-l.vuoto { background: none; border: 1px dashed var(--c); }
/* La scheda dell'avatar scelto: resta in vista in fondo mentre si scorre la mappa. Non è una finestra sopra il resto. */
.scheda-agente { position: sticky; bottom: 34px; z-index: 3; margin-top: 18px; display: grid; gap: 8px; background: var(--fumetto); padding: 14px 12px 10px; }
.scheda-agente .chi { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: 0 11px; align-items: start; padding-right: 22px; }
.scheda-agente .pfp { --lato: 48px; }
.scheda-agente .nome { font-size: 13.5px; font-weight: 700; color: var(--testo); }
.scheda-agente .s { font-size: 11px; color: var(--c); }
.scheda-agente .s .segno { color: inherit; }
.scheda-agente .fa { font-size: 11px; color: var(--tenue); display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; overflow-wrap: anywhere; margin-top: 2px; }
.scheda-agente .meta { font-size: 10.5px; color: var(--spento); display: flex; gap: 0 10px; flex-wrap: wrap; }
.scheda-agente p.muto { font-size: 11px; }
.scheda-agente .chiudi { position: absolute; top: 6px; right: 8px; color: var(--tenue); padding: 2px 5px; }
.scheda-agente .chiudi:hover { color: var(--testo); }
.scheda-agente .azioni { display: flex; gap: 8px; align-items: baseline; flex-wrap: wrap; }

/* Incroci */
.esito { padding: 9px 12px; }
.esito h3 { margin-bottom: 2px; }
.esito p { font-size: 11.5px; overflow-wrap: anywhere; }
.zona { padding: 7px 0; border-top: 1px dashed var(--riga2); display: grid; gap: 4px; min-width: 0; }
h2 + .zona { border-top: 0; padding-top: 0; }
.zona.box { padding: 9px 12px; border: 1.5px solid var(--c); margin-bottom: 10px; }
.zona .chi { display: flex; flex-wrap: wrap; gap: 4px 8px; }
.gettone { display: inline-flex; gap: 7px; align-items: center; padding: 0 6px; border: 1px solid var(--riga); color: var(--testo); font-size: 11.5px; max-width: 100%; min-width: 0; }
.gettone .muto { font-size: 11px; }

/* Interattività: quello che si preme ha il cursore a mano, risponde al passaggio e al tasto premuto,
   e si raggiunge con Tab. Sopra ogni filo ce n'è uno invisibile e largo, che prende il mouse. */
.clic { cursor: pointer; }
/* Anche i riquadri tratteggiati, che dentro sono vuoti, prendono il mouse su tutta la superficie. */
.nodo > rect:first-child { pointer-events: all; }
.nodo.clic:hover > rect:first-child { fill: var(--sopra); stroke-width: 2; }
.nodo.clic:active > rect:first-child { fill: var(--riga2); }
.nodo.previsto.clic:hover > rect:first-child { stroke: var(--tenue); }
.nodo.clic:hover .nome { fill: var(--menta); }
.nodo:focus-visible, .pillola:focus-visible { outline: 1.5px solid var(--testo); outline-offset: 3px; }
.nodo.clic:focus-visible > rect:first-child { fill: var(--sopra); stroke-width: 2.5; }
.pillola rect { fill: var(--c); }
.pillola text { font: 700 9.5px var(--mono); fill: var(--inchiostro); }
.pillola:hover rect { filter: brightness(1.18) drop-shadow(0 0 4px var(--c)); }
.pillola:active rect { filter: brightness(0.86); }
.tocco { fill: none; stroke: transparent; stroke-width: 14; pointer-events: stroke; }
.tocco:hover { stroke: color-mix(in srgb, var(--menta) 8%, transparent); }
.tocco.clic:hover { stroke: color-mix(in srgb, var(--menta) 18%, transparent); }
.tocco.clic:active { stroke: color-mix(in srgb, var(--menta) 33%, transparent); }
.arco-testo.clic:hover { text-decoration: underline; }
.come { margin-top: 6px; font-size: 11px; }
.vai-coda:hover { text-decoration: underline; }
.vai-coda:active { color: var(--testo); }
/* Il riquadro che compare sopra nodi e fili: chi, cosa, quanti messaggi. */
.fumetto { position: fixed; z-index: 20; left: 0; top: 0; max-width: min(250px, calc(100vw - 8px)); display: grid; gap: 1px; padding: 6px 9px; background: var(--fumetto); border: 1px solid var(--menta2); box-shadow: 0 6px 22px #000b; font-size: 11px; color: var(--testo); pointer-events: none; overflow-wrap: anywhere; }
.fumetto b { color: var(--menta); letter-spacing: 0.03em; }
.fumetto .fa { color: var(--tenue); margin-top: 3px; padding-top: 3px; border-top: 1px dashed var(--riga2); }
/* Dove porta un clic si accende un attimo. Con prefers-reduced-motion il bordo resta fermo e poi sparisce. */
.lampo { outline: 2px solid var(--menta); outline-offset: 3px; animation: lampo 1.7s ease-out both; }
@keyframes lampo { 0%, 35% { outline-color: var(--menta); outline-offset: 3px; } 100% { outline-color: transparent; outline-offset: 7px; } }

/* La riga in fondo: la barra di stato della prova 2, col cursore che lampeggia */
.piede { position: sticky; bottom: 0; z-index: 4; display: flex; gap: 10px; align-items: center; padding: 6px 12px 8px; font-size: 11.5px; background: var(--fondo); }
.piede .scr { flex: 1; min-width: 0; background: var(--riga-piede); padding: 2px 8px; color: var(--menta); display: flex; align-items: center; gap: 0.6ch; white-space: nowrap; }
.piede .scr span { min-width: 0; overflow: hidden; text-overflow: ellipsis; }
.piede .scr i { flex: none; width: 7px; height: 13px; background: var(--menta); animation: lamp 1s linear infinite; }
.piede .orol { color: var(--tenue); font-variant-numeric: tabular-nums; }
@keyframes lamp { 0%, 49.99% { opacity: 1; } 50%, 100% { opacity: 0; } }

/* ---------- La gerarchia visiva ----------
   Quattro regole, per tutte le viste:
   1. Tre livelli di testo e basta: titolo (15px, pieno), corpo (12.5px, chiaro), nota (11px, grigio --tenue).
      Il grigio resta solo per le note; il testo non usa più --spento, che sul fondo non arriva a 4,5:1.
   2. Il colore dice solo stato (ambra, blu, rosso, verde di «fatto») e azione (menta). I titoli delle
      sezioni, i nomi delle corsie e le etichette delle righe sono neutri.
   3. Più respiro: 30px tra i blocchi, 14-16px dentro le schede.
   4. Un'etichetta si dice una volta, e una riga vuota non si scrive (questo è fatto in viste.js); le
      spiegazioni lunghe stanno dietro «how to read this». */
/* --- 1 e 2: titoli di sezione neutri e più grandi; il sottotitolo è una nota --- */
h2 { color: var(--testo); font-size: 13.5px; letter-spacing: 0.04em; margin: 30px 0 12px; }
h2 small { color: var(--tenue); font-size: 11px; }
h2 small.num { color: var(--tenue); font-weight: 400; font-size: 11.5px; }
main { padding-top: 18px; }

/* --- Overview --- */
.legenda.fili { font-size: 10.5px; gap: 2px 12px; margin-top: 8px; opacity: 0.85; }
.bots { gap: 30px 16px; }
.bot { padding: 16px 14px 12px; }
.bot-nome { font-size: 15px; }
.bot-cosa { color: var(--tenue); font-size: 11px; -webkit-line-clamp: 2; }
/* La scheda tecnica: una nota, non il centro. Etichette grigie, valori chiari, niente righe vuote. */
.bot .stat { font-size: 11px; padding-top: 9px; margin-top: 2px; }
.bot .stat .k { color: var(--tenue); }
.bot .stat .r.sub.zero { display: none; }
/* Le righe della tabella: l'etichetta è una nota grigia, il valore è il testo. «now» è la riga che conta. */
.tab { margin-top: 12px; }
.tab th { color: var(--tenue); font-weight: 400; letter-spacing: 0.04em; }
.tab th, .tab td { padding: 7px 0; border-top-color: transparent; }
.tab tr:first-child th, .tab tr:first-child td { border-top: 1px solid var(--riga2); padding-top: 10px; }
.tab tr:first-child td { font-size: 12.5px; }
.tab tr:first-child td .pezzo:first-child { font-weight: 600; }
.tab td .muto { color: var(--tenue); }
/* La coda in breve dentro la scheda del bot che tiene la coda: il titolo neutro, i numeri restano di stato. */
.coda-testa .t { color: var(--testo); }

/* --- Queue --- */
/* Le decisioni: carte staccate invece di una colonna di righe; in testa il titolo, il resto è nota. */
.decidi { display: grid; gap: 10px; border: 0; background: none; }
.dec, .dec + .dec { border: 1px solid var(--riga2); background: var(--carta); }
.dec.p0 { border-left: 3px solid var(--p0); } .dec.p1 { border-left: 3px solid var(--p1); }
.dec-tasto { padding: 14px 14px 8px; gap: 7px; }
.dec-domande { padding: 0 14px; }
.dec-piede { padding: 10px 14px 12px; }
.dec-cosa { font-size: 15px; order: -1; }
.dec-testa { order: 0; }
.dec-testa .prog { font-size: 10.5px; color: var(--tenue); }
.dec-testa .pal { display: none; }
/* «answer in <bot>'s chat ›»: su una carta coi tasti compare al passaggio o col fuoco dentro la carta; su
   una carta senza opzioni è l'unica strada, e resta sempre. */
.dec.con-tasti .dec-piede .va { visibility: hidden; }
.dec.con-tasti:hover .dec-piede .va, .dec.con-tasti:focus-within .dec-piede .va { visibility: visible; }
.dec-piede .muto { color: var(--tenue); }
.sola-lettura { margin-top: 12px; color: var(--tenue); }
/* I tre contatori: il numero è il titolo, l'etichetta la nota. */
.conti { margin-bottom: 4px; }
.conto-coda { padding: 12px 12px 10px; }
.conto-coda b { font-size: 30px; }
/* Le corsie: il nome del progetto neutro; sulle righe lo stato si scrive solo quando non è «waiting on you». */
.corsia-testa { padding: 16px 2px 10px; }
.corsia-testa .nome { color: var(--testo); }
.voce + .voce { border-top-color: transparent; }
.voce-testa { padding: 6px 4px 6px 5px; }
.voce .sotto { color: var(--tenue); }
.voce .st.c-aspetta { display: none; }
.legenda-p { margin-top: 26px; }

/* --- Le spiegazioni: chiuse, a un clic --- */
details.nota { margin-top: 26px; max-width: 75ch; }
details.nota summary { color: var(--tenue); font-size: 11px; cursor: pointer; width: fit-content; list-style: none; }
details.nota summary::-webkit-details-marker { display: none; }
details.nota summary::before { content: "? "; color: var(--menta2); }
details.nota summary:hover, details.nota[open] summary { color: var(--menta); }
details.nota p { margin-top: 6px; font-size: 11.5px; color: var(--testo2); }
.diagramma + .legenda.fili + details.nota { margin-top: 8px; }

/* --- Flows --- */
/* I messaggi: chi scrive a chi è il titolo della riga, l'ora è una nota. */
.posta .ora { color: var(--tenue); font-size: 11px; }
.posta .chi .freccia { color: var(--tenue); }
.piu.tasto { margin-top: 12px; }

/* --- Office --- */
.filtri.legenda { margin-bottom: 10px; }
.mappa-legenda { font-size: 10.5px; gap: 2px 12px; margin: 10px 0 0; opacity: 0.85; }
.come { color: var(--tenue); font-size: 11px; margin-top: 12px; }
.uffici { margin-top: 6px; } .stanza { margin-bottom: 30px; padding: 16px 12px 12px; }
.carta .meta, .scheda-agente .meta { color: var(--tenue); }
.scheda-agente .nome { font-size: 15px; }
.vuote { margin-top: -2px; }

/* --- Overlaps --- */
.esito { padding: 14px 14px 12px; }
.esito h3 { font-size: 15px; margin-bottom: 4px; }
.esito p { color: var(--tenue); font-size: 11.5px; }
.zona { padding: 9px 0; }
.zona .mono { color: var(--testo); }

/* --- Testo che era «spento»: ora è una nota leggibile --- */
.fredda, .manca, .breve-numeri b, .conto-coda.zero b { color: var(--tenue); }

/* --- La sandbox degli audit (0.7.6) ---
   Chi sta eseguendo codice di terzi porta un lucchetto, nell'Office entra nella stanza recintata, e nel
   tabellone compare «N in sandbox». Menta per quello che si preme, rosso solo per i tentativi bloccati.
   Le animazioni sono solo opacità e scala; con prefers-reduced-motion non c'è nessun lampo: cambia il numero. */
.lucch-i { width: 12px; height: 12px; flex: none; fill: none; stroke: currentColor; stroke-width: 2.4; stroke-linecap: square; overflow: visible; }
.lucch-i .p { fill: currentColor; stroke: none; }
[data-blocchi] { position: relative; }
/* Il lampo: un velo rosso che si spegne, e il numero che torna alla sua misura. */
:not(rect)[data-blocchi].lampo-r::after { content: ""; position: absolute; inset: -2px; background: var(--rosso); opacity: 0; pointer-events: none; animation: lampo-r 0.9s ease-out; }
[data-blocchi].lampo-r b, b[data-blocchi].lampo-r { animation: scatto 0.9s cubic-bezier(0.16, 1, 0.3, 1); }
.lampo-b { fill: var(--rosso); stroke: none; opacity: 0; pointer-events: none; }
.lampo-b.lampo-r { animation: lampo-r 0.9s ease-out; }
@keyframes lampo-r { 0% { opacity: 0.62; } 100% { opacity: 0; } }
@keyframes scatto { 0% { transform: scale(1.3); } 100% { transform: scale(1); } }
b.blk { color: var(--rosso); font-weight: 700; display: inline-block; }
/* nel tabellone, accanto agli altri conteggi */
.tab-sbx { display: inline-flex; flex: none; border-left: 1px solid var(--riga2); }
.tab-n.sbx { color: var(--menta2); } .tab-n.sbx .lucch-i { color: var(--menta); }
.tab-n.sbx[aria-pressed="true"] { border-color: var(--menta); color: var(--testo); background: color-mix(in srgb, var(--menta) 12%, transparent); }
.tab-n.blk { font-weight: 400; color: var(--rosso); }
/* sulla foto: l'angolo in alto a destra */
.pfp .lucch { position: absolute; z-index: 2; top: -7px; right: -7px; display: inline-flex; align-items: center; gap: 2px; padding: 2px 3px; background: var(--sup); border: 1px solid var(--menta); color: var(--menta); cursor: pointer; font-size: 9px; line-height: 1; }
.pfp .lucch .lucch-i { width: 10px; height: 10px; }
.pfp .lucch.blk { border-color: var(--rosso); }
.pfp .lucch b { color: var(--rosso); }
.pfp .lucch:hover { background: var(--menta); color: var(--inchiostro); }
.chi-r .pfp .lucch { top: -5px; right: -6px; padding: 1px 2px; } .chi-r .pfp .lucch b { display: none; }
.carta.ferma .pfp .lucch b { display: none; }
/* scritto: «in sandbox · 3 blocked» */
.in-sbx { display: flex; align-items: center; gap: 6px; max-width: 100%; margin-top: 4px; padding: 1px 6px; border: 1px dashed var(--menta2); color: var(--menta); font-size: 11px; text-align: left; }
.in-sbx:hover { border-style: solid; background: color-mix(in srgb, var(--menta) 10%, transparent); }
.in-sbx .muto { min-width: 0; }
.scrivanie li > .in-sbx { margin-top: 6px; }
/* nell'Office: la stanza recintata */
.stanza-m.recinto { cursor: pointer; }
.stanza-m.recinto .muro { stroke: var(--menta2); stroke-width: 1.5; }
.stanza-m.recinto.viva .muro { stroke: var(--menta); }
.stanza-m.recinto .rete { fill: none; stroke: var(--menta2); stroke-width: 1; stroke-dasharray: 2 3; pointer-events: none; }
.stanza-m.recinto .lucch-i { color: var(--menta2); stroke-width: 2.6; }
.stanza-m.recinto.viva .lucch-i { color: var(--menta); }
.stanza-m.recinto:hover .muro, .stanza-m.recinto.scelta .muro { stroke: var(--testo); }
.stanza-m.recinto:focus-visible { outline: 1.5px solid var(--testo); outline-offset: 2px; }
.conta-stanza .blk { fill: var(--rosso); font-weight: 700; }
.finita-m { font: 400 8.5px var(--mono); fill: var(--tenue); cursor: pointer; }
.finita-m .va { fill: var(--menta2); } .finita-m:hover { fill: var(--testo); }
.avatar .lucch-m { cursor: pointer; }
.avatar .lucch-m > rect:first-child { fill: var(--sup); stroke: var(--menta); stroke-width: 1; }
.avatar .lucch-m.blk > rect:first-child { stroke: var(--rosso); }
.avatar .lucch-m .lucch-i { color: var(--menta); stroke-width: 3; }
.avatar .lucch-m:hover > rect:first-child { fill: var(--menta); } .avatar .lucch-m:hover .lucch-i { color: var(--inchiostro); }
.avatar.entra-s { animation: entra-s 0.7s cubic-bezier(0.16, 1, 0.3, 1) both; transform-origin: 50% 50%; }
@keyframes entra-s { from { opacity: 0; transform: scale(0.55); } }
.pip-l.rete { background: none; border: 1px dashed var(--menta); outline: 1px solid var(--menta2); outline-offset: 1px; }
.stanza.recinto { border: 1px solid var(--menta2); outline: 1px dashed var(--menta2); outline-offset: -5px; padding: 14px 13px 12px; }
.stanza.recinto legend .t { display: inline-flex; align-items: center; gap: 6px; color: var(--menta); }
/* le prove, una per riga */
.prove, .prove-altre { display: grid; gap: 2px; }
.prova-r { display: grid; grid-template-columns: auto minmax(0, 1fr) auto auto; grid-template-areas: "i n s b" "i f f f"; gap: 0 8px; align-items: baseline; width: 100%; padding: 3px 5px; border: 1px solid transparent; text-align: left; color: var(--menta); }
.prova-r .lucch-i { grid-area: i; align-self: center; }
.prova-r .nome { grid-area: n; color: var(--testo); font-weight: 700; }
.prova-r .s { grid-area: s; font-size: 11px; color: var(--testo2); white-space: nowrap; }
.prova-r .blk { grid-area: b; font-size: 11px; }
.prova-r .fa { grid-area: f; font-size: 11px; color: var(--tenue); }
.prova-r.finita { color: var(--menta2); } .prova-r.finita .nome { font-weight: 400; }
.prova-r:hover { border-color: var(--riga); background: var(--pan2); }
.prova-r[aria-pressed="true"] { border-color: var(--menta2); }
/* la scheda di una prova: sotto ogni vista, attaccata al fondo come quella di un agente */
.prova:empty { display: none; }
.prova { position: sticky; bottom: 34px; z-index: 5; width: 100%; max-width: 1240px; margin: 0 auto; padding: 0 12px 4px; }
.scheda-prova { background: var(--fumetto); padding: 0; box-shadow: 0 -10px 26px #000a; }
html.light .scheda-prova { box-shadow: 0 -8px 22px #10231c22; }
.scheda-prova.acceso { box-shadow: 0 0 0 1px var(--menta) inset, 0 -10px 26px #000a; }
html.light .scheda-prova.acceso { box-shadow: 0 0 0 1px var(--menta) inset, 0 -8px 22px #10231c22; }
.prova-corpo { display: grid; gap: 8px; padding: 14px 12px 10px; max-height: min(64vh, 560px); overflow: auto; }
.scheda-prova .chiudi { position: absolute; top: 6px; right: 8px; color: var(--tenue); padding: 2px 5px; }
.scheda-prova .chiudi:hover { color: var(--testo); }
.prova-t { display: flex; align-items: baseline; gap: 4px 9px; flex-wrap: wrap; padding-right: 24px; color: var(--menta); }
.prova-t .lucch-i { align-self: center; width: 14px; height: 14px; }
.prova-t .nome { font-size: 15px; font-weight: 700; color: var(--testo); min-width: 0; }
.prova-t .s { font-size: 11px; color: var(--testo2); }
.prova-t .blk { font-size: 12.5px; margin-left: auto; padding: 0 5px; border: 1px solid var(--rosso); }
.prova-t .blk.zero { color: var(--tenue); border-color: var(--riga); font-weight: 400; }
.prova-chi { font-size: 11px; margin-top: -4px; }
.prova-dati .lunga { align-items: flex-start; }
.prova-dati .lunga .v { white-space: normal; overflow-wrap: anywhere; text-align: right; }
.prova-dati .v b { color: var(--testo); }
.reg-n { font-size: 11px; }
.reg-t { display: flex; gap: 8px; align-items: baseline; font-size: 11px; color: var(--testo); padding-top: 6px; border-top: 1px solid var(--riga2); }
.reg-t .muto { min-width: 0; }
.reg { font: 11px/1.5 var(--mono); color: var(--testo2); background: var(--bg); border: 1px solid var(--riga2); padding: 7px 9px; max-height: 42vh; overflow: auto; white-space: pre; tab-size: 2; }
.reg .sez { color: var(--menta); font-weight: 700; } .reg .no { color: var(--rosso); }
.reg:focus-visible { outline: 1.5px solid var(--testo); outline-offset: 1px; }
.prove-altre { padding-top: 6px; border-top: 1px solid var(--riga2); }
@container app (max-width: 520px) {
  /* Nel pannello stretto «N in sandbox · N blocked» va a capo, sotto gli altri conteggi, per intero. */
  .tab-riga.con-sbx { flex-wrap: wrap; row-gap: 3px; }
  .tab-riga.con-sbx .tab-sbx { flex-basis: 100%; border-left: 0; }
  .tab-riga.con-sbx .tab-sbx .tab-n:first-child { padding-left: 2px; }
}

/* Con cinque viste, nel pannello stretto il numero resta solo dove c'è da guardare. */
@container app (max-width: 460px) {
  .viste button:not(.amb) .conta { display: none; }
}
@container app (max-width: 400px) {
  /* Nel pannello stretto il tabellone resta su una riga: «waiting» ed «errors» diventano il loro segno. */
  .tab-altri .tab-n span { display: none; }
  .tab-altri .c-aspetta b::before { content: "⚠\\FE0E "; font-weight: 400; } .tab-altri .c-errore b::before { content: "✗ "; font-weight: 400; }
  .tab-n { padding: 1px 5px; }
}
@container app (max-width: 350px) {
  .viste button:not(.amb) .conta { display: none; }
  .viste { letter-spacing: 0.02em; gap: 3px; font-size: 11px; }
  .conto-coda b { font-size: 22px; } .conto-coda { padding: 8px 8px 7px; }
  .pfp { --lato: 48px; } .bot-testa .pfp { --lato: 52px; }
  .stat .lungo { display: none; }
  main { padding-left: 10px; padding-right: 10px; }
}
@container app (min-width: 620px) {
  .viste { gap: 6px 22px; font-size: 12.5px; letter-spacing: 0.08em; }
  .bots { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .scrivanie { grid-template-columns: repeat(auto-fill, minmax(264px, 1fr)); gap: 22px 14px; }
  .diagramma > .stretto { display: none; } .diagramma > .largo { display: block; }
  .mappa > .stretto { display: none; } .mappa > .largo { display: block; }
  .arco-testo { font-size: 11px; } .nodo .ruolo, .pillola text { font-size: 10.5px; }
  /* La scheda del bot che tiene la coda prende tutta la riga: la scheda a sinistra, la coda accanto. */
  .bot.con-coda { grid-column: 1 / -1; display: grid; grid-template-columns: minmax(0, 5fr) minmax(0, 6fr); gap: 0 20px; align-items: start; }
  .bot-sx { display: block; min-width: 0; }
  .bot.con-coda .coda { margin-top: 0; padding-top: 0; border-top: 0; }
}
@container app (min-width: 760px) {
  /* Nel pannello largo: le decisioni a sinistra, tutta la coda a destra. */
  .vcoda { grid-template-columns: minmax(0, 5fr) minmax(0, 6fr); gap: 30px; align-items: start; }
}
@container app (min-width: 980px) {
  main { padding: 18px 22px; }
  .bots { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .uffici { columns: 2; column-gap: 14px; } .stanza { break-inside: avoid; }
}
@media (prefers-reduced-motion: reduce) {
  * { animation: none !important; transition: none !important; }
  /* I fili si fermano: restano i trattini col loro colore, pieno, e il quadratino su chi riceve. */
  .luce { display: none; } .mosso { --pieno: var(--c); } .strato i.capo { display: block; }
  /* Nella mappa: niente luce che corre (resta la scia), tasti e sub-agenti fermi e accesi. */
  .impulso-v { display: none; } .impulso .scia { opacity: 0.7; }
  .lume, .gira::before { display: none; }
  .carta:hover { transform: none; }
}
/* Lo stesso quando le animazioni sono spente nelle impostazioni del plugin: regia.js mette \`fermo\` sulla pagina. */
html.fermo * { animation: none !important; transition: none !important; }
html.fermo .luce { display: none; } html.fermo .mosso { --pieno: var(--c); } html.fermo .strato i.capo { display: block; }
html.fermo .carta:hover { transform: none; }
html.fermo .impulso-v, html.fermo .lume, html.fermo .gira::before { display: none; } html.fermo .impulso .scia { opacity: 0.7; }
/* A pagina nascosta (un'altra scheda, la finestra ridotta, lo schermo spento) non si muove niente: regia.js mette
   \`nascosta\` sulla pagina e ferma anche i suoi timer; al ritorno tutto riprende da dov'era. */
html.nascosta *, html.nascosta *::before, html.nascosta *::after { animation-play-state: paused !important; }

/* ---------- La finestra di contesto ----------
   Tre posti, gli stessi colori: sotto il 60% menta, dal 60 ambra, dall'80 rosso.
   1. Il bordo della foto è il contatore: la traccia spenta tutto intorno e, sopra, la parte piena, che
      parte dall'angolo in basso a sinistra e gira in senso orario. Il cartellino resta sopra il bordo.
      Senza il dato (\`con-ctx\` non c'è) il bordo è quello di sempre. La foto resta quadrata.
   2. Nel tabellone, una riga con «context ≥80%» e «60-80%», solo quando qualcuno c'è.
   3. La vista Context: una riga a testa, con la barra e le due tacche fisse.
   Niente di questo c'è se il file di stato non porta il contesto di nessuno. */
.k-ok { --k: var(--menta); } .k-ambra { --k: var(--ambra); } .k-rosso { --k: var(--rosso); }
.pfp { --bw: 1.5px; } .chi-r .pfp, .fin .pfp { --bw: 1px; }
.pfp.con-ctx { border-color: var(--riga); }
.pfp .bordo { position: absolute; top: calc(var(--bw) / -2); left: calc(var(--bw) / -2); width: calc(100% + var(--bw)); height: calc(100% + var(--bw)); overflow: visible; pointer-events: none; fill: none; stroke: var(--k); stroke-width: var(--bw); stroke-linecap: square; stroke-linejoin: miter; }
.pfp .bordo.vecchio, .avatar .metro.vecchio { opacity: 0.5; }
.pct-ctx { display: block; font-size: 10.5px; line-height: 1.3; color: var(--k); }
.pct-ctx b { font-weight: 600; }
.pct-ctx.vecchio { opacity: 0.6; }
.carta .chi .pfp.con-ctx { grid-row: 1 / span 4; }
/* Nella mappa: la traccia e la parte piena stanno sopra l'anello, che tiene il suo alone del colore di stato. */
.avatar .traccia { fill: none; stroke: var(--riga); stroke-width: 1.5; }
.avatar .metro { fill: none; stroke: var(--k); stroke-width: 1.5; stroke-linecap: square; stroke-linejoin: miter; }
.avatar.viva .traccia, .avatar.viva .metro { stroke-width: 2; }
.avatar.quieta .traccia, .avatar.quieta .metro { stroke-width: 1; }
.avatar:hover .traccia, .avatar.scelto .traccia { stroke: var(--testo); stroke-width: 2; }
.avatar:hover .metro, .avatar.scelto .metro { stroke-width: 2; }
.avatar .pct { font: 600 7.5px var(--mono); fill: var(--k); font-variant-numeric: tabular-nums; }
.avatar .pct.vecchio { opacity: 0.6; }
/* Tabellone */
.tab-ctx { display: flex; align-items: stretch; gap: 4px; margin-top: 4px; padding-top: 4px; border-top: 1px dotted var(--riga2); white-space: nowrap; }
.tab-n.ctx { border-color: color-mix(in srgb, var(--c) 60%, transparent); color: var(--testo); }
.tab-n.ctx[aria-expanded="true"], .tab-n.ctx:hover { border-color: var(--c); }
.tab-ctx .collega { margin-left: auto; align-self: center; font-size: 11px; }
.chi-r.ctx-r { grid-template-areas: "f n d"; }
.chi-r.ctx-r .chi-dove b { color: var(--k); font-weight: 700; font-size: 11.5px; }
.chi-r i.vuoto, .fin i.vuoto { display: block; flex: none; width: 18px; height: 18px; border: 1px solid var(--riga); background: var(--pan2); }
.chi-r i.vuoto { grid-area: f; width: 26px; height: 26px; border-color: var(--k, var(--riga)); }
/* Vista Context */
.finestre { border: 1px solid var(--riga); }
.finestre li + li { border-top: 1px solid var(--riga2); }
.fin { display: grid; grid-template-columns: 18px minmax(0, 1fr) minmax(70px, 42%) 4.5ch; grid-template-areas: "f n b p" "f s s s"; gap: 0 9px; align-items: center; width: 100%; padding: 6px 9px; text-align: left; color: var(--tenue); min-width: 0; }
.fin > .pfp, .fin > i.vuoto { grid-area: f; } .fin-n { grid-area: n; } .fin-s { grid-area: s; } .fin > .barra-f, .fin-vuota { grid-area: b; } .fin-p { grid-area: p; }
button.fin:hover { background: var(--pan2); }
.fin .pfp { --lato: 18px; }
.fin-n { color: var(--testo); font-weight: 600; }
.fin-p { text-align: right; color: var(--k); font-weight: 700; }
.fin.k-ok .fin-p { color: var(--testo); font-weight: 600; }
.fin-s { font-size: 10.5px; }
.fin.in-ciclo .fin-s { color: var(--testo2); }
.fin.vecchio .barra-f, .fin.vecchio .fin-p { opacity: 0.55; }
.barra-f { display: block; width: 100%; height: 12px; overflow: visible; }
.barra-f .fondo { fill: var(--riga2); }
.barra-f .pieno { fill: var(--k); }
.barra-f .tacca { fill: none; stroke: var(--tenue); stroke-width: 1; }
.fin.senza .fin-p, .fin.senza .fin-n { color: var(--spento); font-weight: 400; }
.fin.senza .fin-s { color: var(--spento); }
.fin-vuota { height: 0; border-top: 1px dashed var(--riga2); }
/* Nel pannello largo tutto su una riga, come una tabella: foto, nome, barra, numero, stato. */
@container app (min-width: 620px) {
  .fin { grid-template-columns: 18px 15em minmax(120px, 1fr) 4.5ch 17em; grid-template-areas: "f n b p s"; gap: 0 12px; }
}
/* Il diagramma della Overview: lo stesso contatore sulla foto di ogni bot, col numero accanto. */
.nodo .ctx-n .traccia { fill: none; stroke: var(--riga); stroke-width: 1.5; }
.nodo .ctx-n .metro { fill: none; stroke: var(--k); stroke-width: 2; stroke-linecap: square; stroke-linejoin: miter; }
.nodo .ctx-n .pct { font: 600 8.5px var(--mono); fill: var(--k); font-variant-numeric: tabular-nums; }
.nodo .ctx-n.vecchio { opacity: 0.55; }
    </style>
  </head>
  <body>
    <div class="app">
      <header class="testa">
        <div class="barra">
          <i></i><i></i><i></i>
          <h1>regia — your sessions, live</h1>
          <button class="aggiorna" id="aggiorna" type="button" title="Ask PromptOps for the sessions again">[ refresh ]</button>
        </div>
        <nav class="viste" role="tablist" aria-label="Views" id="schede"></nav>
        <div class="tabellone" id="tabellone" role="group" aria-label="Agents at a glance"></div>
        <div class="fonti" id="fonti" aria-live="polite"></div>
      </header>
      <div class="avviso" id="avviso" role="status" hidden></div>
      <main id="vista"><p class="scheletro">waiting for PromptOps…</p></main>
      <footer class="piede"><div class="scr"><b>#</b><span id="scr">loading</span><i></i></div><span class="orol" id="orol"></span></footer>
    </div>
    <script>
(() => {
'use strict'
const __regiaModules = {}
const __regiaDone = {}
function __regia(name) {
  if (!__regiaDone[name]) { __regiaDone[name] = {}; __regiaModules[name](__regiaDone[name]) }
  return __regiaDone[name]
}
__regiaModules["testi.js"] = function (__exports) {
// The text table of the panel: every sentence, label, tooltip and status word a person reads lives
// here, in English. The views (viste.js) and the glue (regia.js) take all their text from this table.
// To add a language, provide another object with the same keys (strings, or functions that return
// strings when the text holds values) and pick it where \`T\` is imported.
// Plural pairs are \`[one, many]\`, used as \`plurale(n, ...T.n.agent)\`.
// In PromptOps a «bot» of Regia for Orca is a session, and its workers are the session's sub-agents.

// The hover box marks the line that says what a click does with this prefix (regia.js styles it).
const CLICK = 'click: '

const T = {
  click: CLICK,
  openInApp: 'Open in PromptOps',
  who: 'Who hands work to whom',
  howToRead: 'how to read this',

  // Nouns with a singular and a plural form.
  n: {
    agent: ['agent', 'agents'],
    agentIs: ['agent is', 'agents are'],
    taskIs: ['session is', 'sessions are'],
    moreAgent: ['more agent', 'more agents'],
    moreWorker: ['more sub-agent', 'more sub-agents'],
    message: ['change', 'changes'],
    messageToday: ['change today', 'changes today'],
    openItem: ['open session', 'open sessions'],
    tab: ['workspace', 'workspaces'],
    subAgent: ['sub-agent', 'sub-agents'],
    otherBot: ['session', 'sessions'],
    worker: ['sub-agent', 'sub-agents'],
    room: ['room', 'rooms'],
    question: ['question', 'questions'],
    option: ['option', 'options'],
    subAgentWorking: ['sub-agent working', 'sub-agents working'],
    providerAgent: (nome) => [\`\${nome} agent\`, \`\${nome} agents\`]
  },

  // Time.
  tempo: {
    unit: { s: ' s', min: ' min', h: ' h', d: ' d' },
    ago: (d) => \`\${d} ago\`,
    forDur: (d) => \` for \${d}\`,
    months: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
  },

  // Status words (the views keep the Italian keys; these are what is shown).
  stato: {
    working: 'working',
    waitingOnYou: 'waiting on you',
    forYou: 'for you',
    done: 'done',
    error: 'error',
    idle: 'idle',
    standby: 'in standby',
    planned: 'planned',
    inProgress: 'in progress',
    workersBusy: 'sub-agents busy',
    failed: 'failed',
    failing: 'failing',
    open: 'open'
  },

  // Header: silent while the snapshot arrives; a line shows only when there is none.
  fonti: {
    noSnapshot: 'PromptOps has not sent the sessions yet',
    omitted: (sessioni, sub) => \`Too much to show at once: \${[sessioni ? \`\${sessioni} quiet \${sessioni === 1 ? 'session' : 'sessions'}\` : '', sub ? \`\${sub} \${sub === 1 ? 'sub-agent' : 'sub-agents'}\` : ''].filter(Boolean).join(' and ')} left out. The counts on top include them.\`
  },

  // The scoreboard on top of every view, and the line at the bottom.
  tabellone: {
    ofWorking: (n, di) => \`\${n} of \${di} working now\`,
    working: 'working',
    waiting: 'waiting',
    errors: 'errors',
    areWaiting: (x) => \`\${x} waiting on you\`,
    inError: (x) => \`\${x} in error\`,
    other: 'other',
    openSession: 'Open its session',
    noDetail: 'no detail',
    clearOffice: 'clear the Office filter ✕',
    showInOffice: 'show in Office ›',
    moreInOffice: (n) => \`and \${n} more in the Office\`
  },
  piede: {
    toDecide: (n) => \`\${n} to decide\`,
    today: (n) => \`\${n} today\`,
    nothing: 'nothing to decide',
    goTo: (laCoda) => \`Go to \${laCoda}\`,
    working: (n) => \`\${n} working\`
  },
  schede: { overview: 'Overview', queue: 'Queue', flows: 'Flows', office: 'Office' },

  // The rows of a session card.
  stat: {
    noData: 'No data: nothing is made up',
    missing: '— missing',
    agent: 'agent',
    session: 'session'
  },

  // Hover box lines (the ones that start with CLICK say what a click does).
  hover: {
    itsTerminal: CLICK + 'its session in PromptOps',
    itsCard: CLICK + 'its card',
    workerTerminal: CLICK + 'its session in PromptOps',
    queueView: CLICK + 'the Queue view',
    officeView: CLICK + 'the Office view',
    officeViewWaiting: CLICK + 'the Office view, on who is waiting',
    botChat: (nome, chat) => \`\${CLICK}\${chat ? \`the session \${nome} in PromptOps\` : \`\${nome}'s card\`}\`,
    toYou: (nome) => \`\${nome} → YOU\`,
    tasksWaitingAnswer: (x) => \`\${x} waiting on your answer\`,
    inQueueOverall: (n) => \`\${n} in the queue overall\`,
    youTo: (lead) => \`YOU → \${lead}\`,
    nothingWaitingQueue: 'nothing is waiting on you in the queue',
    nothingWaitingItsQueue: 'nothing is waiting on you in the queue',
    notOrcaBot: 'not one of your sessions',
    officeToYou: 'Office → YOU',
    agentsWaitingTerminals: (x) => \`\${x} waiting on you in the sessions\`,
    youToOffice: 'YOU → Office',
    agentsWorking: (x, n) => \`\${x}, \${n} working\`,
    noOneWaitingTerminals: 'no one is waiting on you in the sessions',
    tasksWaitingIn: (x, dove) => \`\${x} waiting on you in \${dove}\`,
    nothingWaitingIn: (dove) => \`nothing is waiting on you in \${dove}\`,
    noAgentWaitingTerminals: 'no agent is waiting on you',
    queueNode: 'Queue · every session that needs you or is running',
    orchestrator: (nome) => \`\${nome} · orchestrator\`,
    queueLine: (a, n) => \`queue: \${a} waiting on you, \${n} open\`,
    tasksWaiting: (x) => \`\${x} waiting on you\`,
    checkSetting: '',
    officeNode: 'Office · every session and sub-agent, by project',
    today: (x) => \`\${x} today\`,
    active15: 'changed in the last 15 minutes',
    botKind: (nome) => \`\${nome} · session\`,
    workerOf: (nome, capo) => \`\${nome} · sub-agent of \${capo}\`,
    noRoom: 'no room here: they are all in the Office',
    noWorkerAgent: 'no session has a sub-agent running',
    startedAgents: (x, parole) => \`started \${x}: \${parole}\`
  },

  // The flow diagram.
  diagramma: {
    you: 'YOU',
    office: 'Office',
    queue: 'Queue',
    nForYou: (n) => \`\${n} for you\`,
    nInTerminals: (n) => \`\${n} in sessions\`,
    msgBadge: (n) => \`\${n}\${n > 9 ? '' : ' '}chg\`,
    msgToday: (n) => \`\${n} chg today\`,
    allBots: 'all sessions',
    orchestrator: 'orchestrator',
    notBotYet: 'not a session',
    noOneWaiting: 'no one waiting',
    ofWorking: (a, b) => \`\${a} of \${b} working\`,
    noneWorking: 'none working',
    workers: 'Sub-agents',
    ariaLabel: (bot, worker) => \`Workflow: you, the queue, the Office, \${bot}, \${worker}. Nodes can be clicked.\`,
    legend: {
      waiting: 'waiting on you',
      active: 'active now',
      done: 'done',
      quiet: 'quiet channel',
      subAgent: 'sub-agent'
    },
    help: 'Click a session to open it in PromptOps, the Queue or the Office for their view. Hover for the numbers: «N chg» at a session\\'s top right counts its status changes seen today; the filled number at its top left counts the sub-agents it started that are active now (working, waiting or failed). The small nodes hanging under a session are those sub-agents: they pulse while working and fade when done. Dashes flow toward whoever receives the work; amber wires wait on you.'
  },

  // The sub-agents a session started (the badge and the small hanging nodes).
  figlio: {
    type: { worker: 'sub-agent', agente: 'sub-agent', sub: 'sub-agent' },
    kindOf: (nome, tipo, padre) => \`\${nome} · \${tipo} of \${padre}\`,
    gone: 'gone',
    moreStartedBy: (x, padre) => \`\${x} started by \${padre}\`,
    listedBelow: 'they are listed in its card below',
    startedBy: (x, padre) => \`\${x} started by \${padre}\`
  },

  // The queue.
  coda: {
    theQueue: 'the queue',
    botQueue: () => 'the queue',
    priority: ['today or overdue', 'within 3 days', 'this week', 'whenever'],
    noProject: 'No project',
    priorityLine: (p, testo) => \`P\${p}: \${testo}\`,
    noPriority: 'no priority in the title: counts as whenever',
    noQuestion: 'No written question: the details are in the session.',
    recommended: 'recommended',
    answerIn: (nome) => \`open \${nome}\`,
    nothing: { oggi: 'Nothing due today', decidere: 'Nothing to decide', corso: 'Nothing in progress right now', '': 'Nothing in the queue' },
    clearFilter: 'Clear the filter',
    showOnly: 'Show only these',
    threeNumbers: 'The queue in three numbers',
    today: 'today',
    toDecide: 'to decide',
    empty: 'The queue is empty',
    noSession: 'No session is running or waiting on you.',
    noSnapshot: 'PromptOps has not sent the sessions yet: the queue fills in as soon as it does.',
    project: 'project',
    labelProject: 'Project',
    // The buttons of a question's options: a click copies the option and opens the session.
    copiesAndOpens: (chi) => \`Nothing is sent from here: asks PromptOps to copy this option and open \${chi}.\`,
    pickMany: 'You can pick more than one, in the session. Each click here replaces what was copied: paste one before clicking the next.',
    answerThere: (scelta, chi) => \`Asked PromptOps to copy \${scelta} and open \${chi}: paste or pick it there.\`,
    readOnly: 'Nothing is sent from here: a choice asks PromptOps to copy the option and open the session, where you answer.',
    otherWait: (n) => \` The other \${n} wait in their lanes.\`,
    nothingToDecideToday: 'Nothing to decide today',
    whenChoice: 'When a choice needs you, it shows up here.',
    all: 'all',
    filtersLabel: 'Queue filters',
    allOf: (cosa) => \`all \${cosa}s\`,
    nOf: (a, b) => \`\${a} of \${b}\`,
    inLane: (nome) => \` in \${nome}\`,
    showWhole: 'show the whole queue',
    decideNow: 'Decide now',
    wholeBy: (cosa) => \`The whole queue, by \${cosa}\`,
    by: (cosa) => \`By \${cosa}\`,
    forDur: (d) => \`for \${d}\`,
    waiting: (d) => \`waiting \${d}\`,
    inShort: (laCoda) => \`\${laCoda}, in short\`,
    briefNothing: 'Nothing to decide today.',
    openQueue: 'open the queue ›'
  },

  // Due dates, in words.
  scad: {
    due: (x) => \`Due: \${x}\`,
    overdueSince: (hm) => \`overdue since \${hm}\`,
    overdueToday: 'overdue today',
    overdueYesterday: 'overdue since yesterday',
    overdueBy: (n) => \`overdue by \${n} days\`,
    todayAt: (hm) => \`today \${hm}\`,
    today: 'today',
    tomorrowAt: (hm) => \`tomorrow \${hm}\`,
    tomorrow: 'tomorrow',
    inDays: (n) => \`in \${n} days\`
  },

  // The session cards (Overview).
  bot: {
    tag: 'session',
    openChat: 'open session ›',
    forYou: 'for you',
    rows: { now: 'now', asks: 'asks', spawned: 'spawned' },
    goQueue: 'go to the queue ›',
    andMore: (n) => \`and \${n} more\`,
    notShown: (n) => \`\${n} more not shown\`,
    started: 'started',
    title: 'What the sessions are doing',
    nActive: (n) => \`\${n} open\`,
    noBots: 'No sessions open in PromptOps.'
  },

  // Overview.
  panoramica: {
    between: 'between you, the sessions and their sub-agents'
  },

  // Flows: the status changes the plugin saw between snapshots.
  flussi: {
    type: { started: 'started', waiting: 'waiting on you', done: 'done', error: 'error' },
    recent: 'Recent changes',
    all: 'all',
    showLast8: 'Show only the last 8',
    showAll: (n) => \`Show all \${n}\`,
    noMessages: 'No status changes yet: they show up here as sessions start, wait on you, finish or fail.',
    note: 'PromptOps agents do not mail each other, so this list holds status changes instead: the plugin compares each snapshot with the previous one and records who started working, who is waiting on you, who finished and who failed. Only the last 50 are kept, in memory: they reset when PromptOps restarts.'
  },

  // Office.
  ufficio: {
    workingFor: (d) => \`working · \${d}\`,
    waitingFor: (d) => \`waiting for \${d}\`,
    idleFor: (parola, d) => \`\${parola} for \${d}\`,
    agent: 'agent',
    of: (padre) => \`sub-agent of \${padre}\`,
    noAgents: 'No agents to show.',
    clickDesk: 'Clicking a desk opens that session in PromptOps.',
    onlyAria: (nome) => \`\${nome} only: clear the filter\`,
    only: 'only ✕',
    howToShow: 'How to show the office',
    map: 'map',
    list: 'list',
    legend: { working: 'at a desk, typing: working', waiting: '? waiting on you', error: '! error', couch: 'on the couch: idle', messages: 'sub-agent at work' },
    clickAvatar: 'Click an avatar to see what it is doing and open its session.',
    mapHelp: 'One room per folder (or workspace, when a session has no folder). Who is working sits at a desk and types; who is waiting on you has a question mark, who failed an exclamation mark; the others rest on the couch at the bottom of the room. New agents walk in and leave when they are gone. A light travels between a session and its sub-agents at work.',
    avatarAria: (nome, tipo, stato, stanza) => \`\${nome}, \${tipo}, \${stato}, in \${stanza}\`,
    mapAria: (stanze, agenti) => \`Office map: \${stanze}, \${agenti}. Avatars can be clicked.\`,
    openChat: 'open session',
    closeCard: 'Close the card',
    close: 'Close',
    nothingToReport: 'Nothing to report right now.',
    notes: 'States come from the PromptOps snapshot. An agent’s face is derived from its name. Times count from when this panel first saw the state.'
  },

  // Messages of the glue (regia.js).
  pannello: {
    questionChanged: 'This question has just changed: nothing was copied. Look at the card again.'
  }
}
__exports.T = T
}
__regiaModules["marchi/elenco.js"] = function (__exports) {
// The marks of the coding CLIs an agent runs, shown instead of a neutral shape where the vendor's rules
// allow it (same list and same reasons as Regia for Orca; see NOTICE.md).
//   \`dati\`: the picture inlined as a data: URL, because the panel has no network and no files of its own.
//             It is grok-cli.svg, next to this file, encoded as it is (never recoloured or stretched).
//   \`testo\`: the mark is made of characters, written as the CLI writes them.
// A provider that is not here keeps its neutral shape with its name written next to it:
//   - Claude Code: Anthropic's trademark guidelines allow its marks only as specifically permitted, in
//     materials approved beforehand. Only the name is written.
//   - Gemini CLI: Google licenses its brand features only after it approves a permission request. Its
//     icon is not here.
//   - Every other provider of PromptOps (Copilot, Cursor, OpenCode, Antigravity, Kimi, Z.AI, Hermes, Muse…):
//     no permission to show a mark, so a neutral shape and the name.
const MARCHI = {
  // Codex CLI has no mascot or icon of its own: its mark is the «>_» of its start screen, two plain characters.
  openai: { nome: 'Codex', cosa: 'the Codex CLI prompt', testo: '>_' },
  // Grok CLI has no mascot: the mark its start screen draws in braille characters, dot by dot.
  grok: {
    nome: 'Grok CLI',
    cosa: 'the Grok CLI mark',
    dati: 'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAyOCAyOCIgd2lkdGg9IjI4IiBoZWlnaHQ9IjI4IiBwcmVzZXJ2ZUFzcGVjdFJhdGlvPSJ4TWlkWU1pZCBtZWV0IiBzaGFwZS1yZW5kZXJpbmc9ImNyaXNwRWRnZXMiPjxwYXRoIGZpbGw9IiNmZmYiIGQ9Ik0yNiAyaDF2MWgtMXpNMTIgM2g1djFoLTV6TTI1IDNoMXYxaC0xek05IDRoMTF2MWgtMTF6TTI0IDRoMXYxaC0xek04IDVoMTJ2MWgtMTJ6TTIzIDVoMXYxaC0xek03IDZoNXYxaC01ek0yMiA2aDJ2MWgtMnpNNiA3aDR2MWgtNHpNMjEgN2gydjFoLTJ6TTUgOGg0djFoLTR6TTIwIDhoNHYxaC00ek01IDloM3YxaC0zek0xOSA5aDV2MWgtNXpNNCAxMGgzdjFoLTN6TTE4IDEwaDJ2MWgtMnpNMjEgMTBoM3YxaC0zek00IDExaDN2MWgtM3pNMTcgMTFoMnYxaC0yek0yMiAxMWgzdjFoLTN6TTQgMTJoM3YxaC0zek0xNiAxMmgxdjFoLTF6TTIyIDEyaDN2MWgtM3pNNCAxM2gzdjFoLTN6TTE1IDEzaDF2MWgtMXpNMjIgMTNoM3YxaC0zek00IDE0aDN2MWgtM3pNMTQgMTRoMXYxaC0xek0yMiAxNGgzdjFoLTN6TTQgMTVoM3YxaC0zek0yMiAxNWgzdjFoLTN6TTQgMTZoM3YxaC0zek0yMiAxNmgydjFoLTJ6TTUgMTdoM3YxaC0zek0yMSAxN2gzdjFoLTN6TTUgMThoM3YxaC0zek0yMCAxOGg0djFoLTR6TTUgMTloM3YxaC0zek0xOSAxOWg0djFoLTR6TTUgMjBoMnYxaC0yek0xOCAyMGg0djFoLTR6TTQgMjFoMnYxaC0yek0xMCAyMWgxMXYxaC0xMXpNNCAyMmgxdjFoLTF6TTkgMjJoMTF2MWgtMTF6TTMgMjNoMXYxaC0xek0xMSAyM2g3djFoLTd6TTIgMjRoMXYxaC0xek0xIDI1aDF2MWgtMXoiLz48L3N2Zz4K'
  }
}

// The names of the vendors' own CLIs, written in plain text next to a neutral shape when an agent is known to run one.
const NOMI_CLI = { claude: 'Claude Code', openai: 'Codex', grok: 'Grok CLI', gemini: 'Gemini CLI' }
__exports.MARCHI = MARCHI
__exports.NOMI_CLI = NOMI_CLI
}
__regiaModules["viste.js"] = function (__exports) {
// Le viste del pannello come funzioni pure: dal quadro che il plugin calcola (src/plugin.js) a stringhe HTML.
// Niente DOM e niente messaggi qui dentro: così si provano con node (test/plugin.test.mjs).
// Viene da Regia per Orca, dello stesso autore: stesse viste e stesso disegno, sui dati di PromptOps.
const { T } = __regia("testi.js")
const { MARCHI, NOMI_CLI } = __regia("marchi/elenco.js")

const e = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))

// ---------- tempo ----------
const durata = (s) => {
  s = Math.max(0, Math.round(s))
  if (s < 90) return s + T.tempo.unit.s
  if (s < 5400) return Math.round(s / 60) + T.tempo.unit.min
  if (s < 129600) return Math.round(s / 3600) + T.tempo.unit.h
  return Math.round(s / 86400) + T.tempo.unit.d
}
const fa = (ms, ora) => (ms ? T.tempo.ago(durata((ora - ms) / 1000)) : '')
/** L'ora di un istante, «10:53», nel fuso della macchina. */
const oraDi = (ms) => {
  const d = new Date(ms)
  return \`\${String(d.getHours()).padStart(2, '0')}:\${String(d.getMinutes()).padStart(2, '0')}\`
}
const due = (n) => String(n).padStart(2, '0')
const MESI = T.tempo.months
const giornoOra = (ms, ora) => {
  if (!ms) return ''
  const d = new Date(ms), oggi = new Date(ora)
  const hm = \`\${due(d.getHours())}:\${due(d.getMinutes())}\`
  return d.toDateString() === oggi.toDateString() ? hm : \`\${d.getDate()} \${MESI[d.getMonth()]} \${hm}\`
}

// ---------- stati: sempre un segno e una parola, mai solo il colore ----------
const CHIAVE = { 'al lavoro': 'lavoro', 'aspetta te': 'aspetta', finito: 'finito', errore: 'errore', fermo: 'fermo', previsto: 'previsto' }
// Glifi da terminale: il lavoro gira (/ - \\\\ |), il resto è un carattere fermo.
const SEGNI = { lavoro: '/', aspetta: '⚠︎', finito: '✓', errore: '✗', fermo: '·', previsto: '◌' }
const chiave = (s) => CHIAVE[s] || 'fermo'
const segno = (k) => \`<span class="segno c-\${k}\${k === 'lavoro' ? ' gira' : ''}" aria-hidden="true">\${SEGNI[k]}</span>\`
/** La barra del design system: piena fin dove serve, tratteggiata nel resto. Senza stili in linea. */
const barra = (pct, classe = '') => \`<svg class="barra-v \${classe}" viewBox="0 0 100 9" preserveAspectRatio="none" aria-hidden="true"><rect width="\${Math.max(0, Math.min(100, pct))}" height="9"/></svg>\`
const nn = (i) => String(i + 1).padStart(2, '0')
/** Gli stati viaggiano in italiano nel quadro (sono chiavi); a schermo vanno in inglese. */
const PAROLE = { 'al lavoro': T.stato.working, 'aspetta te': T.stato.waitingOnYou, finito: T.stato.done, errore: T.stato.error, fermo: T.stato.idle, previsto: T.stato.planned }
/** \`testo\`: la parola giusta quando lo stato è più preciso della chiave (una sessione in standby è «fermo», ma si dice standby). */
const dici = (s, testo = '') => testo || PAROLE[s] || s
/** Lo stato di una voce della coda: la chiave del colore e la parola. Una voce è una sessione di PromptOps. */
const STATO_ITEM = { needs_you: ['aspetta te', T.stato.waitingOnYou], in_progress: ['al lavoro', T.stato.working], error: ['errore', T.stato.error], idle: ['fermo', T.stato.idle], standby: ['fermo', T.stato.standby] }
const plurale = (n, uno, molti) => \`\${n} \${n === 1 ? uno : molti}\`

/** Una spiegazione lunga: resta a un clic, chiusa, invece di occupare la pagina con un paragrafo grigio. */
const comeSiLegge = (testo) => \`<details class="nota"><summary>\${T.howToRead}</summary><p>\${testo}</p></details>\`

// ---------- interattività: in sola lettura, tranne le scelte della coda (data-scelta) ----------
// Un elemento dice cosa fa al clic con un attributo, e regia.js lo esegue:
// data-apri (l'id di una sessione: PromptOps la apre, se è tua), data-vai («coda»: la vista Coda; «bot:Nome»: scorre
// fin lì e la evidenzia), data-vista (cambia vista), data-voce (apre e chiude la domanda di una voce della coda),
// data-corsia (richiude una corsia), data-filtro-coda e data-filtro-progetto (i filtri della coda), data-scelta
// (un'opzione di una domanda della coda: PromptOps la copia e apre la sessione; all'agente non arriva niente).
// data-info è il riquadro che compare al passaggio del mouse e col fuoco da tastiera: la prima riga è il titolo.
// Un bersaglio è sempre \`{ sessione }\`: l'id di una sessione di PromptOps. Nient'altro esce dal pannello.
const idSessione = (b) => (b && typeof b.sessione === 'string' && b.sessione ? b.sessione : '')
/** Attributi di un elemento che, cliccato, apre una sessione in PromptOps. */
const apri = (bersaglio) => (idSessione(bersaglio) ? \` data-apri="\${e(idSessione(bersaglio))}" title="\${T.openInApp}"\` : '')
const azApri = (b, ripiego = '') => (idSessione(b) ? \` data-apri="\${e(idSessione(b))}"\${ripiego ? \` data-ripiego="\${e(ripiego)}"\` : ''}\` : ripiego ? \` data-vai="\${e(ripiego)}"\` : '')
const azVai = (dove) => \` data-vai="\${e(dove)}"\`
const azVista = (vista, stato) => \` data-vista="\${vista}"\${stato === undefined ? '' : \` data-stato="\${e(stato)}"\`}\`
const info = (...righe) => \` data-info="\${e(righe.flat().filter(Boolean).join('\\n'))}"\`
/** Un elemento del diagramma che si preme: col mouse, oppure con Tab e Invio. */
const premibile = (chiaveFuoco, etichetta) => \` role="button" tabindex="0" data-k="\${e(chiaveFuoco)}" aria-label="\${e(etichetta)}"\`
/** La «chat» di un bot è la sua sessione: un clic la apre in PromptOps. */
const chatDi = (b) => (b && b.id ? { sessione: b.id } : null)
/** Dove porta un clic su un agente: la sessione a cui appartiene. */
const versoAgente = (a, b) => (a && a.sessione ? { sessione: a.sessione } : chatDi(b))

// ---------- intestazione: un avviso solo quando manca il quadro di PromptOps ----------
/**
 * Finché PromptOps manda le sessioni, qui non c'è niente. Compare una riga se non le manda (il permesso manca), o se il
 * plugin ha lasciato fuori sessioni o sub-agenti per stare nel limite di grandezza del quadro.
 */
function fonti(q) {
  if (!q.fonti.cli.ok) return \`<span class="fonte guasto">\${segno('errore')}<span>\${e(T.fonti.noSnapshot)}</span></span>\`
  const o = q.omessi || {}
  return o.sessioni || o.subAgenti ? \`<span class="fonte avviso">\${segno('aspetta')}<span>\${e(T.fonti.omitted(o.sessioni || 0, o.subAgenti || 0))}</span></span>\` : ''
}

/** Di chi è la coda, a parole e già protetta per l'HTML. In PromptOps è sempre di tutte le sessioni. */
const laCoda = () => T.coda.theQueue

// ---------- il tabellone: quanti agenti lavorano adesso, e di chi sono ----------
/** I fornitori, nell'ordine in cui si leggono. \`altri\` raccoglie chi non si riconosce. */
const FORNITORI = [['claude', 'Claude'], ['openai', 'OpenAI'], ['grok', 'Grok'], ['gemini', 'Gemini'], ['altri', T.tabellone.other]]
/**
 * Di chi è un agente: prima dal modello (\`opus-5-5\`, \`gpt-5\`, \`grok-4\`, \`gemini-2.5\`), poi dal tipo di
 * agente («Claude Code», «Codex», «Grok», «Gemini»). Un bot o un worker è un agente come gli altri.
 */
function fornitoreDi(a) {
  const riconosci = (t) => {
    t = String(t ?? '').toLowerCase()
    if (/claude|opus|sonnet|haiku|fable|mythos|anthropic/.test(t)) return 'claude'
    if (/gpt|codex|openai|chatgpt|\\bo[1-9]\\b|\\bo[1-9]-/.test(t)) return 'openai'
    if (/grok|xai/.test(t)) return 'grok'
    if (/gemini|google/.test(t)) return 'gemini'
    return ''
  }
  return riconosci(a.modello) || riconosci(a.agente) || 'altri'
}
// ---------- i simboli dei fornitori ----------
const NOME_FORNITORE = Object.fromEntries(FORNITORI)
// I segni neutri: forme semplici, non marchi. Restano per chi non ha un segno suo in \`marchi/elenco.js\`.
const NEUTRI = { claude: '<circle cx="6" cy="6" r="4.4"/>', openai: '<rect x="1.8" y="1.8" width="8.4" height="8.4"/>', grok: '<path d="M6 1 11 6 6 11 1 6z"/>', gemini: '<path d="M6 1.4 11 10.4H1z"/>', altri: '<circle class="vuoto" cx="6" cy="6" r="3.9"/>' }
/** I segni delle CLI si vedono, se il quadro non dice di no (\`loghiFornitori\`). */
const conLoghi = (q) => !q || q.loghiFornitori !== false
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
 * marchio lo permettono (\`MARCHI\`: il «>_» di Codex, il segno di Grok CLI), altrimenti un segno neutro col
 * nome del fornitore accanto, che è corto. Il nome della CLI (\`nomeCli\`) sta nel tooltip e nell'\`aria-label\`, in testa
 * alla scheda di un agente, e torna a schermo se l'immagine non si carica. \`vivo\`: quel fornitore ha agenti al lavoro, e
 * il segno respira (solo scala e opacità, nel CSS). \`dice\`: l'etichetta, di solito il nome della CLI. \`solo\`: la forma
 * neutra senza il nome, che è già scritto lì vicino. \`loghi\`: falso, solo segni neutri (le prove li confrontano).
 */
function marchio(id, { vivo = false, dice = '', loghi = true, solo = false } = {}) {
  const m = loghi ? MARCHI[id] : null
  const nome = NOME_FORNITORE[id] || NOME_FORNITORE.altri, etichetta = e(dice || (m ? m.nome : nome))
  if (m && m.dati) return \`<span class="marchio m-\${id}\${vivo ? ' vivo' : ''}" data-foto role="img" aria-label="\${etichetta}" title="\${etichetta}"><img src="\${m.dati}" alt="" decoding="async"><span class="nome-m">\${etichetta}</span></span>\`
  if (m) return \`<span class="marchio m-\${id} scritto\${vivo ? ' vivo' : ''}" role="img" aria-label="\${etichetta}" title="\${etichetta}"><span class="segno-m" aria-hidden="true">\${e(m.testo)}</span></span>\`
  return \`<span class="marchio neutro\${solo ? ' solo' : ''}\${vivo ? ' vivo' : ''}" role="img" aria-label="\${etichetta}" title="\${etichetta}"><svg viewBox="0 0 12 12" aria-hidden="true">\${NEUTRI[id] || NEUTRI.altri}</svg><span class="nome-m">\${e(nome)}</span></span>\`
}

/**
 * L'unico posto in cui si contano gli agenti: gli stessi dell'Office, ognuno una volta, divisi per stato e
 * (chi lavora) per fornitore. Il numero grande, i numeri dei fornitori, le parole dette accanto, l'elenco
 * che si apre, la riga in fondo e la scheda «Office» vengono tutti da qui, quindi non possono dire cose diverse.
 */
function gruppiTabellone(q) {
  const tutti = q.progetti.flatMap((p) => p.agenti.map((a) => ({ ...a, progetto: p.nome, chiave: chiaveAgente(a, p.nome) })))
  const di = (s) => tutti.filter((a) => a.stato === s)
  const lavoro = di('al lavoro')
  return { tutti, lavoro, aspettano: di('aspetta te'), errori: di('errore'), fornitori: FORNITORI.map(([id, nome]) => {
    const suoi = tutti.filter((a) => fornitoreDi(a) === id)
    return { id, nome, cli: id === 'altri' ? nome : nomeCli(id, suoi, conLoghi(q)), lavoro: suoi.filter((a) => a.stato === 'al lavoro'), agenti: suoi.length }
  }) }
}
/** Gli stessi gruppi, in numeri. */
function contiTabellone(q) {
  const g = gruppiTabellone(q)
  return { agenti: g.tutti.length, lavoro: g.lavoro.length, aspettano: g.aspettano.length, errori: g.errori.length, fornitori: g.fornitori.map((f) => ({ id: f.id, nome: f.nome, lavoro: f.lavoro.length, agenti: f.agenti })) }
}
const QUANTI_IN_ELENCO = 8
/**
 * Il tabellone in testa a ogni vista, dal totale al dettaglio: quanti agenti lavorano adesso (grande); poi,
 * per ogni fornitore che ne ha almeno uno al lavoro, il suo simbolo col numero (chi è a zero non c'è); a
 * destra chi aspetta una risposta e chi è in errore. Un numero, al passaggio del mouse o premuto (su touch, al
 * tocco), apre sotto l'elenco di quegli agenti: un piccolo avatar, il nome e cosa stanno facendo; da lì un
 * clic porta dall'agente, e «show in Office» apre l'Office filtrato. \`vista.aperto\` dice quale elenco è
 * aperto; \`vista.vista\`, \`stato\` e \`fornitore\` servono a segnare il filtro in uso nell'Office.
 */
function tabellone(q, vista = {}) {
  const g = gruppiTabellone(q), loghi = conLoghi(q)
  const inOffice = vista.vista === 'ufficio'
  const voci = [
    { chiave: 'lavoro', lista: g.lavoro, classe: 'c-lavoro primo', stato: 'al lavoro', fornitore: '', dice: T.tabellone.ofWorking(g.lavoro.length, plurale(g.tutti.length, ...T.n.agent)), dentro: \`<span>\${T.tabellone.working}</span>\` },
    ...g.fornitori.filter((f) => f.lavoro.length).map((f) => ({ chiave: f.id, lista: f.lavoro, classe: 'c-lavoro forn', stato: 'al lavoro', fornitore: f.id, dice: T.tabellone.ofWorking(f.lavoro.length, plurale(f.agenti, ...T.n.providerAgent(f.cli))), prima: marchio(f.id, { vivo: true, loghi, dice: f.cli }) })),
    { chiave: 'aspettano', lista: g.aspettano, classe: 'c-aspetta', stato: 'aspetta te', fornitore: '', dice: T.tabellone.areWaiting(plurale(g.aspettano.length, ...T.n.agentIs)), dentro: \`<span>\${T.tabellone.waiting}</span>\` },
    { chiave: 'errori', lista: g.errori, classe: 'c-errore', stato: 'errore', fornitore: '', dice: T.tabellone.inError(plurale(g.errori.length, ...T.n.agent)), dentro: \`<span>\${T.tabellone.errors}</span>\` }
  ]
  const aperta = voci.find((v) => v.chiave === vista.aperto && v.lista.length) || null
  const filtrato = (v) => inOffice && (vista.stato || '') === v.stato && (vista.fornitore || '') === v.fornitore
  const tasto = (v) => {
    const n = v.lista.length
    return \`<button type="button" class="tab-n \${v.classe}\${n ? '' : ' zero'}\${filtrato(v) ? ' filtra' : ''}" data-tab="\${v.chiave}" data-k="tab:\${v.chiave}" aria-label="\${e(v.dice)}" aria-expanded="\${aperta === v}"\${n ? ' aria-controls="tab-chi"' : ' disabled'}>\${v.prima || ''}<b class="num" data-conta="\${v.chiave}">\${n}</b>\${v.dentro || ''}</button>\`
  }
  const [totale, ...altre] = voci
  const fornitori = altre.filter((v) => v.fornitore), stati = altre.filter((v) => !v.fornitore)
  return \`<div class="tab-riga">\${tasto(totale)}<span class="tab-forn">\${fornitori.map(tasto).join('')}</span><span class="tab-altri">\${stati.map(tasto).join('')}</span></div>\${aperta ? elencoTabellone(q, aperta, filtrato(aperta)) : ''}\`
}
/** L'elenco che si apre sotto un numero del tabellone: proprio gli agenti contati lì, uno per riga. */
function elencoTabellone(q, v, filtrato) {
  const fotoBot = new Map(q.bot.map((b) => [b.nome.toLowerCase(), { ico: chiaveIcona(b), diBot: b }]))
  const riga = (a) => {
    const f = a.bot ? fotoBot.get(a.nome.toLowerCase()) : null
    const bersaglio = versoAgente(a, f && f.diBot)
    const fa = (a.stato === 'aspetta te' && a.domanda ? a.domanda : a.dettaglio) || ''
    const secondi = a.daSecondi ?? (a.da ? (q.quando - a.da) / 1000 : null)
    return \`<li><button type="button" class="chi-r c-\${chiave(a.stato)}" data-k="chi:\${e(a.chiave)}"\${azApri(bersaglio)} title="\${T.tabellone.openSession}">\${ritratto({ nome: a.nome, bot: a.bot, ico: f ? f.ico : a.nome })}<span class="chi-nome taglia">\${e(a.nome)}</span><span class="chi-dove taglia">\${e(a.progetto)}\${secondi === null ? '' : \` · \${durata(secondi)}\`}</span><span class="chi-fa taglia">\${fa ? e(fa) : \`<span class="muto">\${T.tabellone.noDetail}</span>\`}</span></button></li>\`
  }
  const resto = v.lista.length - QUANTI_IN_ELENCO
  const office = \`<button type="button" class="collega" data-vista="ufficio" data-stato="\${filtrato ? '' : e(v.stato)}" data-fornitore="\${filtrato ? '' : v.fornitore}" data-k="chi:office">\${filtrato ? T.tabellone.clearOffice : T.tabellone.showInOffice}</button>\`
  return \`<div class="tab-chi \${v.classe.split(' ')[0]}" id="tab-chi" role="group" aria-label="\${e(v.dice)}"><p class="tab-chi-t"><span>\${e(v.dice)}</span>\${office}</p><ul>\${v.lista.slice(0, QUANTI_IN_ELENCO).map(riga).join('')}</ul>\${resto > 0 ? \`<p class="muto">\${T.tabellone.moreInOffice(resto)}</p>\` : ''}</div>\`
}

/** La riga in fondo, come la barra di stato della prova 2: il riassunto in una frase. Il primo pezzo porta alla coda. */
function piede(q) {
  const c = contiTabellone(q), n = q.coda.decidi.length, oggi = q.coda.oggi
  const coda = n || oggi ? [n ? T.piede.toDecide(n) : '', oggi ? T.piede.today(oggi) : ''].filter(Boolean).join(' · ') : T.piede.nothing
  return \`<button type="button" class="vai-coda"\${azVai('coda')} title="\${T.piede.goTo(laCoda())}">\${coda}</button> · \${plurale(c.agenti, ...T.n.agent)} · \${T.piede.working(c.lavoro)}\`
}

/** Il numero sulla scheda «Coda» conta le cose di «Decidi adesso», come la barra di stato: in ambra se ce ne sono. */
function schede(q) {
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
function disegnoDalNome(nome) {
  let h = 2166136261
  for (const c of String(nome).toLowerCase()) h = Math.imul(h ^ c.codePointAt(0), 16777619) >>> 0
  // Cinque righe per tre colonne, specchiate: quindici bit del nome. La colonna di mezzo non resta mai vuota.
  const celle = []
  for (let r = 0; r < 5; r++) {
    for (let c = 0; c < 3; c++) {
      const acceso = (h >>> (r * 3 + c)) & 1 || (c === 2 && (r === 1 || r === 3) && !((h >>> 20) & 1))
      if (!acceso) continue
      celle.push(\`M\${2 + c * 4} \${2 + r * 4}h4v4h-4z\`)
      if (c < 2) celle.push(\`M\${2 + (4 - c) * 4} \${2 + r * 4}h4v4h-4z\`)
    }
  }
  return \`<path class="p" d="\${celle.join('')}"/>\`
}

// Solo i nodi fissi (col nome che comincia per «·») hanno un disegno loro: un bot non può prenderne il posto.
const disegnoDi = (nome) => (String(nome).startsWith('·') && DISEGNI[nome]) || disegnoDalNome(nome)
/**
 * Con che chiave si sceglie l'icona di un bot: la cartella della sua casa, che non cambia quando il bot
 * cambia nome o prende un'emoji. Senza casa nota, il nome.
 */
const chiaveIcona = (b) => b.casa || b.nome
/** L'icona di un bot (dalla sua chiave: la casa, o il nome) o di un nodo fisso (col nome che comincia per «·») come SVG. */
const icona = (nome, attributi = '') => \`<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"\${attributi}>\${disegnoDi(nome)}</svg>\`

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
function voltoDalNome(nome) {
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
      ;(dentro ? corpo : fuori).push(\`M\${c * 4} \${r * 4}h4v4h-4z\${c < 3 ? \`M\${(6 - c) * 4} \${r * 4}h4v4h-4z\` : ''}\`)
    }
  }
  return \`<path class="p" d="\${corpo.join('')}"/>\${fuori.length ? \`<path class="p o" d="\${fuori.join('')}"/>\` : ''}\`
}

/**
 * La foto profilo in cornice, col cartellino sotto. La cornice prende il colore di stato di chi la porta.
 * PromptOps non dà immagini ai plugin: una sessione porta l'icona a quadretti ricavata dal suo nome (\`ico\`),
 * un sub-agente il volto ricavato dal nome. Stesso nome, stessa faccia, sempre.
 */
/** Il cartellino di un agente: il simbolo del suo fornitore (che respira se lavora), o la parola se non si riconosce. */
const cartDi = (a, q) => {
  const id = fornitoreDi(a)
  if (id === 'altri') return { cart: (a.agente || (a.bot ? T.bot.tag : '')).split(' ')[0].toLowerCase() }
  return { marca: marchio(id, { vivo: a.stato === 'al lavoro', loghi: conLoghi(q), dice: nomeCli(id, [a], conLoghi(q)), solo: Boolean(cliScritta(a, q)) }) }
}
function ritratto({ nome, ico = nome, bot = false, cart = '', marca = '' }) {
  // \`marca\`: il simbolo del fornitore (HTML di \`marchio\`) al posto della parola nel cartellino.
  const cartellino = (marca ? \`<span class="cart marca">\${marca}</span>\` : cart ? \`<span class="cart">\${e(cart)}</span>\` : '')
  const dentro = bot ? icona(ico) : \`<svg class="volto" viewBox="-3 -3 34 34" aria-hidden="true">\${voltoDalNome(nome)}</svg>\`
  return \`<span class="pfp" aria-hidden="true"><span class="vetro">\${dentro}</span>\${cartellino}</span>\`
}

/** La stessa icona dentro il diagramma: piccola, col bordo del colore di stato. */
const ritrattoSvg = (nome, x, y, s) => icona(nome, \` x="\${x}" y="\${y}" width="\${s}" height="\${s}"\`)

// ---------- le righe da terminale, col valore a destra ----------
const MANCA = \`<span class="manca" title="\${T.stat.noData}">\${T.stat.missing}</span>\`
const rigaStat = (classe, nome, valore) => \`<span class="r \${classe}\${valore ? '' : ' vuota'}"><span class="k">\${nome}</span><span class="v">\${valore || MANCA}</span></span>\`
/** Token in breve: 120k, 1M, 1,2M. */
const gettoni = (n) => (n >= 1e6 ? String(+(n / 1e6).toFixed(1)).replace('.', ',') + 'M' : n >= 1000 ? Math.round(n / 1000) + 'k' : String(Math.round(n)))

// ---------- lo stato di un bot (una sessione), uguale nel diagramma e nelle schede ----------
function statoBot(b) {
  if (b.attese) return ['aspetta', \`\${b.attese} \${T.stato.waitingOnYou}\`]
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
function flusso(q, ora) {
  const oggi = new Date(ora).toDateString()
  const diOggi = q.messaggi.filter((m) => m.quando && new Date(m.quando).toDateString() === oggi)
  const recente = (lista) => lista.some((m) => ora - m.quando < RECENTE_MS)
  const snodo = { nome: T.diagramma.queue, ico: '·coda', figli: [], chat: null, previsto: false, snodo: true, stato: [q.coda.aspettano ? 'aspetta' : 'fermo', q.coda.aspettano ? \`\${q.coda.aspettano} \${T.stato.waitingOnYou}\` : \`\${q.coda.voci.length} \${T.stato.open}\`], msg: 0, vivo: false, msgWorker: 0, worker: [], fermi: 0, aspettano: q.coda.aspettano, inCoda: q.coda.voci.length }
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
  for (const [, c, a] of d.matchAll(/([MLHV])\\s*([\\d.\\s-]+)/g)) {
    const n = a.trim().split(/\\s+/).map(Number)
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
 * trattini e la luce sono due strati che scorrono con \`transform\` e basta, così li muove il compositore e la
 * pagina non si ridisegna a ogni fotogramma (una maschera SVG animata costava più di un core intero).
 * La misura di ogni striscia sta in \`data-g\` (x, y, lunghezza, angolo in gradi, e da dove riprendono trattini
 * e luce dopo i tratti prima): regia.js la passa al CSS come variabili, perché la pagina non ammette \`style=\`.
 */
function filoAcceso(t, classe) {
  const r = (v) => Math.round(v * 10) / 10
  let fatto = 0
  const pezzi = t.punti.slice(1).map(([x, y], i) => {
    const [x0, y0] = t.punti[i], l = Math.hypot(x - x0, y - y0), da = fatto
    fatto += l
    if (!l) return ''
    const g = \`x:\${r(x0)} y:\${r(y0)} l:\${r(l)} a:\${r((Math.atan2(y - y0, x - x0) * 180) / Math.PI)} o:\${r(da % TRATTINO)} p:\${r((da + LUCE) % GIRO)}\`
    return \`<i class="pezzo" data-g="\${g}"><i class="trattini"></i><i class="luce"></i></i>\`
  })
  return \`<span class="flusso mosso \${classe}">\${pezzi.join('')}<i class="capo" data-g="x:\${t.capo[0]} y:\${t.capo[1]}"></i></span>\`
}
// Quanto corre e quanto brilla un filo acceso: cresce coi messaggi (o le attese) di oggi su quel filo.
const passoDi = (n) => (n >= 10 ? 3 : n >= 3 ? 2 : 1)
const ACCESI = ['vivo', 'aspetta', 'finito', 'errore']
// Una scritta accanto a un filo: con \`extra\` (azione e riquadro) si preme e risponde al mouse come il filo.
const scritta = (x, y, t, classe = '', ancora = 'middle', extra = '') => \`<text class="arco-testo \${classe}\${/data-(apri|vai|vista)=/.test(extra) ? ' clic' : ''}\${extra ? ' sensibile' : ''}" x="\${Math.round(x)}" y="\${Math.round(y)}" text-anchor="\${ancora}"\${extra}\${extra ? ' aria-hidden="true"' : ''}>\${e(t)}</text>\`
const STATO_WORKER = { 'al lavoro': 'lavoro', 'aspetta te': 'aspetta', finito: 'finito', errore: 'errore' }

/**
 * Un nodo: riquadro, icona e fino a tre righe. \`k\` è lo stato (dà il colore), \`forma\` è «riga»
 * (icona a sinistra) o «carta» (icona sopra). L'ultima riga, se \`k\` è acceso, prende il colore dello stato.
 * Con \`foto\` (la mascotte di un bot) o \`sua\` (la foto che il bot tiene nella sua casa) al posto dell'icona
 * c'è la foto profilo, un po' più grande. \`azione\` è cosa fa al clic, \`dice\` le righe del riquadro
 * al passaggio del mouse (l'ultima dice cosa fa il clic). \`pillola\` stacca l'ultima riga in un tasto a sé.
 */
/** Quante lettere del nome stanno in una carta larga \`w\` (col carattere grande, o piccolo sotto i 62 di altezza). */
const lettereNome = (w, grande = true) => Math.floor((w - 8) / (grande ? 7.6 : 6.1))
/**
 * Un nome su una riga o, se non ci sta, su due: si va a capo a uno spazio quando c'è, altrimenti dove
 * finisce la riga. Solo se non basta nemmeno la seconda riga si tronca, e lì.
 */
function spezza(nome, n) {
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
function contaFigli(figli) {
  const n = (s) => figli.filter((f) => f.stato === s).length
  const fatti = n('finito') + n('fermo')
  return { attivi: figli.filter(ATTIVO).length, fatti, peggiore: n('aspetta') ? 'aspetta' : n('errore') ? 'errore' : n('lavoro') ? 'lavoro' : 'finito', parole: [[n('lavoro'), T.stato.working], [n('aspetta'), T.stato.waitingOnYou], [n('errore'), T.stato.failed], [fatti, T.stato.idle]].filter(([x]) => x).map(([x, t]) => \`\${x} \${t}\`).join(', ') }
}
/**
 * I figli di un nodo: un bollino col numero di quelli attivi, a cavallo dell'angolo in alto a sinistra, e
 * una fila di nodini appesi sotto, ognuno col suo filo. Un quadretto è un worker o un agente in un
 * terminale, un tondo un sub-agente. Chi lavora pulsa e ha i trattini che scorrono sul filo; chi aspetta è
 * ambra, chi è in errore rosso, chi ha finito resta spento. \`nati\` compaiono con un'animazione, \`usciti\`
 * (quelli che non ci sono più) si dissolvono, \`spenti\` hanno appena finito. Oltre \`max\` il resto è «+N».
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
    const forma = f.tipo === 'sub' ? \`<circle class="pip" cx="\${px + 5}" cy="\${py + 5}" r="5"/>\` : \`<rect class="pip" x="\${px}" y="\${py}" width="10" height="10"/>\`
    return \`<g class="figlio c-\${f.stato}\${f.classe}\${azione ? ' clic' : ''}"\${azione}\${info(T.figlio.kindOf(f.nome, TIPO_FIGLIO[f.tipo] || TIPO_FIGLIO.agente, padre.nome), f.classe === ' esce' ? T.figlio.gone : \`\${STATO_FIGLIO[f.stato] || f.stato}\${da}\`, f.agente, azione ? T.hover.itsTerminal : '')} aria-hidden="true"><path class="stelo" d="M\${px + 5} \${sotto} V\${py}"/>\${forma}<rect class="presa" x="\${px - 2.5}" y="\${sotto}" width="15" height="19"/></g>\`
  }
  const piu = resto ? \`<text class="figli-piu" x="\${sinistra + 9 + mostrati.length * 15}" y="\${sotto + 16}"\${info(T.figlio.moreStartedBy(plurale(resto, ...T.n.moreAgent), padre.nome), T.figlio.listedBelow)}>+\${resto}</text>\` : ''
  const lb = String(c.attivi).length * 5.6 + 8
  const bollo = c.attivi ? \`<g class="figli-n c-\${c.peggiore}"\${info(T.figlio.startedBy(plurale(c.attivi, ...T.n.agent), padre.nome), c.parole)} aria-hidden="true"><rect x="\${sinistra - 3}" y="\${sopra - 6}" width="\${lb}" height="12"/><text x="\${sinistra - 3 + lb / 2}" y="\${sopra + 3.2}" text-anchor="middle">\${c.attivi}</text></g>\` : ''
  // Chi lavora pulsa, e sul suo filo scorrono i trattini: quel movimento sta nello strato dei fili (HTML, mosso
  // dal compositore), non nell'SVG, che così resta fermo. Qui il nodino al lavoro lascia solo il contorno.
  const vivi = mostrati.map((f, i) => {
    if (f.stato !== 'lavoro' || f.vecchio || f.classe) return ''
    const px = sinistra + 9 + i * 15, py = sotto + 7, tondo = f.tipo === 'sub' ? ' tondo' : ''
    return \`<span class="figlio-v"><i class="pezzo" data-g="x:\${px + 5} y:\${sotto} l:7 a:90 o:0 p:0"><i class="trattini"></i></i><i class="lume\${tondo}" data-g="x:\${px} y:\${py}"></i><i class="pip-v\${tondo}" data-g="x:\${px} y:\${py}"></i></span>\`
  }).join('')
  return { html: \`\${bollo}<g class="figli">\${mostrati.map(pip).join('')}\${piu}</g>\`, vivi, cassa: [sinistra + 4, sotto, sinistra + 14 + (mostrati.length + (resto ? 1.4 : 0)) * 15, sotto + 19] }
}

function nodo({ x, y, w, h, figli = null, ora = 0, k = 'fermo', forma = 'carta', ico, id = '', nome, righe = [], classe = '', azione = '', dice = [], pillola = null, aCapo = false, bollino = null }) {
  const acceso = k === 'lavoro' || k === 'aspetta' || k === 'errore'
  const riquadro = \`<rect x="\${x - w / 2}" y="\${y - h / 2}" width="\${w}" height="\${h}"/>\`
  let dentro, tasto = ''
  if (forma === 'riga') {
    const s = h >= 50 ? 24 : 20, ix = x - w / 2 + 10, tx = ix + s + 9, larghi = Math.floor((w - (tx - (x - w / 2)) - 5) / 5.75)
    const y0 = y - (righe.length * 12) / 2 + 3, ultima = righe.length - 1
    const faccia = ritrattoSvg(ico, ix, y - s / 2, s)
    dentro = \`\${faccia}<text class="nome" x="\${tx}" y="\${y0}">\${e(tronca(nome, Math.floor(larghi * 0.76)))}</text>\${righe.map((r, i) => (pillola && i === ultima ? '' : \`<text class="ruolo\${i === ultima && righe.length > 1 ? ' st' : ''}" x="\${tx}" y="\${y0 + 12.5 * (i + 1)}">\${e(stringi(r, larghi))}</text>\`)).join('')}\`
    if (pillola) {
      const t = stringi(righe[ultima], larghi - 3) + ' ›', yp = y0 + 12.5 * righe.length
      tasto = \`<g class="pillola clic c-\${k}"\${pillola.azione}\${info(pillola.dice)}\${premibile(pillola.chiave, pillola.dice.join('. '))}><rect x="\${tx - 4.5}" y="\${yp - 10}" width="\${Math.round(t.length * (id === 'l' ? 6.35 : 5.75) + 9)}" height="14"/><text class="ruolo" x="\${tx}" y="\${yp}">\${e(t)}</text></g>\`
    }
  } else {
    const s = h >= 62 ? 28 : 16, alto = y - h / 2, larghi = Math.floor((w - 8) / 5.75)
    const yn = alto + s + (h >= 62 ? 23 : 19)
    // Con \`aCapo\` il nome resta intero: se non sta su una riga va su due, e la carta è più alta di 13.
    const nomi = aCapo ? spezza(nome, lettereNome(w, h >= 62)) : [tronca(nome, lettereNome(w, h >= 62))]
    const giu = (nomi.length - 1) * 13
    // Il bollino: un conteggio in alto a destra, dentro la carta, quando la scritta sul filo non ci starebbe.
    // Dice «3 msg», non solo «3»: accanto al bollino dei figli (in alto a sinistra) un numero nudo si
    // leggerebbe come «tre agenti al lavoro».
    const scritto = bollino ? T.diagramma.msgBadge(bollino.n) : ''
    const lb = bollino ? scritto.length * 4.9 + 6 : 0
    const segno = bollino ? \`<g class="bollino\${bollino.vivo ? ' vivo' : ''}"><rect x="\${x + w / 2 - lb - 4}" y="\${alto + 4}" width="\${lb}" height="12"/><text x="\${x + w / 2 - 4 - lb / 2}" y="\${alto + 13}" text-anchor="middle">\${e(scritto)}</text></g>\` : ''
    dentro = \`\${ritrattoSvg(ico, x - s / 2, alto + 7, s)}\${nomi.map((t, i) => \`<text class="nome\${h >= 62 ? '' : ' piccolo'}" x="\${x}" y="\${yn + i * 13}" text-anchor="middle">\${e(t)}</text>\`).join('')}\${righe.map((r, i) => \`<text class="ruolo\${i === righe.length - 1 ? ' st' : ''}" x="\${x}" y="\${yn + giu + 12.5 * (i + 1)}" text-anchor="middle">\${e(tronca(r, larghi))}</text>\`).join('')}\${segno}\`
  }
  const preme = azione ? premibile('nodo:' + nome, [nome, ...righe, bollino ? bollino.dice : '', dice[dice.length - 1] || ''].filter(Boolean).join(', ')) : ''
  const appesi = figli ? figliSvg(figli, x - w / 2, y + h / 2, y - h / 2, { nome, ora }).html : ''
  return \`<g class="nodo c-\${k}\${acceso ? ' acceso' : ''}\${azione ? ' clic' : ''} \${classe}"\${azione}\${dice.length ? info(dice) : ''}\${preme}>\${riquadro}\${dentro}</g>\${tasto}\${appesi}\`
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
  // in cui è scritto \`d\`), e su un filo acceso una luce li percorre, come il punto della prova 2; \`n\`
  // (messaggi o attese di oggi) dà il passo. Un filo fermo è tratteggiato e immobile, con un quadratino su
  // chi riceve: lo stesso quadratino compare sui fili accesi quando il CSS ferma tutto (prefers-reduced-motion).
  // I fili stanno in uno strato a sé sotto il disegno (\`sotto\` quelli fermi, in SVG; \`accesi\` gli altri, in
  // HTML: \`filoAcceso\`), così quelli accesi passano sopra quelli fermi che fanno la stessa strada e sotto
  // carte e scritte. Nel disegno resta, per ogni filo, il gemello invisibile e più largo che prende il mouse:
  // \`extra\` porta il riquadro e, se c'è, l'azione. I fili si premono solo col mouse: da tastiera la stessa
  // azione è sul nodo. \`arco\` mette il filo nel suo strato e restituisce il gemello.
  const sotto = [], accesi = []
  const arco = (d, classe, n = 0, extra = '') => {
    const k = classe.split(' ')[0], t = tracciato(d)
    const tocco = extra ? \`<path class="tocco\${/data-(apri|vai|vista)=/.test(extra) ? ' clic' : ''}" d="\${d}"\${extra} aria-hidden="true"/>\` : ''
    if (ACCESI.includes(k)) accesi.push(filoAcceso(t, \`\${classe} v\${k === 'vivo' || k === 'aspetta' ? passoDi(n) : 0}\`))
    else sotto.push(\`<g class="flusso \${classe}"><path class="arco" d="\${d}"/><rect class="capo" x="\${t.capo[0] - 2.5}" y="\${t.capo[1] - 2.5}" width="5" height="5"/></g>\`)
    return tocco
  }
  /** Mette in fila dei nodi larghi \`w\` attorno alle ascisse volute, senza sovrapporli e senza uscire. */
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
    archi.push(arco(\`M\${xh + 22} \${yLead} L\${xt - 22} \${yTu + 2}\`, 'aspetta', o.aspettano, vaiCoda))
    scritte.push({ gruppo: 'alto', x: (xh + xt) / 2 - 8, y: (yLead + yTu) / 2 + 3, t: T.diagramma.nForYou(o.aspettano), classe: 'aspetta', ancora: 'end', extra: vaiCoda })
  } else archi.push(arco(\`M\${xt - 22} \${yTu} L\${xh + 22} \${yLead - 2}\`, o ? (o.stato[0] === 'lavoro' ? 'vivo' : 'fermo') : 'previsto tratto', 0, chatLead + info(T.hover.youTo(f.lead), o ? (o.snodo ? T.hover.nothingWaitingQueue : T.hover.nothingWaitingItsQueue) : T.hover.notOrcaBot, o ? clicChat(o) : '')))
  const u = f.ufficio
  if (u.aspettano) {
    const vaiUfficio = azVista('ufficio', 'aspetta te') + info(T.hover.officeToYou, T.hover.agentsWaitingTerminals(plurale(u.aspettano, ...T.n.agentIs)), T.hover.officeViewWaiting)
    archi.push(arco(\`M\${xu - 22} \${yLead} L\${xt + 22} \${yTu + 2}\`, 'aspetta', u.aspettano, vaiUfficio))
    scritte.push({ gruppo: 'alto', x: (xu + xt) / 2 + 8, y: (yLead + yTu) / 2 + 3, t: T.diagramma.nInTerminals(u.aspettano), classe: 'aspetta', ancora: 'start', extra: vaiUfficio })
  } else archi.push(arco(\`M\${xt + 22} \${yTu} L\${xu - 22} \${yLead - 2}\`, 'fermo', 0, azVista('ufficio', '') + info(T.hover.youToOffice, T.hover.agentsWorking(plurale(u.agenti, ...T.n.agent), u.lavoro), T.hover.noOneWaitingTerminals, T.hover.officeView)))
  nodi.push({ x: xt, y: Y.tu, w: wt, h: A.tu, forma: 'riga', ico: '·tu', nome: T.diagramma.you, righe: [], classe: 'tu', dice: [T.diagramma.you, o ? (o.aspettano ? T.hover.tasksWaitingIn(plurale(o.aspettano, ...T.n.taskIs), o.snodo ? T.coda.theQueue : T.coda.botQueue(o.nome)) : T.hover.nothingWaitingIn(o.snodo ? T.coda.theQueue : T.coda.botQueue(o.nome))) : '', u.aspettano ? T.hover.agentsWaitingTerminals(plurale(u.aspettano, ...T.n.agentIs)) : T.hover.noAgentWaitingTerminals] })
  nodi.push(
    o
      ? { x: xh, y: Y.lead, w: wh, h: A.lead, k: o.stato[0], forma: 'riga', ico: o.ico, id, nome: o.nome, righe: [o.snodo ? T.diagramma.allBots : T.diagramma.orchestrator, o.stato[1]], azione: chatLead, figli: figliDi(o), ora: f.ora, dice: [o.snodo ? T.hover.queueNode : T.hover.orchestrator(o.nome), o.stato[1], dicePerFigli(o), T.hover.queueLine(o.aspettano, o.inCoda), clicChat(o)], pillola: o.aspettano && o.stato[0] === 'aspetta' ? { azione: azVai('coda'), chiave: 'coda:' + o.nome, dice: [T.hover.tasksWaiting(plurale(o.aspettano, ...T.n.taskIs)), T.hover.queueView] } : null }
      : { x: xh, y: Y.lead, w: wh, h: A.lead, k: 'previsto', forma: 'riga', ico: f.lead, nome: f.lead, righe: [T.diagramma.orchestrator, T.diagramma.notBotYet], classe: 'previsto', dice: [T.hover.orchestrator(f.lead), T.hover.notOrcaBot, T.hover.checkSetting] }
  )
  const statoUfficio = u.aspettano ? \`\${u.aspettano} \${T.stato.waitingOnYou}\` : u.errori ? \`\${u.errori} \${T.stato.failing}\` : T.diagramma.noOneWaiting
  nodi.push({ x: xu, y: Y.lead, w: wu, h: A.lead, k: u.aspettano ? 'aspetta' : u.errori ? 'errore' : u.lavoro ? 'lavoro' : 'fermo', forma: 'riga', ico: '·ufficio', nome: T.diagramma.office, righe: [T.diagramma.ofWorking(u.lavoro, u.agenti), statoUfficio], azione: azVista('ufficio', ''), dice: [T.hover.officeNode, T.hover.agentsWorking(plurale(u.agenti, ...T.n.agent), u.lavoro), statoUfficio, T.hover.officeView] })

  // 2. I bot a cui passa il lavoro: quelli veri e quelli in arrivo, tratteggiati.
  // Fino a \`perRiga\` stanno su una riga, come sempre. Di più, vanno su più righe in una griglia, e il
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
    const filo = chat + info(\`\${f.lead} ↔ \${b.nome}\`, b.stato[1], T.hover.today(messaggi(b.msg)), b.vivo ? T.hover.active15 : '', clicChat(b))
    const via = r ? \`M\${xa} \${yLeadGiu} L\${arrivo[i]} \${cima[0] - 12} V\${su - 9} H\${x} V\${su - 2}\` : \`M\${xa} \${yLeadGiu} L\${x} \${su - 2}\`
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
    const dice = [T.hover.workerOf(w.nome, capo.nome), \`\${dici(w.stato)}\${per}\`, terminale ? T.hover.itsTerminal : '']
    // I worker del bot al centro stanno a sinistra: il loro filo gira attorno ai bot lungo il margine, invece di passarci dietro.
    // Quelli di un bot che ha altre righe di bot sotto scendono per il canale accanto alla sua colonna.
    const via = o && capo === o ? \`M\${xh - wh / 2} \${Y.lead} H3 V\${yWk - 10} H\${xw[i]} V\${yWk - 2}\` : p.r < ultima ? \`M\${p.x} \${p.y} V\${p.y + 8} H\${canale(p.c) + 3} V\${yWk - 16} H\${xw[i]} V\${yWk - 2}\` : \`M\${p.x} \${p.y} L\${xw[i]} \${yWk - 2}\`
    archi.push(arco(via, k === 'lavoro' ? 'vivo' : k === 'aspetta' ? 'aspetta' : k === 'finito' ? 'finito' : k === 'errore' ? 'errore' : 'fermo', 0, terminale + info(\`\${capo.nome} → \${w.nome}\`, \`\${dici(w.stato)}\${per}\`, terminale ? T.hover.workerTerminal : '')))
    nodi.push({ x: xw[i], y: Y.wk, w: ww, h: A.wk, k, ico: '·worker', nome: w.nome, righe: [dici(w.stato) + da], azione: terminale, dice })
  })
  if (resto) nodi.push({ x: xw[mostrati.length], y: Y.wk, w: ww, h: A.wk, k: 'previsto', ico: '·worker', nome: \`+\${resto}\`, righe: [T.n.moreWorker[resto === 1 ? 0 : 1]], classe: 'previsto', azione: azVista('ufficio', ''), dice: [\`\${plurale(resto, ...T.n.moreWorker)}\`, T.hover.noRoom, T.hover.officeView] })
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
  // Lo strato dei fili viene dopo nel testo ma sta sotto (z-index): è grande quanto il disegno, e \`w\` dice al
  // CSS quante unità del disegno ci stanno nella sua larghezza.
  return \`<svg class="\${taglio}" viewBox="0 0 \${W} \${H}" role="group" aria-label="\${e(etichetta)}">\${archi.join('')}\${tenute.map((l) => scritta(l.x, l.y, l.t, l.classe, l.ancora, l.extra)).join('')}\${nodi.map(nodo).join('')}</svg><div class="strato \${taglio}" data-g="w:\${W}" aria-hidden="true"><svg viewBox="0 0 \${W} \${H}">\${sotto.join('')}</svg>\${accesi.join('')}</div>\`
}

/** Il diagramma nei due tagli (il CSS mostra quello adatto alla larghezza) con la sua legenda. */
function diagramma(q, ora, vista = {}) {
  const f = { ...flusso(q, ora), ora }
  return \`<figure class="diagramma">\${disegno(f, false, vista)}\${disegno(f, true, vista)}</figure>
    <div class="legenda fili">
      <span class="c-aspetta"><i class="filo spesso"></i>\${T.diagramma.legend.waiting}</span>
      <span class="c-lavoro"><i class="filo spesso"></i>\${T.diagramma.legend.active}</span>
      <span class="c-finito"><i class="filo medio"></i>\${T.diagramma.legend.done}</span>
      <span class="c-filo"><i class="filo"></i>\${T.diagramma.legend.quiet}</span>
      <span class="c-lavoro"><i class="pip-l"></i>\${T.diagramma.legend.subAgent}</span>
      <span class="muto">\${plurale(f.messaggiOggi, ...T.n.messageToday)}</span>
    </div>
    \${comeSiLegge(T.diagramma.help)}\`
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
  return \`<span class="pal p\${v.priorita}\${v.conPallino || v.priorita < 3 ? '' : ' senza'}" role="img" aria-label="\${dice}" title="\${dice}"></span>\`
}

const giorniTra = (a, b) => Math.round((new Date(a.getFullYear(), a.getMonth(), a.getDate()) - new Date(b.getFullYear(), b.getMonth(), b.getDate())) / 86_400_000)
/**
 * La scadenza a parole, in inglese come tutto il pannello: «today 17:00», «tomorrow», «in 2 days»,
 * «1 Dec», e «overdue…» quando è passata.
 * \`tono\`: scaduto, oggi, presto (entro la settimana) o poi. Null: la voce non ha scadenza.
 */
function scadenzaUmana(v, ora) {
  if (!v.scadenza) return null
  const d = new Date(v.scadenza), adesso = new Date(ora), g = giorniTra(d, adesso)
  const hm = v.conOra ? \`\${d.getHours()}:\${due(d.getMinutes())}\` : ''
  if (v.scadenza < ora) return { tono: 'scaduto', testo: g === 0 ? (hm ? T.scad.overdueSince(hm) : T.scad.overdueToday) : g === -1 ? T.scad.overdueYesterday : T.scad.overdueBy(-g) }
  if (g === 0) return { tono: 'oggi', testo: hm ? T.scad.todayAt(hm) : T.scad.today }
  if (g === 1) return { tono: 'presto', testo: hm ? T.scad.tomorrowAt(hm) : T.scad.tomorrow }
  if (g <= 6) return { tono: 'presto', testo: T.scad.inDays(g) }
  return { tono: 'poi', testo: \`\${d.getDate()} \${MESI[d.getMonth()]}\${d.getFullYear() === adesso.getFullYear() || g < 300 ? '' : ' ' + d.getFullYear()}\` }
}
const scadenza = (v, ora) => {
  const s = scadenzaUmana(v, ora)
  return s ? \`<span class="scad \${s.tono}" title="\${T.scad.due(e(giornoOra(v.scadenza, ora).replace(/ ?23:59$/, '') || T.scad.today))}">\${e(s.testo)}</span>\` : ''
}
/** Da quanto aspetta (o da quanto è in questo stato): dal momento che il plugin l'ha visto. Vuoto: non si sa. */
const eta = (v, ora) => (v.da ? durata((ora - v.da) / 1000) : '')

/** Le domande di una voce. */
const quesitiDi = (v) => (v.domanda && Array.isArray(v.domanda.domande) ? v.domanda.domande : [])

/**
 * Dove si ricorda una scelta: la voce, l'evento della domanda (una domanda nuova è un evento nuovo) e quale
 * domanda; per una domanda a più scelte anche l'opzione.
 */
const chiaveScelta = (uid, evento, q, o) => \`\${uid}:\${evento}:\${q}\${o === undefined ? '' : ':' + o}\`

/**
 * La scelta di una domanda che ha un esito: sempre una sola, l'ultima premuta, anche quando se ne possono scegliere
 * più d'una. Ogni clic sostituisce quello che PromptOps ha copiato, quindi segnarne due direbbe una cosa falsa.
 */
const esitiDomanda = (v, q, x, esiti) => [esiti[chiaveScelta(v.uid, v.domanda.evento, q)]].filter((es) => es && x.opzioni[es.o])

/** Cosa dice una domanda dopo il clic su una sua opzione: copiata, e la sessione \`chi\` è aperta. */
const esitoScelta = (opzione, chi) => \`<p class="dopo-scelta c-aspetta" role="status">\${T.coda.answerThere(\`«\${e(opzione.etichetta)}»\`, e(chi))}</p>\`

/**
 * Le domande aperte di una voce: per ogni domanda il suo testo e un tasto per opzione, con la consigliata in
 * evidenza (quella che finisce con «(Recommended)»); più domande, un gruppo per domanda. Il tasto porta solo i
 * numeri della scelta (voce, evento, domanda, opzione): nessun testo dell'agente finisce negli attributi. Una
 * domanda senza opzioni (un permesso) resta testo. Il contesto (chi aspetta, quando non c'è una domanda) si
 * mostra solo allora. \`dove\` distingue i tasti della stessa voce in «Decide now» e nella sua corsia; \`esiti\`
 * sono le scelte già premute, per \`chiaveScelta\`.
 */
function domanda(v, dove, esiti) {
  const d = v.domanda
  const quesiti = quesitiDi(v)
  if (!d || !(quesiti.length || d.contesto)) return \`<p class="chiede muto">\${T.coda.noQuestion}</p>\`
  if (!quesiti.length) return \`<p class="contesto">\${e(d.contesto)}</p>\`
  const molti = quesiti.length > 1
  return \`<div class="quesiti">\${quesiti
    .map((x, q) => {
      const fatti = esitiDomanda(v, q, x, esiti || {})
      const tasti = x.opzioni.map((o, i) => {
        const si = x.consigliata === i
        const premuta = fatti.some((es) => es.o === i)
        const dice = \`\${LETTERE[i] || '·'}: \${o.etichetta}\${si ? \` (\${T.coda.recommended})\` : ''}. \${T.coda.copiesAndOpens(v.bot)}\`
        return \`<button type="button" class="scelta\${si ? ' si' : ''}\${premuta ? ' premuta aperta' : ''}" data-scelta="\${e(v.uid)}" data-evento="\${e(d.evento)}" data-q="\${q}" data-o="\${i}" data-k="scelta:\${dove}:\${e(v.uid)}:\${q}:\${i}" title="\${e(dice)}"\${premuta ? ' aria-current="true"' : ''}><b class="lettera" aria-hidden="true">\${LETTERE[i] || '·'}</b><span class="op-testo">\${e(o.etichetta)}\${o.dettaglio ? \`<span class="spiega">\${e(o.dettaglio)}</span>\` : ''}</span>\${si ? \`<span class="consigliata">\${T.coda.recommended}</span>\` : ''}</button>\`
      })
      const nota = x.multi ? \`<p class="muto nota-multi">\${T.coda.pickMany}</p>\` : ''
      const testa = x.intestazione && x.intestazione !== x.chiede ? \`<span class="muto">\${e(x.intestazione)} · </span>\` : ''
      return \`<div class="quesito" role="group" aria-label="\${e(x.chiede)}"><p class="chiede">\${molti ? \`<b class="num">\${q + 1}.</b> \` : ''}\${testa}\${e(x.chiede)}</p>\${tasti.length ? \`<div class="scelte">\${tasti.join('')}</div>\${nota}\` : ''}\${fatti.map((es) => esitoScelta(x.opzioni[es.o], v.bot)).join('')}</div>\`
    })
    .join('')}</div>\`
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
  return \`<li class="dec p\${v.priorita}\${conTasti ? ' con-tasti' : ''}"><button type="button" class="dec-tasto"\${verso.azione} data-k="dec:\${e(v.uid)}" title="\${e(verso.dice)}">
    <span class="dec-testa">\${pallino(v)}<span class="prog taglia">\${e(nomeCorsia(v.progetto))}</span>\${scadenza(v, ora)}</span>
    <span class="dec-cosa">\${e(v.testo)}</span>
  </button>
  <div class="dec-domande">\${domanda(v, 'dec', esiti)}</div>
  <div class="dec-piede">\${da ? \`<span class="muto num">\${T.coda.waiting(da)}</span>\` : ''}<button type="button" class="va collega"\${verso.azione} data-k="va:\${e(v.uid)}">\${e(verso.dice)} ›</button></div></li>\`
}

/** Una voce in corsia: pallino, testo senza il progetto, stato breve, età, scadenza. Un clic apre la domanda. */
function voceCorsia(v, ora, aperta, verso, esiti) {
  const [k, testo] = STATO_BREVE[v.stato] || [chiave((STATO_ITEM[v.stato] || ['fermo'])[0]), (STATO_ITEM[v.stato] || [0, v.stato])[1]]
  const da = eta(v, ora), id = \`task-\${v.numero}\`
  return \`<li class="voce p\${v.priorita}\${v.conPallino || v.priorita < 3 ? '' : ' grigia'}\${aperta ? ' aperta' : ''}"><button type="button" class="voce-testa" data-voce="\${e(v.uid)}" data-k="voce:\${e(v.uid)}" aria-expanded="\${aperta ? 'true' : 'false'}" aria-controls="\${id}">\${pallino(v)}<span class="cosa">\${e(v.testo)}</span><span class="sotto"><span class="st c-\${k}">\${e(testo)}</span>\${da ? \`<span class="num">\${T.coda.forDur(da)}</span>\` : ''}\${scadenza(v, ora)}</span></button>
    <div class="dettaglio" id="\${id}"\${aperta ? '' : ' hidden'}>\${v.stato === 'needs_you' ? domanda(v, 'voce', esiti) : ''}\${v.chi ? \`<div class="muto">\${e(v.chi)}</div>\` : ''}<button type="button" class="collega"\${verso.azione}>\${e(verso.dice)} ›</button></div></li>\`
}

const FILTRI = { oggi: (v) => v.oggi, decidere: (v) => v.stato === 'needs_you', corso: (v) => v.stato === 'in_progress' }
const NIENTE = T.coda.nothing

/**
 * Le corsie: le voci raggruppate per progetto, nell'ordine deciso dal plugin, già in ordine di priorità.
 * \`filtro\` è «oggi», «decidere», «corso» o niente; \`progetto\` tiene una corsia sola (undefined: tutte).
 */
function corsie(c, filtro = '', progetto = undefined) {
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
  const uno = (id, n, nome, k) => \`<button type="button" class="conto-coda c-\${k}\${n ? '' : ' zero'}" data-filtro-coda="\${filtro === id ? '' : id}" data-k="conto:\${id}" aria-pressed="\${filtro === id}" title="\${filtro === id ? T.coda.clearFilter : T.coda.showOnly}"><b class="num">\${n}</b><span>\${nome}</span></button>\`
  return \`<div class="conti" role="group" aria-label="\${T.coda.threeNumbers}">\${uno('oggi', c.oggi, T.coda.today, 'p0')}\${uno('decidere', c.aspettano, T.coda.toDecide, 'aspetta')}\${uno('corso', c.inCorso, T.stato.inProgress, 'lavoro')}</div>\`
}

/**
 * La vista «Coda». Dall'alto: «Decidi adesso» (al massimo cinque), i tre contatori, i filtri, le corsie.
 * \`vista\`: filtro («oggi», «decidere», «corso»), progetto (una corsia sola), chiuse (le corsie richiuse,
 * ricordate nello storage del plugin), aperte (le voci con la domanda aperta), esiti (le scelte premute).
 */
function coda(q, ora, vista = {}) {
  const c = q.coda
  if (!c.presente) return \`<p class="niente">\${T.coda.noSnapshot}</p>\`
  if (!c.voci.length) return \`<div class="quieto"><b>\${T.coda.empty}</b><span>\${T.coda.noSession}</span></div>\`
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
    ? \`<ol class="decidi">\${prime.map((v) => decisione(v, ora, verso(v), esiti)).join('')}</ol>
      <p class="sola-lettura muto">\${T.coda.readOnly}\${c.aspettano > prime.length ? T.coda.otherWait(c.aspettano - prime.length) : ''}</p>\`
    : \`<div class="quieto"><b>\${T.coda.nothingToDecideToday}</b><span>\${T.coda.whenChoice}</span></div>\`

  const tasto = (id, nome, n) => \`<button type="button" data-filtro-coda="\${id}" data-k="filtro:\${id || 'tutto'}" aria-pressed="\${filtro === id && (id || progetto === undefined)}">\${nome} <b class="num">\${n}</b></button>\`
  const scelta = \`<label class="scegli"><span class="suono">\${T.coda.labelProject}</span><select data-filtro-progetto data-k="filtro:progetto"\${progetto === undefined ? '' : ' class="scelto"'}><option value="·tutti"\${progetto === undefined ? ' selected' : ''}>\${T.coda.allOf(cosa)}</option>\${c.progetti.map((p) => \`<option value="\${e(p)}"\${p === progetto ? ' selected' : ''}>\${e(nomeCorsia(p))} (\${c.voci.filter((v) => v.progetto === p).length})</option>\`).join('')}</select></label>\`
  const filtri = \`<div class="filtri-coda" role="group" aria-label="\${T.coda.filtersLabel}">\${tasto('', T.coda.all, c.voci.length)}\${tasto('decidere', T.coda.toDecide, c.aspettano)}\${scelta}</div>\`

  const corsia = (x) => {
    const chiusa = chiuse.has(x.progetto) && progetto === undefined
    const urgenti = [0, 1].map((p) => [p, x.voci.filter((v) => v.priorita === p).length]).filter(([, n]) => n)
    const id = 'corsia-' + (c.progetti.indexOf(x.progetto) + 1)
    return \`<section class="corsia\${chiusa ? ' chiusa' : ''}"><h3><button type="button" class="corsia-testa" data-corsia="\${e(x.progetto)}" data-k="corsia:\${e(x.progetto)}" aria-expanded="\${chiusa ? 'false' : 'true'}" aria-controls="\${id}"><span class="apre" aria-hidden="true">\${chiusa ? '▸' : '▾'}</span><span class="nome taglia">\${e(x.nome)}</span>\${urgenti.length ? \`<span class="urgenti">\${urgenti.map(([p, n]) => \`<span class="u" title="\${n} \${PRIORITA[p]}"><span class="pal p\${p}" aria-hidden="true"></span><span class="num">\${n}</span><span class="suono"> \${PRIORITA[p]}</span></span>\`).join('')}</span>\` : ''}<span class="quanti num" title="\${plurale(x.aperti, ...T.n.openItem)}">\${x.voci.length === x.aperti ? x.aperti : T.coda.nOf(x.voci.length, x.aperti)}</span></button></h3>
      <ol class="voci" id="\${id}"\${chiusa ? ' hidden' : ''}>\${x.voci.map((v) => voceCorsia(v, ora, aperte.has(v.uid), verso(v), esiti)).join('')}</ol></section>\`
  }
  const vuoto = \`<div class="quieto"><b>\${NIENTE[filtro]}\${progetto === undefined ? '' : T.coda.inLane(e(nomeCorsia(progetto)))}</b><span><button type="button" class="collega" data-filtro-coda="">\${T.coda.showWhole}</button></span></div>\`

  return \`<div class="vcoda">
    <section class="vc-decidi" id="decidi" tabindex="-1" aria-label="\${T.coda.decideNow}">
      <h2>\${T.coda.decideNow}\${prime.length ? \` <small class="num">\${c.aspettano > prime.length ? T.coda.nOf(prime.length, c.aspettano) : prime.length}</small>\` : ''}</h2>
      \${decidi}
    </section>
    <section class="vc-tutto" aria-label="\${T.coda.wholeBy(cosa)}">
      \${contatori(c, filtro)}
      <h2>\${T.coda.by(cosa)} <small class="num">\${filtro || progetto !== undefined ? T.coda.nOf(quante, c.voci.length) : \`\${c.voci.length} \${T.stato.open}\`}</small></h2>
      \${filtri}
      <div class="corsie">\${fila.map(corsia).join('') || vuoto}</div>
      <p class="legenda-p muto" aria-hidden="true">\${PRIORITA.map((t, p) => \`<span><span class="pal p\${p}"></span>\${t}</span>\`).join('')}</p>
    </section>
  </div>\`
}

/**
 * La coda in breve, in fondo alla Panoramica: i tre numeri e i titoli di «Decidi adesso».
 * Tutto il resto è nella vista «Coda», a un clic.
 */
function codaInBreve(q, ora) {
  const c = q.coda
  const apre = \`<section class="coda c-\${c.decidi.length ? 'aspetta' : 'quieto'}" id="coda" aria-label="\${T.coda.inShort(laCoda())}"><h3 class="coda-testa"><span class="t">\${laCoda().replace(/^t/, 'T')}</span></h3>\`
  if (!c.presente) return \`\${apre}<p class="niente">\${T.coda.noSnapshot}</p></section>\`
  if (!c.voci.length) return \`\${apre}<p class="niente">\${T.coda.noSession}</p></section>\`
  const perUid = new Map(c.voci.map((v) => [v.uid, v]))
  const prime = c.decidi.map((uid) => perUid.get(uid)).filter(Boolean)
  const numero = (n, nome, k) => \`<span class="c-\${k}\${n ? ' vivo' : ''}"><b class="num">\${n}</b> \${nome}</span>\`
  return \`\${apre}<p class="breve-numeri">\${numero(c.oggi, T.coda.today, 'p0')}<span class="muto" aria-hidden="true">·</span>\${numero(c.aspettano, T.coda.toDecide, 'aspetta')}<span class="muto" aria-hidden="true">·</span>\${numero(c.inCorso, T.stato.inProgress, 'lavoro')}</p>
    \${prime.length ? \`<ol class="breve">\${prime.map((v) => \`<li>\${pallino(v)}<span class="cosa taglia">\${v.progetto ? \`<span class="prog">\${e(v.progetto)}</span> \` : ''}\${e(v.testo)}</span>\${scadenza(v, ora)}</li>\`).join('')}</ol>\` : \`<p class="muto breve-niente">\${T.coda.briefNothing}</p>\`}
    <button type="button" class="tasto apri-coda"\${azVista('coda')}>\${T.coda.openQueue}</button></section>\`
}

/**
 * La scheda di una sessione nella Panoramica: chi è, in che stato e da quanto, cosa ti chiede, e i sub-agenti che
 * ha avviato. Una riga che direbbe solo «niente» non si scrive.
 */
function tabellaBot(b, ora, n, q) {
  const [k, testo] = statoBot(b)
  const testa = \`<div class="bot-testa">\${ritratto({ nome: b.nome, ico: chiaveIcona(b), bot: true })}<div class="bot-chi"><div class="bot-riga"><span class="bot-nome taglia">\${e(b.nome)}</span><span class="stato \${k}">\${segno(k)}\${e(testo)}</span></div><p class="bot-cosa">\${e(b.specialita)}</p><button type="button" class="collega chat"\${azApri(chatDi(b))}>\${T.bot.openChat}</button></div></div>\`
  const secondi = b.da ? (ora - b.da) / 1000 : null
  const sessione = \`<span class="c-\${chiave(b.stato)} vivo">\${e(dici(b.stato, b.statoParola))}</span>\${secondi === null ? '' : T.tempo.forDur(durata(secondi))}\`
  const conSegno = fornitoreDi(b) !== 'altri'
  const scheda = \`<span class="stat">\${rigaStat('agente', T.stat.agent, conSegno ? \`\${marchio(fornitoreDi(b), { vivo: b.stato === 'al lavoro', loghi: conLoghi(q), dice: b.agente, solo: true })} \${e(b.agente)}\` : e(b.agente))}\${rigaStat('sessione', T.stat.session, sessione)}</span>\`
  const chiude = (resto) => \`<article class="bot box c-\${k}\${k === 'fermo' ? '' : ' acceso'}" data-bot="\${e(b.nome)}" tabindex="-1"><span class="tag">\${nn(n)} \${T.bot.tag}</span>\${testa}\${scheda}\${resto}</article>\`
  const riga = (nome, valore, vuota = false) => (vuota ? '' : \`<tr><th scope="row">\${nome}</th><td>\${valore}</td></tr>\`)

  // Cosa ti chiede: le domande aperte della sessione (con l'intestazione), un permesso, o chi aspetta senza dire cosa.
  const v = q.coda.voci.find((x) => x.uid === b.id)
  const quesiti = v && v.domanda ? v.domanda.domande : []
  const chiede = v && v.stato === 'needs_you'
    ? \`<span class="c-aspetta vivo">\${plurale(Math.max(1, quesiti.length), ...T.n.question)} \${T.bot.forYou}</span> · <button type="button" class="collega"\${azVai('coda')}>\${T.bot.goQueue}</button>\${quesiti.length ? \`<ul class="righe">\${quesiti.slice(0, 4).map((x) => \`<li class="c-aspetta"><span class="m" aria-hidden="true">◆</span><span>\${x.intestazione && x.intestazione !== x.chiede ? \`<span class="muto">\${e(x.intestazione)} · </span>\` : ''}\${e(x.chiede)}\${x.opzioni.length ? \` <span class="muto">· \${plurale(x.opzioni.length, ...T.n.option)}</span>\` : ''}</span></li>\`).join('')}</ul>\` : v.domanda && v.domanda.contesto ? \`<ul class="righe"><li class="c-aspetta"><span class="m" aria-hidden="true">◆</span><span>\${e(v.domanda.contesto)}</span></li></ul>\` : ''}\`
    : ''

  // I sub-agenti che la sessione ha avviato: quanti e in che stato, poi uno per riga.
  const figli = b.figli || [], totali = contaFigli(figli)
  const SEGNO_FIGLIO = { lavoro: 'lavoro', aspetta: 'aspetta', finito: 'finito', errore: 'errore', fermo: 'fermo' }
  const righeFigli = figli.slice(0, 6).map((f) => {
    const kk = SEGNO_FIGLIO[f.stato] || 'fermo'
    return \`<li class="c-\${kk}">\${segno(kk)}<span><span class="nome-figlio">\${e(f.nome)}</span> <span class="vivo">\${STATO_FIGLIO[f.stato] || e(f.stato)}\${f.da ? T.tempo.forDur(durata((ora - f.da) / 1000)) : ''}</span>
      <span class="etichette"><span class="etichetta">\${TIPO_FIGLIO[f.tipo] || TIPO_FIGLIO.agente}</span>\${f.agente ? \`<span class="etichetta">\${e(f.agente)}</span>\` : ''}</span></span></li>\`
  }).join('')
  const lavori = figli.length
    ? \`<b class="num">\${figli.length + (b.altriSub || 0)}</b> \${T.bot.started}: \${[['lavoro', T.stato.working, 'lavoro'], ['aspetta', T.stato.waitingOnYou, 'aspetta'], ['errore', T.stato.failed, 'errore']].map(([st, t, kk]) => [figli.filter((f) => f.stato === st).length, t, kk]).filter(([x]) => x).map(([x, t, kk]) => \`<span class="c-\${kk} vivo">\${x} \${t}</span>\`).concat(totali.fatti ? [\`<span class="muto">\${totali.fatti} \${T.stato.idle}</span>\`] : []).join(', ')}<ul class="righe">\${righeFigli}\${figli.length > 6 ? \`<li class="muto"><span></span><span>\${T.bot.andMore(figli.length - 6)}</span></li>\` : ''}\${b.altriSub ? \`<li class="muto"><span></span><span>\${T.bot.notShown(b.altriSub)}</span></li>\` : ''}</ul>\`
    : ''
  const adesso = \`<span class="c-\${k} vivo">\${e(testo)}</span>\${secondi === null ? '' : \`<span class="muto">\${T.tempo.forDur(durata(secondi))}</span>\`}\`

  return chiude(\`<table class="tab"><tbody>\${riga(T.bot.rows.now, adesso)}\${riga(T.bot.rows.asks, chiede, !chiede)}\${riga(T.bot.rows.spawned, lavori, !figli.length)}</tbody></table>\`)
}

function tabelle(q, ora) {
  return \`<h2>\${T.bot.title} <small>\${T.bot.nActive(q.bot.length)}</small></h2>
    <div class="bots">\${q.bot.map((b, i) => tabellaBot(b, ora, i, q)).join('')}</div>
    \${q.bot.length ? '' : \`<p class="niente">\${T.bot.noBots}</p>\`}\`
}

/** Dall'alto: il diagramma, poi le schede delle sessioni, poi la coda in breve; intera, nella vista «Coda». */
function panoramica(q, ora, vista = {}) {
  return \`<h2>\${T.who} <small>\${T.panoramica.between}</small></h2>
    \${diagramma(q, ora, vista)}
    \${tabelle(q, ora)}
    <div class="coda-sola box c-quieto">\${codaInBreve(q, ora)}</div>\`
}

// ---------- Flussi ----------
// In PromptOps gli agenti non si scrivono messaggi: qui ci sono i cambi di stato che il plugin ha visto tra un quadro
// e il successivo (partito, aspetta te, finito, errore), gli ultimi cinquanta, tenuti in memoria finché l'app è aperta.
const TIPI = {
  avviato: [T.flussi.type.started, 'lavoro', '→'],
  attesa: [T.flussi.type.waiting, 'aspetta', '?'],
  finito: [T.flussi.type.done, 'finito', SEGNI.finito],
  errore: [T.flussi.type.error, 'errore', SEGNI.errore]
}

function flussi(q, ora, vista = {}) {
  const tipo = vista.tipo || ''
  const scelti = q.messaggi.filter((m) => !tipo || m.tipo === tipo)
  const mostrati = vista.tutti ? scelti : scelti.slice(0, 8)
  const riga = (m) => {
    const [nome, k, d] = TIPI[m.tipo] || [m.tipo, 'fermo', SEGNI.fermo]
    return \`<li><span class="segno c-\${k}" role="img" aria-label="\${e(nome)}" title="\${e(nome)}">\${d}</span>
      <span class="chi taglia c-\${k}">\${e(m.da.nome)}<span class="freccia">→</span>\${e(m.a.nome)}</span><span class="ora">\${giornoOra(m.quando, ora)}</span>
      <span class="testo">\${m.oggetto ? \`<b>\${e(m.oggetto)}.</b> \` : ''}\${e(m.primaRiga)}</span></li>\`
  }
  const filtri = Object.keys(TIPI).map((t) => [t, q.messaggi.filter((m) => m.tipo === t).length]).filter(([, n]) => n)
  return \`<h2>\${T.who}</h2>
    \${diagramma(q, ora, vista)}
    <h2>\${T.flussi.recent} <small class="num">\${q.messaggi.length}</small></h2>
    \${q.messaggi.length ? \`<div class="filtri legenda"><button type="button" data-filtro-tipo="" aria-pressed="\${!tipo}"><i></i>\${T.flussi.all} <b>\${q.messaggi.length}</b></button>\${filtri.map(([t, n]) => \`<button type="button" class="c-\${TIPI[t][1]}" data-filtro-tipo="\${t}" aria-pressed="\${tipo === t}"><i></i>\${TIPI[t][0]} <b>\${n}</b></button>\`).join('')}</div>
    <ul class="posta">\${mostrati.map(riga).join('')}</ul>
    \${scelti.length > 8 ? \`<button class="piu tasto" type="button" data-tutti="\${vista.tutti ? '' : '1'}">\${vista.tutti ? T.flussi.showLast8 : T.flussi.showAll(scelti.length)}</button>\` : ''}\` : \`<p class="niente">\${T.flussi.noMessages}</p>\`}
    \${comeSiLegge(T.flussi.note)}\`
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
  return \`<li><button type="button" class="scrivania carta c-\${k} \${k}\${viva ? ' viva' : ' ferma'}"\${apri({ sessione: a.sessione })}>
    <span class="tag">\${nn(n)} \${e(tipo)}</span>
    <span class="chi">\${ritratto({ nome: a.nome, bot: a.bot, ico: a.nome, ...cartDi(a, q) })}
      <span class="nome taglia">\${e(a.nome)}</span>
      <span class="s taglia">\${segno(k)} <span class="da">\${e(daQuanto(a, ora))}</span></span>
      \${fa ? \`<span class="fa">\${e(fa)}</span>\` : ''}</span>
    \${a.padre ? \`<span class="meta"><span>\${e(T.ufficio.of(a.padre))}</span></span>\` : ''}
  </button></li>\`
}

/**
 * L'Office. Di solito è la mappa dall'alto (una stanza per progetto, un avatar per sessione e per sub-agente);
 * con \`vista.lista\` l'elenco di schede. I filtri per stato e per fornitore valgono per tutte e due.
 * \`vista.scelto\`: l'agente di cui è aperta la scheda sotto la mappa.
 */
function ufficio(q, ora, vista = {}) {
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
  const filtri = \`<div class="filtri legenda"><button type="button" data-filtro-stato="" aria-pressed="\${!filtro}"><i></i>\${T.coda.all} <b>\${tutti.length}</b></button>\${fornitore ? \`<button type="button" class="c-menta" data-vista="ufficio" data-stato="\${e(filtro)}" data-fornitore="" aria-pressed="true" aria-label="\${e(T.ufficio.onlyAria(nomeFornitore))}">\${marchio(fornitore, { loghi: conLoghi(q), dice: nomeFornitore })}\${T.ufficio.only}</button>\` : ''}\${stati.map((s) => \`<button type="button" class="c-\${chiave(s)}" data-filtro-stato="\${s}" aria-pressed="\${filtro === s}"><i></i>\${dici(s)} <b>\${conta(s)}</b></button>\`).join('')}</div>\`
  const modo = \`<div class="modo-ufficio" role="group" aria-label="\${T.ufficio.howToShow}"><button type="button" data-ufficio-lista="" data-k="modo:mappa" aria-pressed="\${!vista.lista}">\${T.ufficio.map}</button><button type="button" data-ufficio-lista="1" data-k="modo:lista" aria-pressed="\${Boolean(vista.lista)}">\${T.ufficio.list}</button></div>\`
  if (vista.lista) {
    return \`\${filtri}\${modo}
    <div class="uffici">\${piene.map((p, i) => \`<fieldset class="stanza"><legend><span class="t">\${nn(i)} \${e(p.nome)}</span> <span>\${plurale(p.tutti, ...T.n.agent)}, \${plurale(p.schede.length, ...T.n.tab)}</span></legend><ul class="scrivanie">\${[...p.agenti].sort(ordine).map((a, j) => scrivania(a, ora, j, q)).join('')}</ul></fieldset>\`).join('') || \`<p class="niente">\${T.ufficio.noAgents}</p>\`}</div>
    \${comeSiLegge(\`\${T.ufficio.notes} \${T.ufficio.clickDesk}\`)}\`
  }
  const stanze = piene.map((p) => ({ nome: p.nome, schede: p.schede.length, agenti: p.agenti }))
  // Chi è appena uscito resta un attimo nella sua stanza, per andarsene con la sua animazione.
  for (const u of vista.partiti || []) {
    const stanza = stanze.find((x) => x.nome === u.progetto)
    if (stanza && !stanza.agenti.some((a) => a.chiave === u.chiave)) stanza.agenti.push({ ...u, esce: true })
  }
  if (!stanze.length) return \`\${filtri}\${modo}<p class="niente">\${T.ufficio.noAgents}</p>\`
  const scelto = vista.scelto ? stanze.flatMap((x) => x.agenti.map((a) => ({ a, stanza: x.nome }))).find((x) => x.a.chiave === vista.scelto && !x.a.esce) : null
  const dati = { q, ora, entrati: vista.entrati || [], scelto: scelto ? scelto.a.chiave : '' }
  return \`\${filtri}\${modo}
    <figure class="mappa">\${mappa(stanze, false, dati)}\${mappa(stanze, true, dati)}</figure>
    <div class="legenda mappa-legenda">
      <span class="c-lavoro"><i class="pip-l"></i>\${T.ufficio.legend.working}</span>
      <span class="c-aspetta"><i class="pip-l"></i>\${T.ufficio.legend.waiting}</span>
      <span class="c-errore"><i class="pip-l"></i>\${T.ufficio.legend.error}</span>
      <span class="c-quieto"><i class="pip-l vuoto"></i>\${T.ufficio.legend.couch}</span>
      <span class="c-lavoro"><i class="pip-l tondo"></i>\${T.diagramma.legend.subAgent}</span>
      <span class="c-lavoro"><i class="filo spesso"></i>\${T.ufficio.legend.messages}</span>
    </div>
    \${scelto ? schedaAgente(scelto.a, scelto.stanza, dati) : \`<p class="come muto">\${T.ufficio.clickAvatar}</p>\`}
    \${comeSiLegge(\`\${T.ufficio.mapHelp} \${T.ufficio.notes}\`)}\`
}

// ---------- Office: la mappa dall'alto ----------
// Disegno originale, a mano, nello stile del pannello: stanze a bordo sottile col cartellino, pavimento a
// puntini, scrivanie e divano fatti di rettangoli. Tutto SVG, in due tagli come il diagramma.
/** Chi è un agente da un quadro all'altro: la sessione, e per un sub-agente anche il suo id. */
const chiaveAgente = (a, progetto) => (a.bot ? \`bot:\${progetto}/\${a.nome}\` : a.terminale || \`\${progetto}/\${a.nome}\`)
const SVEGLIO = (a) => a.stato === 'al lavoro' || a.stato === 'aspetta te' || a.stato === 'errore'
/** Un posto alla scrivania e uno sul divano. */
const POSTO = { w: 50, h: 58, lato: 26 }, DIVANO = { w: 21, lato: 17 }

/**
 * Dove sta ogni cosa: le stanze in colonne (due nel pannello stretto, quattro in quello largo), ognuna
 * nella colonna più corta; dentro, in alto le scrivanie di chi è sveglio (lavora, aspetta, è in errore) e
 * in basso il divano di chi è fermo o ha finito. Funzione pura: serve anche alle prove.
 */
function pianta(stanze, largo) {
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
  const tasti = p.seduto && k === 'lavoro' ? [0, 1, 2].map((i) => \`<i class="batte-v b\${i}" data-g="x:\${r(cx - 6 + i * 5)} y:\${r(y - 8.5)}"></i>\`).join('') : ''
  const nuvola = k === 'aspetta' ? \`<i class="nuvola-v" data-g="x:\${r(x + s - 5)} y:\${r(y - 9)}">?</i>\` : ''
  const sub = a.subAttivi ? Array.from({ length: Math.min(a.subAttivi, 3) }, (_, i) => \`<i class="sub-v" data-g="x:\${r(x - 7.8)} y:\${r(y + 1.2 + i * 8)}"></i>\`).join('') : ''
  return tasti + nuvola + sub
}
/** Un avatar: l'icona della sessione (o il volto dal nome, per un sub-agente) in un riquadro con l'anello del colore di stato. */
function avatar(p, stanza, id, dati) {
  const { a, x, y, lato: s } = p
  const k = chiave(a.stato), viva = SVEGLIO(a)
  const faccia = a.bot
    ? ritrattoSvg(a.nome, x, y, s)
    : \`<svg class="volto" x="\${x}" y="\${y}" width="\${s}" height="\${s}" viewBox="-3 -3 34 34" aria-hidden="true">\${voltoDalNome(a.nome)}</svg>\`
  const cx = x + s / 2
  // Chi lavora ha la scrivania davanti: il piano, lo schermo e tre tasti che battono.
  const tavolo = p.seduto ? \`<rect class="tavolo" x="\${cx - 17}" y="\${y - 13}" width="34" height="9"/><rect class="schermo" x="\${cx - 7}" y="\${y - 14.5}" width="14" height="3"/>\${k === 'lavoro' ? [0, 1, 2].map((i) => \`<rect class="batte b\${i}" x="\${cx - 6 + i * 5}" y="\${y - 8.5}" width="2.5" height="2.5"/>\`).join('') : ''}\` : ''
  const nuvola = k === 'aspetta' || k === 'errore' ? \`<g class="nuvola"><rect x="\${x + s - 5}" y="\${y - 9}" width="12" height="12"/><text x="\${x + s + 1}" y="\${y + 0.6}" text-anchor="middle">\${k === 'aspetta' ? '?' : '!'}</text></g>\` : ''
  const sub = a.subAttivi ? \`<g class="subs">\${Array.from({ length: Math.min(a.subAttivi, 3) }, (_, i) => \`<circle cx="\${x - 5}" cy="\${y + 4 + i * 8}" r="2.8"/>\`).join('')}\${a.subAttivi > 3 ? \`<text x="\${x - 5}" y="\${y + 33}" text-anchor="middle">+\${a.subAttivi - 3}</text>\` : ''}</g>\` : ''
  const nome = p.seduto ? \`<text class="chi" x="\${cx}" y="\${y + s + 10}" text-anchor="middle">\${e(tronca(a.nome, 9))}</text>\` : ''
  const tipo = a.bot ? T.bot.tag : a.agente || T.ufficio.agent
  const dice = [\`\${a.nome} · \${tipo}\`, a.esce ? T.figlio.gone : daQuanto(a, dati.ora), a.stato === 'aspetta te' && a.domanda ? a.domanda : a.dettaglio, a.padre ? T.ufficio.of(a.padre) : '', a.subAttivi ? plurale(a.subAttivi, ...T.n.subAgentWorking) : '', a.esce ? '' : T.hover.itsCard]
  const mossa = mossaDi(a, dati)
  const presa = \`<rect class="presa" x="\${x - 3}" y="\${y - (p.seduto ? 15 : 2)}" width="\${s + 6}" height="\${s + (p.seduto ? 28 : 4)}"/>\`
  const cosaApre = \` data-scegli="\${e(a.chiave)}"\${premibile('av:' + a.chiave, T.ufficio.avatarAria(a.nome, tipo, dici(a.stato, a.statoParola), stanza.nome))}\`
  return \`<g class="avatar c-\${k}\${viva ? ' viva' : ' quieta'}\${mossa}\${dati.scelto === a.chiave ? ' scelto' : ''}"\${a.esce ? ' aria-hidden="true"' : cosaApre}\${info(dice)}>\${tavolo}<rect class="sfondo" x="\${x}" y="\${y}" width="\${s}" height="\${s}"/>\${faccia}<rect class="anello" x="\${x}" y="\${y}" width="\${s}" height="\${s}"/>\${nuvola}\${sub}\${nome}\${presa}</g>\`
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
      if (suo && lui && (figlio.stato === 'lavoro' || figlio.stato === 'aspetta')) fili.push([suo, lui, figlio.stato === 'aspetta' ? 'aspetta' : 'vivo', \`\${b.nome} → \${figlio.nome}\`, \`\${TIPO_FIGLIO[figlio.tipo] || T.ufficio.agent} \${STATO_FIGLIO[figlio.stato]}\`])
    }
  }
  const impulsi = fili.map(([da, a, tono, chi, cosa]) => {
    const d = \`M\${da[0]} \${da[1]} L\${a[0]} \${a[1]}\`
    return \`<g class="impulso \${tono}"\${info(chi, cosa)} aria-hidden="true"><path class="scia" d="\${d}"/></g>\`
  }).join('')
  // La luce che percorre la scia sta in uno strato HTML sopra la mappa (la muove il compositore, e l'SVG non si
  // ridisegna): parte e arriva al bordo dei due avatar, sotto i quali prima spariva.
  const luci = fili.map(([da, a, tono]) => {
    const l = Math.hypot(a[0] - da[0], a[1] - da[1]), bordo = Math.min(13, l / 4), r = (v) => Math.round(v * 10) / 10
    if (!l) return ''
    const x = da[0] + ((a[0] - da[0]) / l) * bordo, y = da[1] + ((a[1] - da[1]) / l) * bordo
    return \`<i class="pezzo impulso-v \${tono}" data-g="x:\${r(x)} y:\${r(y)} l:\${r(l - 2 * bordo)} a:\${r((Math.atan2(a[1] - da[1], a[0] - da[0]) * 180) / Math.PI)}"><i class="punto"></i></i>\`
  }).join('')
  const stanza = (st, n) => {
    const porta = st.x + st.w / 2
    const divano = st.yDivano === null ? '' : \`<rect class="divano" x="\${st.x + 3}" y="\${st.yDivano - 1}" width="\${st.w - 6}" height="\${st.righeDivano * DIVANO.w + 3}"/>\`
    return \`<g class="stanza-m\${st.posti.some((p) => SVEGLIO(p.a)) ? ' viva' : ''}" data-stanza="\${e(st.nome)}"><rect class="muro" x="\${st.x}" y="\${st.y}" width="\${st.w}" height="\${st.h}"/><rect class="pavimento" x="\${st.x + 1}" y="\${st.y + 1}" width="\${st.w - 2}" height="\${st.h - 2}" fill="url(#pav-\${id})"/><path class="porta" d="M\${porta - 9} \${st.y + st.h} H\${porta + 9}"/>\${divano}<text class="nome-stanza" x="\${st.x + 6}" y="\${st.y + 13}">\${e(tronca(\`\${nn(n)} \${st.nome}\`, Math.floor((st.w - 30) / 6.9)))}</text><text class="conta-stanza" x="\${st.x + st.w - 6}" y="\${st.y + 13}" text-anchor="end">\${st.posti.filter((p) => !p.a.esce).length}</text></g>\`
  }
  const tutti = pi.stanze.flatMap((st) => st.posti.map((p) => avatar(p, st, id, dati)))
  const vivi = pi.stanze.flatMap((st) => st.posti.map((p) => avatarVivo(p, dati))).join('')
  const quanti = pi.stanze.reduce((n, st) => n + st.posti.filter((p) => !p.a.esce).length, 0)
  return \`<svg class="\${largo ? 'largo' : 'stretto'}" viewBox="0 0 \${pi.W} \${pi.H}" role="group" aria-label="\${e(T.ufficio.mapAria(plurale(pi.stanze.length, ...T.n.room), plurale(quanti, ...T.n.agent)))}"><defs><pattern id="pav-\${id}" width="8" height="8" patternUnits="userSpaceOnUse"><rect class="punto-p" x="3.5" y="3.5" width="1" height="1"/></pattern></defs>\${pi.stanze.map(stanza).join('')}\${impulsi}\${tutti.join('')}</svg><div class="strato sopra \${largo ? 'largo' : 'stretto'}" data-g="w:\${pi.W}" aria-hidden="true">\${luci}\${vivi}</div>\`
}

/** La scheda dell'avatar scelto: chi è, cosa sta facendo, e il tasto che apre la sua sessione. */
function schedaAgente(a, stanza, dati) {
  const k = chiave(a.stato)
  const bot = a.bot ? dati.q.bot.find((b) => b.id === a.sessione) : null
  const fa = a.stato === 'aspetta te' && a.domanda ? a.domanda : a.dettaglio
  const tipo = cheCosa(a, dati.q)
  const figli = bot && (bot.figli || []).length ? \`<p class="muto">\${T.hover.startedAgents(plurale(bot.figli.length, ...T.n.agent), contaFigli(bot.figli).parole)}</p>\` : ''
  const altro = a.padre ? [T.ufficio.of(a.padre)] : []
  const va = a.sessione ? \`<button type="button" class="tasto"\${azApri({ sessione: a.sessione })}>\${T.ufficio.openChat} ›</button>\` : ''
  return \`<aside class="scheda-agente box c-\${k}\${SVEGLIO(a) ? ' acceso' : ''}" id="scheda-agente" aria-label="\${e(a.nome)}"><span class="tag">\${e(tipo)} · \${e(stanza)}</span><button type="button" class="chiudi" data-scegli="" data-k="scheda:chiudi" aria-label="\${T.ufficio.closeCard}" title="\${T.ufficio.close}">✕</button>
    <div class="chi">\${ritratto({ nome: a.nome, bot: a.bot, ico: a.nome, ...cartDi(a, dati.q) })}<div><div class="nome taglia">\${e(a.nome)}</div><div class="s c-\${k}">\${segno(k)} \${e(daQuanto(a, dati.ora))}</div>\${fa ? \`<div class="fa">\${e(fa)}</div>\` : \`<div class="fa muto">\${T.ufficio.nothingToReport}</div>\`}</div></div>
    \${figli}\${altro.length ? \`<p class="meta">\${altro.map((t) => \`<span>\${e(t)}</span>\`).join('')}</p>\` : ''}
    <p class="azioni">\${va}</p></aside>\`
}
__exports.MARCHI = MARCHI
__exports.e = e
__exports.durata = durata
__exports.fa = fa
__exports.oraDi = oraDi
__exports.giornoOra = giornoOra
__exports.chiave = chiave
__exports.dici = dici
__exports.plurale = plurale
__exports.comeSiLegge = comeSiLegge
__exports.azApri = azApri
__exports.info = info
__exports.chatDi = chatDi
__exports.versoAgente = versoAgente
__exports.fonti = fonti
__exports.FORNITORI = FORNITORI
__exports.fornitoreDi = fornitoreDi
__exports.conLoghi = conLoghi
__exports.marchio = marchio
__exports.gruppiTabellone = gruppiTabellone
__exports.contiTabellone = contiTabellone
__exports.tabellone = tabellone
__exports.piede = piede
__exports.schede = schede
__exports.disegnoDalNome = disegnoDalNome
__exports.chiaveIcona = chiaveIcona
__exports.icona = icona
__exports.voltoDalNome = voltoDalNome
__exports.ritratto = ritratto
__exports.gettoni = gettoni
__exports.flusso = flusso
__exports.passoDi = passoDi
__exports.spezza = spezza
__exports.contaFigli = contaFigli
__exports.diagramma = diagramma
__exports.scadenzaUmana = scadenzaUmana
__exports.chiaveScelta = chiaveScelta
__exports.corsie = corsie
__exports.coda = coda
__exports.codaInBreve = codaInBreve
__exports.tabelle = tabelle
__exports.panoramica = panoramica
__exports.TIPI = TIPI
__exports.flussi = flussi
__exports.ufficio = ufficio
__exports.chiaveAgente = chiaveAgente
__exports.pianta = pianta
}
__regiaModules["regia.js"] = function (__exports) {
// La colla del pannello: riceve il quadro da PromptOps, lo ridisegna quando cambia e inoltra i clic.
// Tutto l'HTML viene da viste.js. Il pannello vive in un iframe senza rete e senza storage: parla solo con
// PromptOps, con postMessage, nei quattro messaggi del contratto (docs/plugins/html-panel-contract.md).
const V = __regia("viste.js")
const { T } = __regia("testi.js")
const $ = (id) => document.getElementById(id)
const VISTE = { panoramica: V.panoramica, coda: V.coda, flussi: V.flussi, ufficio: V.ufficio }
/** Verso PromptOps: solo questi tipi, tutto il resto l'app lo ignora. */
const manda = (msg) => parent.postMessage(msg, '*')

// Fermo: lo chiede il sistema («riduci movimento», che PromptOps passa col quadro) oppure l'impostazione
// «Animations: off» del plugin, che arriva nel quadro. La classe \`fermo\` sulla pagina ferma tutto (regia.css).
const diSistema = matchMedia('(prefers-reduced-motion: reduce)').matches
let fermo = diSistema
function aspetto(q, tema, ridotto) {
  fermo = diSistema || Boolean(ridotto) || Boolean(q && q.fermo)
  document.documentElement.classList.toggle('fermo', fermo)
  document.documentElement.classList.toggle('light', tema === 'light')
}

let quadro = null
let vista = 'panoramica'
// \`aperte\`: le voci della coda con la domanda aperta (per uid), così un ridisegno non le richiude.
// Della coda: \`filtro\` («oggi», «decidere», «corso»), \`progetto\` (una corsia sola; undefined: tutte) e
// \`chiuse\`, le corsie richiuse, che restano nello storage del plugin tra una volta e l'altra.
// Dell'Office: \`lista\` (l'elenco di schede al posto della mappa) e \`scelto\` (l'avatar con la scheda aperta).
// Della coda anche \`esiti\`: le opzioni premute in questo pannello (copiate, sessione aperta), per V.chiaveScelta.
// Spariscono quando la domanda cambia o la voce esce dalla coda.
const scelte = { lista: false, scelto: '', tipo: '', tutti: false, stato: '', fornitore: '', aperte: [], filtro: '', progetto: undefined, chiuse: null, esiti: {} }
// L'elenco aperto sotto il tabellone: \`fisso\` l'ha aperto un clic (o un tocco), \`sopra\` il passaggio del mouse.
const tab = { fisso: '', sopra: '' }
const chiudiTab = () => { tab.fisso = ''; tab.sopra = '' }
// I sub-agenti appena nati, che hanno appena finito o che non ci sono più: per un attimo il diagramma li disegna
// con la loro animazione (viste.js: nasce, spegne, esce). Lo stesso per chi entra ed esce dalle stanze dell'Office.
const mosse = { nati: new Map(), spenti: new Map(), usciti: [], entrati: new Map(), partiti: [] }
const DURA_MOSSA = 1400
let timerMosse = 0
const ultimo = { vista: '', fonti: '', schede: '', piede: '', tabellone: '' }
// I numeri del tabellone all'ultimo disegno: quando uno cambia, per un attimo si accende.
const contiPrima = new Map()
let timerAvviso = 0
// A pagina nascosta (un'altra scheda, la finestra ridotta a icona, lo schermo spento) non si disegna: un quadro
// nuovo resta da parte, e al ritorno si disegna una volta.
let nascosta = document.visibilityState === 'hidden'

// L'HTML di ogni riquadro all'ultimo disegno, già letto dal browser: \`rattoppa\` lo confronta con quello nuovo.
const modelli = new Map()
function leggi(html) {
  const t = document.createElement('template')
  if (!t.content) return null
  t.innerHTML = html
  return t.content
}
/**
 * Porta i figli di \`vivo\` (nella pagina) da \`prima\` a \`dopo\`, due letture dello stesso riquadro: dove i due
 * modelli sono uguali il nodo vivo non si tocca (tiene quello che gli è stato messo dopo: le classi dei lampi,
 * un <details> aperto, un'animazione a metà); dove cambia un attributo o un testo si cambia quello; dove cambia
 * la forma si sostituisce il pezzo. Falso se \`vivo\` non ha più i figli di \`prima\`: chi chiama riscrive tutto.
 */
function rattoppa(vivo, prima, dopo) {
  const a = prima.childNodes, b = dopo.childNodes, v = vivo.childNodes
  if (v.length !== a.length || a.length !== b.length) return false
  for (let i = 0; i < a.length; i++) {
    const x = a[i], y = b[i], z = v[i]
    if (x.isEqualNode(y)) continue
    if (x.nodeName !== y.nodeName || z.nodeName !== x.nodeName) {
      vivo.replaceChild(document.importNode(y, true), z)
      continue
    }
    if (y.nodeType !== 1) {
      z.nodeValue = y.nodeValue
      continue
    }
    for (const { name, value } of y.attributes) if (x.getAttribute(name) !== value) z.setAttribute(name, value)
    for (const { name } of x.attributes) if (!y.hasAttribute(name)) z.removeAttribute(name)
    if (!rattoppa(z, x, y)) z.replaceChildren(...[...y.childNodes].map((n) => document.importNode(n, true)))
  }
  return true
}

function metti(el, html, chiave) {
  // Ridisegna solo se cambia: uno scorrimento o un fuoco non saltano a ogni giro.
  if (ultimo[chiave] === html) return
  ultimo[chiave] = html
  // Un ridisegno non deve far perdere il punto: restano lo scorrimento dei riquadri che si scorrono
  // e il fuoco della tastiera, ritrovati per chiave.
  const scorsi = [...el.querySelectorAll('[data-scorre]')].map((r) => [r.dataset.scorre, r.scrollTop])
  const fuoco = el.contains(document.activeElement) ? document.activeElement.dataset.k : ''
  // Si toccano solo i nodi cambiati: quelli uguali restano dove sono, con le loro animazioni in corso. Se il
  // riquadro non è più quello dell'ultimo disegno (o il browser non ha <template>), si riscrive per intero.
  const nuovo = leggi(html), vecchio = modelli.get(chiave)
  if (!nuovo || !vecchio || !rattoppa(el, vecchio, nuovo)) el.innerHTML = html
  if (nuovo) modelli.set(chiave, nuovo)
  else modelli.delete(chiave)
  for (const [nome, alto] of scorsi) for (const r of el.querySelectorAll('[data-scorre]')) if (r.dataset.scorre === nome) r.scrollTop = alto
  if (fuoco) [...el.querySelectorAll('[data-k]')].find((x) => x.dataset.k === fuoco && x.getClientRects().length)?.focus({ preventScroll: true })
  if (chiave === 'vista') nascondiFumetto()
  misura(el)
}

/**
 * Le misure che viste.js scrive in \`data-g\` («x:12 y:40 l:230») diventano variabili del CSS (--x, --y, --l)
 * sull'elemento: la pagina non ammette \`style=\` nell'HTML (style-src 'self'), ma da qui si può.
 * Servono ai fili accesi del diagramma e a quello che si muove sulla mappa dell'Office, strisce HTML messe e
 * girate dal CSS.
 */
const misurati = new WeakMap()
function misura(el) {
  for (const p of el.querySelectorAll('[data-g]')) {
    const g = p.dataset.g
    if (misurati.get(p) === g) continue
    misurati.set(p, g)
    for (const coppia of g.split(' ')) {
      const [nome, valore] = coppia.split(':')
      if (/^[a-z]+$/.test(nome) && /^-?[\\d.]+$/.test(valore)) p.style.setProperty('--' + nome, valore)
    }
  }
}

function disegna() {
  if (!quadro || nascosta) return
  const ora = Date.now()
  metti($('fonti'), V.fonti(quadro), 'fonti')
  metti(
    $('schede'),
    V.schede(quadro)
      .map(([id, nome, n, tono]) => \`<button role="tab" type="button" data-vista="\${id}" class="\${tono ? 'amb' : ''}" aria-selected="\${id === vista}">\${nome}<span class="conta">\${n}</span></button>\`)
      .join('<span class="p" aria-hidden="true">·</span>'),
    'schede'
  )
  metti($('scr'), V.piede(quadro), 'piede')
  metti($('tabellone'), V.tabellone(quadro, { vista, stato: scelte.stato, fornitore: scelte.fornitore, aperto: tab.sopra || tab.fisso }), 'tabellone')
  for (const el of $('tabellone').querySelectorAll('[data-conta]')) {
    const prima = contiPrima.get(el.dataset.conta)
    contiPrima.set(el.dataset.conta, el.textContent)
    // Il numero è cambiato: una piccola animazione (il CSS la spegne con «riduci movimento»).
    if (prima === undefined || prima === el.textContent || fermo) continue
    // Il nodo può essere quello di prima, con la classe dell'ultima volta: si toglie e si rimette, così riparte.
    el.classList.remove('sale', 'scende')
    void el.offsetWidth
    el.classList.add(Number(el.textContent) > Number(prima) ? 'sale' : 'scende')
  }
  metti($('vista'), VISTE[vista](quadro, ora, { ...scelte, chiuse: scelte.chiuse || [], nati: [...mosse.nati.keys()], spenti: [...mosse.spenti.keys()], usciti: mosse.usciti, entrati: [...mosse.entrati.keys()], partiti: mosse.partiti }), 'vista')
}

function avviso(testo) {
  const el = $('avviso')
  el.textContent = testo
  el.hidden = !testo
  clearTimeout(timerAvviso)
  if (testo) timerAvviso = setTimeout(() => avviso(''), 6000)
}

/** I sub-agenti delle sessioni in un quadro, per chiave. */
const figliIn = (q) => new Map((q?.bot ?? []).flatMap((b) => (b.figli ?? []).map((f) => [f.chiave, { ...f, bot: b.nome }])))
/** Gli agenti dell'Office in un quadro, per chiave, ognuno con la sua stanza. */
const agentiIn = (q) => new Map((q?.progetti ?? []).flatMap((p) => p.agenti.map((a) => [V.chiaveAgente(a, p.nome), { ...a, chiave: V.chiaveAgente(a, p.nome), progetto: p.nome }])))
/**
 * Tra un quadro e il successivo: chi è nato, chi ha appena finito, chi è sparito. Con «riduci movimento»
 * non si anima niente: i nodini compaiono e spariscono e basta. Al primo quadro nessuno «nasce».
 */
function muovi(prima, dopo) {
  if (fermo || !prima) return
  const c = Date.now() + DURA_MOSSA, vecchi = figliIn(prima), nuovi = figliIn(dopo)
  for (const [k, f] of nuovi) {
    const era = vecchi.get(k)
    if (!era) mosse.nati.set(k, c)
    else if (era.stato !== f.stato && (f.stato === 'finito' || f.stato === 'fermo')) mosse.spenti.set(k, c)
  }
  for (const [k, f] of vecchi) if (!nuovi.has(k)) mosse.usciti.push({ ...f, fino: c })
  mosse.usciti = mosse.usciti.filter((u) => !nuovi.has(u.chiave)).slice(-24)
  // Lo stesso per gli agenti nelle stanze dell'Office: chi arriva entra, chi non c'è più esce.
  const erano = agentiIn(prima), sono = agentiIn(dopo)
  for (const k of sono.keys()) if (!erano.has(k)) mosse.entrati.set(k, c)
  for (const [k, a] of erano) if (!sono.has(k)) mosse.partiti.push({ ...a, fino: c })
  mosse.partiti = mosse.partiti.filter((u) => !sono.has(u.chiave)).slice(-24)
  if (!mosse.nati.size && !mosse.spenti.size && !mosse.usciti.length && !mosse.entrati.size && !mosse.partiti.length) return
  clearTimeout(timerMosse)
  timerMosse = setTimeout(posa, DURA_MOSSA + 50)
}
/** Finita l'animazione, nodini e avatar tornano fermi e quelli spariti se ne vanno. */
function posa() {
  const ora = Date.now()
  for (const m of [mosse.nati, mosse.spenti, mosse.entrati]) for (const [k, fino] of m) if (fino <= ora) m.delete(k)
  mosse.usciti = mosse.usciti.filter((u) => u.fino > ora)
  mosse.partiti = mosse.partiti.filter((u) => u.fino > ora)
  disegna()
  if (mosse.nati.size || mosse.spenti.size || mosse.usciti.length || mosse.entrati.size || mosse.partiti.length) timerMosse = setTimeout(posa, 300)
}

/** Un quadro nuovo da PromptOps (al caricamento, a ogni cambio di sessioni o domande, dopo un evento). */
function ricevi(dati) {
  const q = dati.model
  if (!q || typeof q !== 'object' || !q.coda || !Array.isArray(q.bot)) return
  const prima = quadro
  quadro = q
  aspetto(q, dati.theme, dati.reducedMotion)
  // Le corsie richiuse l'ultima volta: le sa il plugin (sdk.storage). Valgono dal primo quadro in poi.
  if (scelte.chiuse === null) scelte.chiuse = Array.isArray(q.corsieChiuse) ? q.corsieChiuse.filter((p) => typeof p === 'string').slice(0, 60) : []
  muovi(prima, q)
  scelte.esiti = esitiVivi(scelte.esiti, q)
  disegna()
}

addEventListener('message', (evento) => {
  // Solo PromptOps, che è il genitore dell'iframe, parla al pannello.
  if (evento.source !== parent || !evento.data || evento.data.type !== 'promptops:model') return
  ricevi(evento.data)
})

// ---------- andare a una scheda: si scorre fin lì e la si evidenzia un attimo ----------
const spegni = new WeakMap()
function lampo(el) {
  clearTimeout(spegni.get(el))
  el.classList.remove('lampo')
  void el.offsetWidth
  el.classList.add('lampo')
  spegni.set(el, setTimeout(() => el.classList.remove('lampo'), 1800))
}

/** \`dove\` è «coda» (la vista Queue, da capo e senza filtri) oppure «bot:Nome» (la scheda della sessione nella Panoramica). */
function vai(dove) {
  if (dove === 'coda') {
    vista = 'coda'
    scelte.filtro = ''
    scelte.progetto = undefined
    disegna()
    scrollTo({ top: 0, behavior: fermo ? 'auto' : 'smooth' })
    const cima = $('decidi')
    if (!cima) return true
    lampo(cima)
    cima.focus({ preventScroll: true })
    return true
  }
  if (vista !== 'panoramica') {
    vista = 'panoramica'
    disegna()
  }
  const nome = dove.startsWith('bot:') ? dove.slice(4) : ''
  const scheda = [...document.querySelectorAll('[data-bot]')].find((x) => x.dataset.bot === nome)
  if (!scheda) return false
  // Sotto la testata che resta ferma in alto.
  const testa = document.querySelector('.testa')
  const sopra = (getComputedStyle(testa).position === 'sticky' ? testa.offsetHeight : 0) + 12
  scrollTo({ top: Math.max(0, scheda.getBoundingClientRect().top + scrollY - sopra), behavior: fermo ? 'auto' : 'smooth' })
  lampo(scheda)
  scheda.focus({ preventScroll: true })
  return true
}

/** PromptOps apre la sessione, se è una delle tue: il pannello manda solo il suo id. */
const apriSessione = (id) => {
  if (typeof id === 'string' && id) manda({ type: 'promptops:open-session', session: id })
}

/** Le scelte di questo pannello che valgono ancora: la voce aspetta ancora te, con la stessa domanda. */
function esitiVivi(esiti, q) {
  const vive = (q?.coda?.voci ?? []).filter((v) => v.stato === 'needs_you' && v.domanda?.evento).map((v) => \`\${v.uid}:\${v.domanda.evento}:\`)
  return Object.fromEntries(Object.entries(esiti).filter(([k]) => vive.some((t) => k.startsWith(t))))
}

/**
 * Un'opzione di una domanda della coda. Al pannello non tocca rispondere: chiede a PromptOps di copiare l'opzione,
 * aprire la sessione e dirlo («Copied: … — paste or pick it in the agent»). All'agente non arriva niente. Il
 * pannello segna la scelta sulla carta, come Regia per Orca quando nessun bot riceve le scelte.
 */
function scegli(d) {
  const voce = (quadro?.coda?.voci ?? []).find((v) => v.uid === d.scelta)
  const q = Number(d.q), o = Number(d.o)
  const quesito = voce && voce.domanda?.evento === d.evento ? voce.domanda.domande?.[q] : undefined
  const opzione = quesito && quesito.opzioni?.[o]
  if (!opzione) {
    // La domanda è cambiata tra il disegno e il clic: si ridisegna e non parte niente.
    avviso(T.pannello.questionChanged)
    disegna()
    return
  }
  manda({ type: 'promptops:choose', session: voce.sessione, questionId: quesito.id, option: String(opzione.valore || opzione.etichetta).slice(0, 300) })
  scelte.esiti = { ...scelte.esiti, [V.chiaveScelta(voce.uid, voce.domanda.evento, q)]: { o, stato: 'aperta' } }
  disegna()
}

document.addEventListener('click', (evento) => {
  const el = evento.target instanceof Element ? evento.target.closest('button, [data-apri], [data-vai], [data-vista], [data-scegli]') : null
  // Un clic fuori dal tabellone richiude il suo elenco; uno dentro (una riga, «show in Office») pure, dopo aver fatto il suo.
  const fuori = !(evento.target instanceof Element && evento.target.closest('#tabellone'))
  if ((tab.fisso || tab.sopra) && (fuori || (el && !('tab' in el.dataset)))) {
    chiudiTab()
    if (!el) disegna()
  }
  if (!el) return
  const d = el.dataset
  nascondiFumetto()
  if ('scelta' in d) {
    scegli(d)
  } else if ('tab' in d) {
    // Un numero del tabellone: il clic (o il tocco) apre e fissa l'elenco dei suoi agenti, un altro lo chiude.
    tab.fisso = tab.fisso === d.tab ? '' : d.tab
    tab.sopra = ''
    disegna()
  } else if (el.id === 'aggiorna') {
    // PromptOps ricalcola il quadro col plugin e lo rimanda.
    manda({ type: 'promptops:event', id: 'refresh', values: {} })
  } else if (d.vista) {
    vista = d.vista in VISTE ? d.vista : 'panoramica'
    // Dal diagramma si arriva all'Ufficio anche già filtrato su chi aspetta.
    if ('stato' in d) {
      scelte.stato = d.stato
      // Dal tabellone anche per fornitore; da ogni altro punto il filtro del fornitore si toglie.
      scelte.fornitore = d.fornitore || ''
    }
    disegna()
    scrollTo(0, 0)
  } else if (d.vai) {
    vai(d.vai)
  } else if ('scegli' in d) {
    // Un clic su un avatar apre la sua scheda sotto la mappa; un altro clic, o la ✕, la chiude.
    scelte.scelto = scelte.scelto === d.scegli ? '' : d.scegli
    disegna()
    if (scelte.scelto) $('scheda-agente')?.scrollIntoView({ block: 'nearest', behavior: fermo ? 'auto' : 'smooth' })
  } else if ('ufficioLista' in d) {
    scelte.lista = Boolean(d.ufficioLista)
    disegna()
  } else if ('filtroCoda' in d) {
    // «all» toglie anche il progetto; gli altri filtri si sommano alla corsia scelta.
    scelte.filtro = d.filtroCoda
    if (!d.filtroCoda) scelte.progetto = undefined
    disegna()
  } else if ('corsia' in d) {
    const chiuse = scelte.chiuse || []
    scelte.chiuse = chiuse.includes(d.corsia) ? chiuse.filter((p) => p !== d.corsia) : [...chiuse, d.corsia]
    disegna()
    // Le corsie richiuse si ricordano: le tiene il plugin, nel suo storage.
    manda({ type: 'promptops:event', id: 'lanes', values: { closed: scelte.chiuse.slice(0, 60) } })
  } else if (d.voce) {
    scelte.aperte = scelte.aperte.includes(d.voce) ? scelte.aperte.filter((u) => u !== d.voce) : [...scelte.aperte, d.voce]
    disegna()
  } else if ('filtroTipo' in d) {
    scelte.tipo = d.filtroTipo
    disegna()
  } else if ('tutti' in d) {
    scelte.tutti = Boolean(d.tutti)
    disegna()
  } else if ('filtroStato' in d) {
    scelte.stato = d.filtroStato
    disegna()
  } else if (d.apri) {
    apriSessione(d.apri)
  }
})

// Col mouse basta passare sopra un numero del tabellone; l'elenco resta finché il mouse è sul tabellone.
document.addEventListener('pointerover', (evento) => {
  if (evento.pointerType === 'touch') return
  const el = evento.target instanceof Element ? evento.target.closest('[data-tab]') : null
  if (!el || el.disabled || tab.sopra === el.dataset.tab) return
  tab.sopra = el.dataset.tab
  disegna()
})
$('tabellone').addEventListener('mouseleave', () => {
  if (!tab.sopra) return
  tab.sopra = ''
  disegna()
})

// Il filtro per progetto è un menu: una corsia sola, oppure tutte.
document.addEventListener('change', (evento) => {
  const el = evento.target instanceof HTMLSelectElement && 'filtroProgetto' in evento.target.dataset ? evento.target : null
  if (!el) return
  scelte.progetto = el.value === '·tutti' ? undefined : el.value
  disegna()
})

// Da tastiera: i nodi del diagramma non sono <button>, quindi Invio e Spazio li premono qui.
document.addEventListener('keydown', (evento) => {
  if (evento.key === 'Escape') {
    if (tab.fisso || tab.sopra) { chiudiTab(); disegna() }
    return nascondiFumetto()
  }
  if (evento.key !== 'Enter' && evento.key !== ' ') return
  const el = evento.target instanceof Element && evento.target.matches('[role="button"]:not(button)') ? evento.target : null
  if (!el) return
  evento.preventDefault()
  el.dispatchEvent(new MouseEvent('click', { bubbles: true }))
})

// ---------- il riquadro al passaggio del mouse (e col fuoco da tastiera) ----------
// Il testo è in data-info, una riga per riga: la prima fa da titolo. Si scrive con textContent.
const fumetto = document.createElement('div')
fumetto.className = 'fumetto'
fumetto.setAttribute('role', 'tooltip')
fumetto.hidden = true
document.body.append(fumetto)
let sotto = null

function nascondiFumetto() {
  sotto = null
  fumetto.hidden = true
}
function mettiFumetto(x, y, sopraDi = y) {
  const l = fumetto.offsetWidth, a = fumetto.offsetHeight
  const giu = y + 16 + a <= innerHeight - 4
  fumetto.style.left = Math.max(4, Math.min(x + 12, innerWidth - l - 4)) + 'px'
  fumetto.style.top = Math.max(4, giu ? y + 16 : sopraDi - a - 10) + 'px'
}
function mostraFumetto(el) {
  if (sotto === el) return
  sotto = el
  fumetto.replaceChildren(...el.dataset.info.split('\\n').map((riga, i) => {
    const r = document.createElement(i ? 'span' : 'b')
    r.textContent = riga
    if (riga.startsWith(T.click)) r.className = 'fa'
    return r
  }))
  fumetto.hidden = false
}
const conInfo = (bersaglio) => (bersaglio instanceof Element ? bersaglio.closest('[data-info]') : null)
document.addEventListener('pointermove', (evento) => {
  if (evento.pointerType === 'touch') return
  const el = conInfo(evento.target)
  if (!el) return void (sotto && !sotto.matches(':focus-visible') && nascondiFumetto())
  mostraFumetto(el)
  mettiFumetto(evento.clientX, evento.clientY)
})
document.addEventListener('pointerleave', nascondiFumetto)
document.addEventListener('focusin', (evento) => {
  const el = conInfo(evento.target)
  if (!el || !el.matches(':focus-visible')) return
  mostraFumetto(el)
  const r = el.getBoundingClientRect()
  mettiFumetto(r.left + r.width / 2 - fumetto.offsetWidth / 2 - 12, r.bottom - 8, r.top)
})
document.addEventListener('focusout', nascondiFumetto)
addEventListener('scroll', nascondiFumetto, { passive: true })

// L'orologio in fondo. Il segno di chi lavora che gira (/ - \\ |) lo fa il CSS (\`.gira\`), e con «riduci movimento»
// resta fermo.
const orologio = () => {
  $('orol').textContent = new Date().toTimeString().slice(0, 8)
}
// I due timer della pagina: l'orologio, e ogni mezzo minuto un ridisegno («da 4 min», «per 15 h» si aggiornano
// da soli, senza un quadro nuovo). Girano solo a pagina visibile.
let timer = []
function avviaTimer() {
  fermaTimer()
  timer = [setInterval(orologio, 1000), setInterval(disegna, 30_000)]
}
function fermaTimer() {
  for (const t of timer) clearInterval(t)
  timer = []
}
function cambiaVisibilita() {
  nascosta = document.visibilityState === 'hidden'
  document.documentElement.classList.toggle('nascosta', nascosta)
  if (nascosta) return fermaTimer()
  avviaTimer()
  orologio()
  disegna()
}
document.addEventListener('visibilitychange', cambiaVisibilita)
orologio()
if (!nascosta) avviaTimer()
document.documentElement.classList.toggle('nascosta', nascosta)

// Il pannello si apre sempre sulla Panoramica: il diagramma dei flussi è la prima cosa che si vede.
// PromptOps risponde a «ready» col primo quadro.
manda({ type: 'promptops:ready' })

}
__regia("regia.js")
})()
    </script>
  </body>
</html>
`;

  const PROVIDER_NAME = {
    'claude-code-cli': 'Claude Code', claude: 'Claude Code', codex: 'Codex', openai: 'Codex', 'gemini-cli': 'Gemini CLI', gemini: 'Gemini CLI',
    grok: 'Grok CLI', antigravity: 'Antigravity', copilot: 'Copilot', cursor: 'Cursor', hermes: 'Hermes', muse: 'Muse',
    zai: 'Z.AI', kimi: 'Kimi', opencode: 'OpenCode', kora: 'Kora',
  };
  // Titles written as "🔴 Project · what to do · ⏰ 24/12 17:00": the dot is the priority (P0…P3).
  const PRIORITY = { '🔴': 0, '🟠': 1, '🟡': 2, '⚪': 3 };
  const STATUS = ['working', 'waiting', 'error', 'idle', 'standby', 'off'];
  // PromptOps status → the panel's state keys (Italian, as in Regia for Orca).
  const STATO = { working: 'al lavoro', waiting: 'aspetta te', error: 'errore', idle: 'fermo', standby: 'fermo', off: 'fermo' };
  const FIGLIO = { working: 'lavoro', waiting: 'aspetta', error: 'errore', idle: 'fermo', standby: 'fermo', off: 'finito' };
  const MAX_NOTIFIED = 300;
  const MAX_CHANGES = 50;
  const MAX_LANES = 60;
  // The limits of the runtime (sessions:questions): longer ids are dropped, never cut.
  const MAX_ID = 200;
  const MAX_OPTIONS = 12;
  const MAX_QUESTIONS_PER_SESSION = 20;
  // The model must stay under the runtime's 1 MB: sub-agents shown per session, and a byte budget for the whole.
  const MAX_SUBS_SHOWN = 8;
  const MODEL_BUDGET = 900 * 1024;

  // What lives in memory for as long as PromptOps is open: the last snapshot seen and the status changes.
  const state = {
    notified: null, // Set of wait keys already announced (also in sdk.storage, so a restart does not repeat them)
    lanes: null, // the Queue lanes the user closed (sdk.storage 'lanes')
    seen: null, // key → { status, since } of every session and sub-agent in the last snapshot
    changes: [], // the last status changes, newest first: the Flows view
  };

  const str = (v, max) => (typeof v === 'string' ? v.slice(0, max) : '');
  /** An id as it is, or '' when it is missing or longer than the runtime allows. */
  const id = (v) => (typeof v === 'string' && v.length <= MAX_ID ? v : '');
  const providerName = (id) => PROVIDER_NAME[id] || str(id, 40) || 'agent';
  const plural = (n, one, many) => n + ' ' + (n === 1 ? one : many);

  // ---- Input: the snapshot and the questions, with only the fields used here and sane types ----

  function normalise(raw) {
    const ws = raw && typeof raw === 'object' ? raw : {};
    const statusOf = (s) => (STATUS.includes(s) ? s : 'idle');
    const folders = (Array.isArray(ws.folders) ? ws.folders : []).slice(0, 200).filter((f) => f && id(f.id)).map((f) => ({
      id: f.id, name: str(f.name, 80) || 'Folder',
    }));
    const workspaces = (Array.isArray(ws.workspaces) ? ws.workspaces : []).slice(0, 500).filter((w) => w && id(w.id)).map((w) => ({
      id: w.id, name: str(w.name, 80) || 'Workspace', folderId: id(w.folderId) || null,
    }));
    const seenIds = new Set();
    const sessions = (Array.isArray(ws.sessions) ? ws.sessions : []).slice(0, 500).filter((s) => s && id(s.id) && !seenIds.has(s.id) && seenIds.add(s.id)).map((s) => ({
      id: s.id, name: str(s.name, 120) || 'Session', provider: str(s.provider, 40),
      status: statusOf(s.status), standby: !!s.standby,
      workspaceId: id(s.workspaceId) || null, folderId: id(s.folderId) || null,
      pending: Math.max(0, Math.min(999, Number(s.pending) || 0)),
      agents: (Array.isArray(s.agents) ? s.agents : []).slice(0, 50).filter((a) => a && id(a.id)).map((a) => ({
        id: a.id, name: str(a.name, 80) || 'Agent', provider: str(a.provider, 40), status: statusOf(a.status), isMain: !!a.isMain,
      })),
    }));
    return { folders, workspaces, sessions, present: !!(raw && typeof raw === 'object') };
  }

  function normaliseQuestions(raw) {
    const perSession = new Map();
    return (Array.isArray(raw) ? raw : []).slice(0, 200).filter((x) => {
      if (!x || !id(x.sessionId) || !id(x.id)) return false;
      const n = (perSession.get(x.sessionId) || 0) + 1;
      perSession.set(x.sessionId, n);
      return n <= MAX_QUESTIONS_PER_SESSION;
    }).map((x) => ({
      id: x.id,
      sessionId: x.sessionId,
      agentId: id(x.agentId) || 'main',
      kind: x.kind === 'permission' ? 'permission' : 'question',
      header: str(x.header, 120),
      question: str(x.question, 1000),
      options: (Array.isArray(x.options) ? x.options : []).slice(0, MAX_OPTIONS).filter((o) => o && str(o.label, 300)).map((o) => ({ label: str(o.label, 300), description: str(o.description, 600) })),
      multiSelect: !!x.multiSelect,
      since: Number.isFinite(Date.parse(x.since)) ? Date.parse(x.since) : null,
    }));
  }

  /** Reads "🔴 Project · what to do · ⏰ 24/12 17:00". Any other title is kept as it is. */
  function parseTitle(name, enabled, now) {
    const plain = { priority: 3, dot: false, project: '', task: name, due: null, withTime: false };
    if (!enabled) return plain;
    // Emoji may come with the variation selector U+FE0F (⚪️, ⏰️): it changes nothing here.
    const clean = name.replace(/\uFE0F/g, '');
    const dot = Object.keys(PRIORITY).find((d) => clean.startsWith(d));
    if (!dot) return plain;
    const parts = clean.slice(dot.length).split('·').map((p) => p.trim()).filter(Boolean);
    let due = null;
    let withTime = false;
    const m = /^⏰\s*(\d{1,2})\/(\d{1,2})(?:\s+(\d{1,2}):(\d{2}))?$/.exec(parts[parts.length - 1] || '');
    if (m) {
      const [day, month, hour, minute] = [m[1], m[2], m[3], m[4]].map(Number);
      const today = new Date(now);
      const at = (year) => new Date(year, month - 1, day, m[3] ? hour : 23, m[3] ? minute : 59);
      let d = at(today.getFullYear());
      // A date more than half a year behind is next year's.
      if (d.getTime() < now - 182 * 864e5) d = at(today.getFullYear() + 1);
      // An impossible deadline (31/02, 25:99) is no deadline: the text stays in the task.
      const valid = month >= 1 && month <= 12 && d.getMonth() === month - 1 && d.getDate() === day && (!m[3] || (hour < 24 && minute < 60));
      if (valid) {
        parts.pop();
        due = d.getTime();
        withTime = !!m[3];
      }
    }
    return {
      priority: PRIORITY[dot],
      dot: true,
      project: parts.length > 1 ? parts[0] : '',
      task: (parts.length > 1 ? parts.slice(1).join(' · ') : parts[0]) || clean.slice(dot.length).trim() || name,
      due,
      withTime,
    };
  }

  async function settings(sdk) {
    let cfg = {};
    try { cfg = (sdk && sdk.config && (await sdk.config.get())) || {}; } catch (e) { /* no settings saved yet: defaults */ }
    return {
      titleFormat: cfg.titleFormat !== false,
      notifications: cfg.notifications !== false,
      animations: cfg.animations !== false,
      laneOrder: str(cfg.laneOrder, 600).split(',').map((s) => s.trim().toLowerCase()).filter(Boolean),
    };
  }

  /** The room (and Queue lane) of a session: its folder, else its workspace's folder, else its workspace. */
  function placeOf(snap, s) {
    const w = snap.workspaces.find((x) => x.id === s.workspaceId);
    const folderId = s.folderId || (w && w.folderId) || null;
    const f = folderId ? snap.folders.find((x) => x.id === folderId) : null;
    return { project: f ? f.name : w ? w.name : '', workspace: w ? w.name : '' };
  }

  /**
   * Every wait on you, one per agent: the main agent (a question, a permission, a waiting status or a pending
   * count: all the same wait) and each waiting sub-agent. The key does not change when a question appears or
   * goes while the agent keeps waiting, so the same wait never notifies twice.
   */
  function waitsOf(s, questions, names) {
    const name = (names && names.get(s.id)) || s.name;
    const own = questions.filter((q) => q.sessionId === s.id);
    const waits = new Map();
    const main = own.some((q) => q.agentId === 'main' || !s.agents.some((a) => a.id === q.agentId && !a.isMain)) || s.status === 'waiting' || s.agents.some((a) => a.isMain && a.status === 'waiting') || (s.pending > 0 && s.status !== 'standby');
    if (main) waits.set(s.id + '::main', { key: s.id + '::main', who: name });
    for (const a of s.agents) {
      if (a.isMain) continue;
      if (a.status === 'waiting' || own.some((q) => q.agentId === a.id)) waits.set(s.id + '::' + a.id, { key: s.id + '::' + a.id, who: a.name + ' (' + name + ')' });
    }
    return [...waits.values()];
  }

  /** Unique, short names for the sessions: the task when the title follows the format. */
  function displayNames(snap, cfg, now) {
    const taken = new Set();
    const names = new Map();
    for (const s of snap.sessions) {
      const t = parseTitle(s.name, cfg.titleFormat, now);
      const base = t.dot ? t.task : s.name;
      // «X», «X», «X 2»: the suffix is checked too, so no two sessions share a name.
      let name = base;
      for (let n = 2; taken.has(name.toLowerCase()); n++) name = base + ' ' + n;
      taken.add(name.toLowerCase());
      names.set(s.id, name);
    }
    return names;
  }

  // ---- Status changes and times: the Flows view, and «waiting for 4 min» ----

  const verb = { avviato: 'Started working', attesa: 'Waiting on you', finito: 'Finished, now idle', errore: 'Stopped on an error' };
  /**
   * Compares the snapshot with the previous one. For each session and sub-agent it remembers since when it has
   * been in its status (null: it was already so when Regia first saw it), and records the changes that matter:
   * started, waiting on you, done, error. At most MAX_CHANGES, in memory only.
   */
  function track(snap, questions, now, names) {
    const first = state.seen === null;
    const before = state.seen || new Map();
    const seen = new Map();
    const record = (key, status, entry) => {
      const was = before.get(key);
      const since = !was ? (first ? null : now) : was.status === status ? was.since : now;
      seen.set(key, { status, since });
      if (first || (was && was.status === status)) return since;
      // A session or sub-agent that appears already working counts as started; one that appears idle says nothing.
      const tipo = status === 'working' ? 'avviato' : status === 'waiting' ? 'attesa' : status === 'error' ? 'errore' : was && (was.status === 'working' || was.status === 'waiting') && (status === 'idle' || status === 'off') ? 'finito' : '';
      if (tipo) state.changes.unshift({ tipo, quando: now, sessione: entry.session, da: { nome: entry.who }, a: { nome: tipo === 'attesa' ? 'YOU' : entry.where }, oggetto: tipo === 'attesa' ? entry.header || '' : '', primaRiga: verb[tipo] + (tipo === 'attesa' && entry.question ? ': ' + entry.question : '') });
      return since;
    };
    for (const s of snap.sessions) {
      const waits = waitsOf(s, questions, names).length > 0;
      const status = waits ? 'waiting' : s.status;
      const q = questions.find((x) => x.sessionId === s.id);
      const where = placeOf(snap, s).project || 'PromptOps';
      const name = names.get(s.id) || s.name;
      record(s.id, status, { session: s.id, who: name, where, header: q ? q.header : '', question: q ? q.question : '' });
      for (const a of s.agents) if (!a.isMain) record(s.id + '::' + a.id, a.status, { session: s.id, who: a.name, where: name });
    }
    state.changes = state.changes.slice(0, MAX_CHANGES);
    state.seen = seen;
    return seen;
  }

  // ---- The model ----

  /** The «quadro» the panel draws. Pure apart from `state.seen`/`state.changes`, which `track` keeps. */
  function buildModel(snap, questions, cfg, now) {
    const nameOf = displayNames(snap, cfg, now);
    // Without a snapshot there is nothing to compare: no times and no changes, and the next one is the first.
    const seen = snap.present ? track(snap, questions, now, nameOf) : new Map();
    const since = (key) => { const x = seen.get(key); return x ? x.since : null; };
    const live = snap.sessions.filter((s) => s.status !== 'off');

    const voci = [];
    const bot = [];
    const rooms = new Map();
    let hiddenSubs = 0;
    live.forEach((s, i) => {
      const t = parseTitle(s.name, cfg.titleFormat, now);
      const place = placeOf(snap, s);
      const nome = nameOf.get(s.id);
      const own = questions.filter((q) => q.sessionId === s.id);
      const waits = waitsOf(s, questions, nameOf);
      const errorAgent = s.agents.some((a) => a.status === 'error');
      const busy = s.status === 'working' || s.agents.some((a) => a.status === 'working');
      const statoVoce = waits.length ? 'needs_you' : s.status === 'error' || errorAgent ? 'error' : busy ? 'in_progress' : s.status === 'standby' || s.standby ? 'standby' : 'idle';
      const allSubs = s.agents.filter((a) => !a.isMain);
      const waitingSub = allSubs.find((a) => a.status === 'waiting');
      // At most MAX_SUBS_SHOWN sub-agents per session, those that need you or work first; the rest is counted.
      const weight = { waiting: 0, error: 1, working: 2 };
      const subs = allSubs.map((a, j) => [a, j]).sort((x, y) => (weight[x[0].status] ?? 3) - (weight[y[0].status] ?? 3) || x[1] - y[1]).slice(0, MAX_SUBS_SHOWN).sort((x, y) => x[1] - y[1]).map(([a]) => a);
      hiddenSubs += allSubs.length - subs.length;

      // The question card: one entry per question, options as buttons; a permission has no options.
      let domanda = null;
      if (own.length) {
        domanda = {
          evento: own.map((q) => q.id).join('|').slice(0, 400),
          contesto: '',
          chiede: own[0].question,
          domande: own.map((q) => {
            const consigliata = q.options.findIndex((o) => /\(recommended\)\s*$/i.test(o.label));
            return {
              id: q.id,
              intestazione: q.header,
              chiede: q.question || (q.kind === 'permission' ? 'Permission requested' : 'Question'),
              opzioni: q.options.map((o) => ({ etichetta: o.label.replace(/\s*\(recommended\)\s*$/i, ''), valore: o.label, dettaglio: o.description })),
              consigliata: consigliata < 0 ? null : consigliata,
              multi: q.multiSelect,
            };
          }),
        };
      } else if (waits.length) {
        const contesto = waitingSub ? waitingSub.name + ' is waiting on you.' : s.pending > 0 ? plural(s.pending, 'question or permission is', 'questions or permissions are') + ' open in the session.' : '';
        domanda = contesto ? { evento: 'wait:' + s.id, contesto, chiede: '', domande: [] } : null;
      }
      const qSince = own.map((q) => q.since).filter(Boolean).sort((a, b) => a - b)[0] || null;
      const startOfDay = new Date(now).setHours(0, 0, 0, 0);
      const dueToday = t.due !== null && t.due < startOfDay + 864e5;
      const testo = t.dot ? (t.project && t.project.toLowerCase() !== place.project.toLowerCase() ? t.project + ' · ' + t.task : t.task) : s.name;
      voci.push({
        uid: s.id,
        sessione: s.id,
        numero: i + 1,
        titolo: s.name,
        stato: statoVoce,
        domanda,
        da: statoVoce === 'needs_you' ? qSince || since(s.id) : since(s.id),
        chi: [providerName(s.provider), place.workspace && place.workspace !== place.project ? place.workspace : ''].filter(Boolean).join(' · '),
        priorita: t.priority,
        conPallino: t.dot,
        progetto: place.project,
        testo,
        scadenza: t.due,
        conOra: t.withTime,
        nato: null,
        oggi: (t.dot && t.priority === 0) || dueToday,
        bot: nome,
      });

      const figli = subs.map((a) => ({
        chiave: s.id + ':' + a.id,
        nome: a.name,
        tipo: 'sub',
        stato: FIGLIO[a.status] || 'fermo',
        agente: providerName(a.provider || s.provider),
        da: since(s.id + '::' + a.id),
        apri: { sessione: s.id },
      }));
      const stato = waits.length ? 'aspetta te' : STATO[s.status];
      bot.push({
        id: s.id,
        nome,
        attese: own.length || waits.length,
        stato: s.status === 'error' ? 'errore' : stato,
        statoParola: s.status === 'standby' || s.standby ? 'in standby' : '',
        inPausa: s.status === 'standby' || s.standby,
        agente: providerName(s.provider),
        specialita: [place.project, place.workspace && place.workspace !== place.project ? place.workspace : ''].filter(Boolean).join(' · ') || 'No project',
        da: since(s.id),
        figli,
        altriSub: allSubs.length - subs.length,
        worker: subs.filter((a) => a.status === 'working' || a.status === 'waiting' || a.status === 'error').map((a) => ({ nome: a.name, agenti: [{ stato: STATO[a.status], da: since(s.id + '::' + a.id), terminale: s.id + ':' + a.id }] })),
      });

      // The Office: one room per folder (or workspace), an avatar per session and per sub-agent.
      const roomName = place.project || 'No project';
      if (!rooms.has(roomName)) rooms.set(roomName, { nome: roomName, schede: new Set(), agenti: [] });
      const room = rooms.get(roomName);
      if (place.workspace) room.schede.add(place.workspace);
      const q0 = own[0];
      room.agenti.push({
        nome, bot: true, sessione: s.id, stato, statoParola: s.status === 'standby' || s.standby ? 'in standby' : '',
        dettaglio: [t.dot && t.project ? t.project : '', place.workspace].filter(Boolean).join(' · '),
        domanda: q0 ? (q0.header ? q0.header + ': ' : '') + q0.question : waits.length && domanda ? domanda.contesto : '',
        da: stato === 'aspetta te' ? qSince || since(s.id) : since(s.id),
        agente: providerName(s.provider),
        subAttivi: allSubs.filter((a) => a.status === 'working').length,
      });
      for (const a of subs) {
        room.agenti.push({
          nome: a.name, bot: false, sessione: s.id, terminale: s.id + ':' + a.id, padre: nome,
          stato: s.status === 'off' ? 'finito' : STATO[a.status], statoParola: '',
          dettaglio: '', domanda: a.status === 'waiting' ? a.name + ' is waiting on you' : '',
          da: since(s.id + '::' + a.id),
          agente: providerName(a.provider || s.provider), subAttivi: 0,
        });
      }
    });

    // Lane order: the setting first, then alphabetical, «No project» last.
    const pos = (name) => { const i = cfg.laneOrder.indexOf(name.toLowerCase()); return i < 0 ? Infinity : i; };
    const byLane = (a, b) => pos(a) - pos(b) || (a === '' ? 1 : 0) - (b === '' ? 1 : 0) || a.localeCompare(b);
    const progettiCoda = [...new Set(voci.map((v) => v.progetto))].sort(byLane);
    const pesoStato = { needs_you: 0, error: 1, in_progress: 2, idle: 3, standby: 4 };
    voci.sort((a, b) => a.priorita - b.priorita || (a.scadenza ?? Infinity) - (b.scadenza ?? Infinity) || pesoStato[a.stato] - pesoStato[b.stato] || a.titolo.localeCompare(b.titolo));
    const decidi = voci.filter((v) => v.stato === 'needs_you').slice(0, 5).map((v) => v.uid);
    const progetti = [...rooms.values()].sort((a, b) => byLane(a.nome === 'No project' ? '' : a.nome, b.nome === 'No project' ? '' : b.nome)).map((r) => ({ nome: r.nome, schede: [...r.schede], agenti: r.agenti }));

    return {
      quando: now,
      fermo: !cfg.animations,
      loghiFornitori: true,
      corsieChiuse: state.lanes || [],
      fonti: { cli: { ok: snap.present, quando: now } },
      omessi: { sessioni: 0, subAgenti: hiddenSubs },
      coda: {
        bot: '',
        diTutti: true,
        presente: snap.present,
        voci,
        aspettano: voci.filter((v) => v.stato === 'needs_you').length,
        decidi,
        oggi: voci.filter((v) => v.oggi).length,
        inCorso: voci.filter((v) => v.stato === 'in_progress').length,
        progetti: progettiCoda,
      },
      bot,
      progetti,
      messaggi: state.changes.slice(),
    };
  }

  /** The size of a JSON text in UTF-8 bytes, as the runtime measures it. */
  function utf8Bytes(text) {
    let n = text.length;
    for (let i = 0; i < text.length; i++) {
      const c = text.charCodeAt(i);
      if (c > 0x7f) n += c > 0x7ff && (c < 0xd800 || c > 0xdfff) ? 2 : 1;
    }
    return n;
  }

  /**
   * Keeps the model under MODEL_BUDGET: drops whole sessions, the quietest first (standby, idle, in progress,
   * error, waiting; «Decide now» last), until it fits. `omessi.sessioni` tells the panel how many are left out.
   */
  function fit(m, budget = MODEL_BUDGET) {
    if (utf8Bytes(JSON.stringify(m)) <= budget) return m;
    const weight = { standby: 0, idle: 1, in_progress: 2, error: 3, needs_you: 4 };
    const decide = new Set(m.coda.decidi);
    const order = m.coda.voci.map((v, i) => [v, i]).sort((x, y) => (decide.has(x[0].uid) - decide.has(y[0].uid)) || weight[x[0].stato] - weight[y[0].stato] || y[1] - x[1]).map(([v]) => v.uid);
    const all = m;
    let out = m;
    let dropped = 0;
    while (dropped < order.length - 1 && utf8Bytes(JSON.stringify(out)) > budget) {
      dropped = Math.min(order.length - 1, dropped + Math.max(1, Math.ceil((order.length - dropped) * 0.1)));
      const gone = new Set(order.slice(0, dropped));
      const voci = all.coda.voci.filter((v) => !gone.has(v.uid));
      const lanes = new Set(voci.map((v) => v.progetto));
      out = {
        ...all,
        omessi: { ...all.omessi, sessioni: gone.size },
        bot: all.bot.filter((b) => !gone.has(b.id)),
        progetti: all.progetti.map((p) => ({ ...p, agenti: p.agenti.filter((a) => !gone.has(a.sessione)) })).filter((p) => p.agenti.length),
        messaggi: all.messaggi.filter((x) => !gone.has(x.sessione)),
        coda: { ...all.coda, voci, decidi: all.coda.decidi.filter((u) => !gone.has(u)), progetti: all.coda.progetti.filter((p) => lanes.has(p)) },
      };
    }
    return out;
  }

  // ---- Storage and toasts ----

  async function loadStorage(sdk) {
    if (state.notified && state.lanes) return;
    let notified = null;
    let lanes = null;
    try { notified = sdk && sdk.storage ? await sdk.storage.get('notified') : null; } catch (e) { /* first run */ }
    try { lanes = sdk && sdk.storage ? await sdk.storage.get('lanes') : null; } catch (e) { /* first run */ }
    if (!state.notified) state.notified = new Set(Array.isArray(notified) ? notified.filter((k) => typeof k === 'string').slice(-MAX_NOTIFIED) : []);
    if (!state.lanes) state.lanes = Array.isArray(lanes) ? lanes.filter((k) => typeof k === 'string').slice(0, MAX_LANES) : [];
  }

  /** One toast for each new wait. The same one is never repeated, even after a restart. */
  async function notifyNew(sdk, snap, questions, cfg) {
    if (!snap.present) return;
    const names = displayNames(snap, cfg, Date.now());
    const now = snap.sessions.filter((s) => s.status !== 'off').flatMap((s) => waitsOf(s, questions, names));
    const keys = new Set(now.map((w) => w.key));
    const fresh = now.filter((w) => !state.notified.has(w.key));
    // Forget the waits that are over, so a new question from the same agent notifies again.
    let changed = false;
    for (const k of [...state.notified]) if (!keys.has(k)) { state.notified.delete(k); changed = true; }
    for (const w of fresh) { state.notified.add(w.key); changed = true; }
    if (changed && sdk && sdk.storage) { try { await sdk.storage.set('notified', [...state.notified].slice(-MAX_NOTIFIED)); } catch (e) { /* keep it in memory */ } }
    if (!cfg.notifications || !fresh.length || !sdk || !sdk.notify) return;
    try { await sdk.notify.toast(fresh.length === 1 ? 'Regia: ' + fresh[0].who + ' is waiting on you' : 'Regia: ' + fresh.length + ' new things wait on you'); } catch (e) { /* toasts off */ }
  }

  // The last input, so an event without a snapshot (a click in the panel) still returns a full model.
  let last = { snap: normalise(null), questions: [] };

  async function model(sdk, input) {
    if (input && input.workspace) last = { ...last, snap: normalise(input.workspace) };
    if (input && Array.isArray(input.questions)) last = { ...last, questions: normaliseQuestions(input.questions) };
    const cfg = await settings(sdk);
    await loadStorage(sdk);
    await notifyNew(sdk, last.snap, last.questions, cfg);
    return fit(buildModel(last.snap, last.questions, cfg, Date.now()));
  }

  promptops.pages.register({
    async panel(pageId) {
      if (pageId !== PAGE) throw new Error('unknown page');
      return { html: PANEL_HTML };
    },

    async open(pageId, ctx, sdk) {
      if (pageId !== PAGE) throw new Error('unknown page');
      return model(sdk, ctx || {});
    },

    async event(pageId, ev, sdk) {
      if (pageId !== PAGE) throw new Error('unknown page');
      const id = ev && typeof ev.id === 'string' ? ev.id : '';
      const values = (ev && ev.values) || {};
      if (id === 'lanes' && Array.isArray(values.closed)) {
        await loadStorage(sdk);
        state.lanes = values.closed.filter((k) => typeof k === 'string').map((k) => k.slice(0, 120)).slice(0, MAX_LANES);
        try { if (sdk && sdk.storage) await sdk.storage.set('lanes', state.lanes); } catch (e) { /* keep it in memory */ }
      }
      // 'refresh' and anything else: recompute from the latest snapshot.
      return model(sdk, ev || {});
    },
  });
})();
