// Runs dist/plugin.js in a vm, as PromptOps does in its sandbox, against an invented snapshot with questions.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import { build, panelHtml } from '../tools/build.mjs';

const code = await readFile(new URL('../dist/plugin.js', import.meta.url), 'utf8');
const fixtures = JSON.parse(await readFile(new URL('../fixtures.json', import.meta.url), 'utf8'));
const NOW = Date.parse('2026-12-07T15:00:00.000Z');

/** A fresh plugin with a clock that the test moves. */
function load(config = fixtures.config) {
  let page = null;
  const toasts = [];
  const store = new Map();
  const clock = { now: NOW };
  class FakeDate extends Date {
    constructor(...a) { super(...(a.length ? a : [clock.now])); }
    static now() { return clock.now; }
  }
  vm.runInNewContext(code, { promptops: { pages: { register: (impl) => { page = impl; } } }, Date: FakeDate });
  const sdk = {
    config: { get: async () => config },
    storage: { get: async (k) => store.get(k) ?? null, set: async (k, v) => { store.set(k, JSON.parse(JSON.stringify(v))); } },
    notify: { toast: async (m) => { toasts.push(m); } },
  };
  return { page, sdk, toasts, store, clock };
}
const clone = (x) => JSON.parse(JSON.stringify(x));
const ctx = () => ({ workspace: clone(fixtures.workspace), questions: clone(fixtures.questions) });
const plain = (x) => JSON.parse(JSON.stringify(x));

test('dist/plugin.js is what src/ and panel/ build to', () => {
  assert.equal(code, build());
});

test('panel: the page is the built HTML, one file, nothing external', async () => {
  const { page } = load();
  const { html } = await page.panel('regia', {});
  assert.equal(html, panelHtml());
  assert.ok(html.length < 1.5 * 1024 * 1024);
  assert.doesNotMatch(html, /https?:\/\//i, 'no http(s) URL');
  for (const bad of [/\bfetch\s*\(/, /XMLHttpRequest/, /localStorage/, /sessionStorage/, /indexedDB/, /\beval\s*\(/, /new Function\b/, /WebSocket/, /document\.cookie/, /window\.top/]) assert.doesNotMatch(html, bad);
  assert.doesNotMatch(html, /<(link|iframe|object|embed)\b/i);
  assert.doesNotMatch(html, /<script[^>]+src=/i);
  assert.doesNotMatch(html, /\bsrc="(?!data:|\$\{m\.dati\})/, 'images only from data: URLs');
  for (const line of code.split('\n')) assert.ok(line.length <= 1500, 'no minified line');
});

test('model: scoreboard, sessions, queue and office from the snapshot', async () => {
  const { page, sdk } = load();
  const m = plain(await page.open('regia', ctx(), sdk));
  assert.ok(JSON.stringify(m).length < 256 * 1024);
  // The stopped session is not there; the others keep their short names.
  assert.deepEqual(m.bot.map((b) => b.nome).sort(), ['Blog migration', 'Checkout with coupons', 'Dark mode icons', 'Landing page copy', 'Pricing table', 'Push notifications', 'Refund emails', 'Scratch', 'Stripe webhook retries']);
  const office = m.progetti.flatMap((p) => p.agenti);
  assert.equal(office.length, 14);
  assert.equal(office.filter((a) => a.stato === 'al lavoro').length, 5);
  assert.equal(office.filter((a) => a.stato === 'aspetta te').length, 5);
  assert.equal(office.filter((a) => a.stato === 'errore').length, 1);
  // Rooms by folder, in the lane order of the settings; a session with no folder sits in its workspace's room.
  assert.deepEqual(m.progetti.map((p) => p.nome), ['Shop', 'Website', 'lab', 'Mobile']);
  assert.deepEqual(m.coda.progetti, ['Shop', 'Website', 'lab', 'Mobile']);
  assert.equal(m.coda.aspettano, 4);
  assert.equal(m.coda.inCorso, 2);
  assert.equal(m.coda.oggi, 1);
  // Decide now: priority first, then the deadline.
  assert.deepEqual(m.coda.decidi, ['s1', 's7', 's6', 's3']);
  const s1 = m.coda.voci.find((v) => v.uid === 's1');
  assert.equal(s1.progetto, 'Shop');
  assert.equal(s1.testo, 'Checkout with coupons');
  assert.equal(s1.priorita, 0);
  assert.equal(s1.conOra, true);
  assert.equal(new Date(s1.scadenza).getHours(), 17);
  assert.equal(s1.da, Date.parse('2026-12-07T14:48:00.000Z'), 'waiting since the question was asked');
  const standby = m.bot.find((b) => b.id === 's4');
  assert.equal(standby.inPausa, true);
  assert.equal(m.coda.voci.find((v) => v.uid === 's4').stato, 'standby');
  // Sub-agents hang under their session; the busy ones are its workers in the diagram.
  const icons = m.bot.find((b) => b.id === 's8');
  assert.deepEqual(icons.figli.map((f) => [f.nome, f.stato]), [['Sprites', 'lavoro'], ['Review', 'fermo']]);
  assert.deepEqual(icons.worker.map((w) => w.nome), ['Sprites']);
  assert.equal(m.fermo, false);
});

test('questions: options as buttons, "(Recommended)" read from the label, permissions and silent waits as cards', async () => {
  const { page, sdk } = load();
  const m = plain(await page.open('regia', ctx(), sdk));
  const voce = (id) => m.coda.voci.find((v) => v.uid === id);
  const q1 = voce('s1').domanda.domande[0];
  assert.equal(q1.id, 'q-s1-1');
  assert.equal(q1.intestazione, 'Coupons');
  assert.equal(q1.consigliata, 0);
  assert.equal(q1.opzioni[0].etichetta, 'The best discount wins');
  assert.equal(q1.opzioni[0].valore, 'The best discount wins (Recommended)', 'choose sends the exact label');
  assert.equal(q1.opzioni.length, 3);
  // Two questions of the same session, one of them multi-select, no recommended option.
  const s7 = voce('s7').domanda.domande;
  assert.equal(s7.length, 2);
  assert.equal(s7[1].multi, true);
  assert.equal(s7[1].consigliata, null);
  // A permission: no options, only the tool.
  const perm = voce('s6').domanda.domande[0];
  assert.equal(perm.chiede, 'Permission to use Bash');
  assert.deepEqual(perm.opzioni, []);
  // A sub-agent that waits without a written question: a card that says who.
  assert.deepEqual(voce('s3').domanda.domande, []);
  assert.match(voce('s3').domanda.contesto, /Translator is waiting on you/);
  // Without sessions:questions the waits are still there, from the snapshot.
  const bare = load();
  const m2 = plain(await bare.page.open('regia', { workspace: clone(fixtures.workspace) }, bare.sdk));
  assert.equal(m2.coda.aspettano, 4);
  assert.match(m2.coda.voci.find((v) => v.uid === 's7').domanda.contesto, /2 questions or permissions are open/);
});

test('notifications: one per new wait, never repeated, again after the wait ends', async () => {
  const { page, sdk, toasts, store } = load();
  await page.open('regia', ctx(), sdk);
  // One per waiting agent: the main agents of s1, s6 and s7 (two questions, one wait), the sub-agent of s3.
  assert.deepEqual(toasts, ['Regia: 4 new things wait on you']);
  await page.open('regia', ctx(), sdk);
  assert.equal(toasts.length, 1, 'same waits, no new toast');
  // A restart keeps what was already announced.
  const again = load();
  again.store.set('notified', store.get('notified'));
  await again.page.open('regia', ctx(), again.sdk);
  assert.equal(again.toasts.length, 0);
  // The question of s1 is answered, then asked again: one toast, with the short name.
  const answered = ctx();
  answered.questions = answered.questions.filter((q) => q.sessionId !== 's1');
  answered.workspace.sessions.find((s) => s.id === 's1').status = 'working';
  answered.workspace.sessions.find((s) => s.id === 's1').pending = 0;
  answered.workspace.sessions.find((s) => s.id === 's1').agents[0].status = 'working';
  await page.open('regia', answered, sdk);
  await page.open('regia', ctx(), sdk);
  assert.deepEqual(toasts.slice(1), ['Regia: Checkout with coupons is waiting on you']);
  // The setting turns toasts off.
  const quiet = load({ ...fixtures.config, notifications: false });
  await quiet.page.open('regia', ctx(), quiet.sdk);
  assert.equal(quiet.toasts.length, 0);
});

test('flows: status changes between snapshots, newest first, at most 50, with times', async () => {
  const { page, sdk, clock } = load();
  const before = ctx();
  for (const s of before.workspace.sessions) { s.status = 'idle'; s.pending = 0; for (const a of s.agents) a.status = 'idle'; }
  before.questions = [];
  const m0 = plain(await page.open('regia', before, sdk));
  assert.equal(m0.messaggi.length, 0, 'the first snapshot is the starting point');
  assert.equal(m0.bot[0].da, null, 'nobody knows since when');
  clock.now += 10 * 60000;
  const m1 = plain(await page.open('regia', ctx(), sdk));
  const tipi = (t) => m1.messaggi.filter((x) => x.tipo === t);
  assert.ok(tipi('avviato').length >= 3);
  assert.equal(tipi('errore').length, 1);
  const wait = m1.messaggi.find((x) => x.tipo === 'attesa' && x.sessione === 's1');
  assert.equal(wait.da.nome, 'Checkout with coupons');
  assert.equal(wait.a.nome, 'YOU');
  assert.equal(wait.oggetto, 'Coupons');
  assert.match(wait.primaRiga, /^Waiting on you: When a coupon/);
  assert.equal(wait.quando, clock.now);
  // Working → idle is «done»; the time counts from the change.
  clock.now += 5 * 60000;
  const after = ctx();
  const s2 = after.workspace.sessions.find((s) => s.id === 's2');
  s2.status = 'idle';
  for (const a of s2.agents) a.status = 'idle';
  const m2 = plain(await page.open('regia', after, sdk));
  assert.equal(m2.messaggi[0].tipo, 'finito');
  assert.equal(m2.bot.find((b) => b.id === 's2').da, clock.now);
  assert.equal(m2.bot.find((b) => b.id === 's8').da, clock.now - 5 * 60000);
  // Never more than 50.
  for (let i = 0; i < 40; i++) {
    clock.now += 1000;
    await page.open('regia', i % 2 ? ctx() : before, sdk);
  }
  const m3 = plain(await page.open('regia', ctx(), sdk));
  assert.equal(m3.messaggi.length, 50);
  assert.ok(m3.messaggi.every((x, i, all) => i === 0 || all[i - 1].quando >= x.quando));
});

test('events: refresh recomputes, closed lanes are saved, settings reach the model', async () => {
  const { page, sdk, store } = load({ ...fixtures.config, animations: false, titleFormat: false });
  const m = plain(await page.open('regia', ctx(), sdk));
  assert.equal(m.fermo, true, 'animations off');
  assert.equal(m.coda.voci.find((v) => v.uid === 's1').testo, '🔴 Shop · Checkout with coupons · ⏰ 07/12 17:00', 'titles as they are');
  const r = plain(await page.event('regia', { type: 'action', id: 'refresh', values: {} }, sdk));
  assert.equal(r.bot.length, 9, 'an event without a snapshot uses the last one');
  const l = plain(await page.event('regia', { type: 'action', id: 'lanes', values: { closed: ['Shop', 42, 'lab'] }, ...ctx() }, sdk));
  assert.deepEqual(l.corsieChiuse, ['Shop', 'lab']);
  assert.deepEqual(store.get('lanes'), ['Shop', 'lab']);
  const fresh = load();
  fresh.store.set('lanes', ['Mobile']);
  assert.deepEqual(plain(await fresh.page.open('regia', ctx(), fresh.sdk)).corsieChiuse, ['Mobile']);
  await assert.rejects(page.open('other', ctx(), sdk));
});

test('the views draw the model: every view renders, options carry only ids', async () => {
  const V = await import('../panel/viste.js');
  const { page, sdk } = load();
  const m = plain(await page.open('regia', ctx(), sdk));
  const vista = { chiuse: [], aperte: [], esiti: {} };
  for (const f of [V.panoramica, V.coda, V.flussi, V.ufficio]) assert.ok(f(m, NOW, vista).length > 1000);
  assert.ok(V.ufficio(m, NOW, { lista: true }).includes('data-apri="s1"'));
  const q = V.coda(m, NOW, vista);
  // Each option is a button with the session, the question event and two numbers; the label is only text.
  assert.match(q, /data-scelta="s1" data-evento="q-s1-1" data-q="0" data-o="0"/);
  assert.match(q, /<span class="consigliata">recommended<\/span>/);
  // Two recommended options (s1, s7), each drawn in «Decide now» and in its lane's folded detail.
  assert.equal((q.match(/class="consigliata"/g) || []).length, 4, 'only options that end with (Recommended)');
  assert.match(q, /Permission to use Bash/);
  assert.ok(V.panoramica(m, NOW, vista).includes('data-apri="s5"'));
});

// ---- Regressions from the independent review ----

const session = (id, over = {}) => ({ id, name: id.toUpperCase(), provider: 'claude-code-cli', status: 'idle', pending: 0, workspaceId: null, folderId: null, agents: [{ id: 'main', name: 'Main', isMain: true, status: 'idle' }], ...over });

test('review 1: one wait, one toast, whatever the source (status, question, pending)', async () => {
  const { page, sdk, toasts } = load();
  const waiting = session('s1', { name: 'Alpha', status: 'waiting', pending: 1, agents: [{ id: 'main', name: 'Main', isMain: true, status: 'waiting' }] });
  await page.open('regia', { workspace: { sessions: [session('s1', { name: 'Alpha', status: 'working' })] }, questions: [] }, sdk);
  await page.open('regia', { workspace: { sessions: [waiting] }, questions: [] }, sdk);
  assert.deepEqual(toasts, ['Regia: Alpha is waiting on you']);
  // The question shows up while the agent keeps waiting: the same wait.
  await page.open('regia', { workspace: { sessions: [waiting] }, questions: [{ id: 'q1', sessionId: 's1', kind: 'permission', question: 'Permission to use Bash', options: [] }] }, sdk);
  // The question goes, the snapshot still says waiting: still the same wait, no false toast.
  await page.open('regia', { workspace: { sessions: [waiting] }, questions: [] }, sdk);
  assert.equal(toasts.length, 1);
  // A waiting sub-agent is a wait of its own.
  const sub = { ...waiting, agents: [...waiting.agents, { id: 'x', name: 'Explorer', isMain: false, status: 'waiting' }] };
  await page.open('regia', { workspace: { sessions: [sub] }, questions: [] }, sdk);
  assert.deepEqual(toasts.slice(1), ['Regia: Explorer (Alpha) is waiting on you']);
});

test('review 2: the model stays under 1 MB and says what it left out', async () => {
  const V = await import('../panel/viste.js');
  const bytes = (m) => Buffer.byteLength(JSON.stringify(m), 'utf8');
  const big = (n, agents, questionsN) => {
    const sessions = Array.from({ length: n }, (_, i) => session('a1b2c3d4-e5f6-7890-abcd-' + String(i).padStart(12, '0'), {
      name: '🟡 Proj' + (i % 10) + ' · Fix the login redirect bug ' + i, status: ['working', 'idle', 'waiting'][i % 3], workspaceId: 'w' + (i % 30),
      agents: Array.from({ length: agents }, (_, j) => ({ id: j ? 'agent-' + j : 'main', name: j ? 'Explore subagent ' + j : 'Main', isMain: !j, status: 'working', provider: 'claude-code-cli' })),
    }));
    const questions = Array.from({ length: questionsN }, (_, k) => ({ id: 'toolu_' + k, sessionId: sessions[k * 3 + 2].id, header: 'Approach', question: 'Which approach? '.repeat(40), options: Array.from({ length: 12 }, (_, o) => ({ label: 'Option ' + o + ' '.padEnd(200, 'x'), description: 'D'.repeat(600) })), since: new Date(NOW).toISOString() }));
    return { workspace: { folders: [], workspaces: Array.from({ length: 30 }, (_, i) => ({ id: 'w' + i, name: 'repo-' + i, folderId: null })), sessions }, questions };
  };
  for (const [n, agents, q] of [[500, 3, 40], [500, 50, 0], [500, 3, 160]]) {
    const { page, sdk } = load();
    const m = plain(await page.open('regia', big(n, agents, q), sdk));
    assert.ok(bytes(m) < 900 * 1024 + 1, `${n}×${agents}+${q}: ${bytes(m)} bytes`);
    if (agents === 50) {
      assert.ok(m.bot.every((b) => b.figli.length <= 8));
      assert.equal(m.bot[0].altriSub, 41);
      assert.ok(m.omessi.subAgenti > 0);
    }
    if (q === 160) assert.ok(m.omessi.sessioni > 0, 'this one does not fit whole');
    if (m.omessi.sessioni) {
      // The quietest go first: every session that waits on you is still there, and the counts stay true.
      assert.equal(m.coda.aspettano, Math.floor((n + 0) / 3));
      assert.equal(m.coda.decidi.length, 5);
    }
    if (m.omessi.sessioni || m.omessi.subAgenti) assert.match(V.fonti(m), /left out/);
  }
  // A normal day leaves nothing out and says nothing.
  const { page, sdk } = load();
  const m = plain(await page.open('regia', ctx(), sdk));
  assert.deepEqual(m.omessi, { sessioni: 0, subAgenti: 0 });
  assert.equal(V.fonti(m), '');
});

test('review 3: multi-select marks only the last option clicked, which is what was copied', async () => {
  const V = await import('../panel/viste.js');
  const { page, sdk } = load();
  const m = plain(await page.open('regia', ctx(), sdk));
  const s7 = m.coda.voci.find((v) => v.uid === 's7');
  // regia.js stores one choice per question, without the option: A then B leaves only B.
  const code = await readFile(new URL('../panel/regia.js', import.meta.url), 'utf8');
  assert.match(code, /\[V\.chiaveScelta\(voce\.uid, voce\.domanda\.evento, q\)\]/);
  const esiti = { [V.chiaveScelta('s7', s7.domanda.evento, 1)]: { o: 1, stato: 'aperta' } };
  const html = V.coda(m, NOW, { chiuse: [], aperte: [], esiti });
  const decide = html.slice(html.indexOf('class="decidi"'), html.indexOf('class="vc-tutto"'));
  assert.equal((decide.match(/premuta/g) || []).length, 1);
  assert.equal((decide.match(/dopo-scelta/g) || []).length, 1);
  assert.match(decide, /Asked PromptOps to copy «Quarterly»/);
  assert.match(decide, /Each click here replaces what was copied/);
});

test('review 4: priority dots with U+FE0F, impossible deadlines, unique names, first open without a snapshot', async () => {
  const { page, sdk } = load();
  const m0 = plain(await page.open('regia', {}, sdk));
  assert.equal(m0.coda.presente, false);
  const ws = { sessions: [
    session('a', { name: '⚪️ Shop · Task one', status: 'working' }),
    session('b', { name: '🔴️ Shop · Task two · ⏰️ 31/02 25:99' }),
    session('c', { name: '🟠 Shop · Task three · ⏰ 08/12 9:30' }),
    session('d', { name: 'X' }), session('e', { name: 'X' }), session('f', { name: 'X 2' }),
  ] };
  const m = plain(await page.open('regia', { workspace: ws }, sdk));
  const voce = (id) => m.coda.voci.find((v) => v.uid === id);
  assert.deepEqual([voce('a').conPallino, voce('a').priorita, voce('a').testo, voce('a').progetto], [true, 3, 'Shop · Task one', ''], 'no folder: the project of the title stays in the text');
  assert.equal(voce('b').priorita, 0);
  assert.equal(voce('b').scadenza, null, '31/02 25:99 is no deadline');
  assert.match(voce('b').testo, /31\/02 25:99/);
  assert.equal(new Date(voce('c').scadenza).getHours(), 9);
  const names = m.bot.map((b) => b.nome);
  assert.equal(new Set(names.map((x) => x.toLowerCase())).size, names.length, names.join(', '));
  // The first snapshot after an open without one is the starting point: nothing «started», no times.
  assert.equal(m.messaggi.length, 0);
  assert.equal(m.bot.find((b) => b.id === 'a').da, null);
});

test('review 5: runtime limits: long ids dropped, 12 options, 20 questions per session', async () => {
  const { page, sdk } = load();
  const long = 'x'.repeat(201);
  const ws = { sessions: [session('s1', { status: 'waiting' }), session(long, { status: 'working' }), session('y'.repeat(200))] };
  const questions = [
    ...Array.from({ length: 25 }, (_, k) => ({ id: 'q' + k, sessionId: 's1', question: 'Q' + k, options: Array.from({ length: 15 }, (_, o) => ({ label: 'O' + o })) })),
    { id: long, sessionId: 's1', question: 'dropped' },
    { id: 'z', sessionId: long, question: 'dropped' },
  ];
  const m = plain(await page.open('regia', { workspace: ws, questions }, sdk));
  assert.deepEqual(m.bot.map((b) => b.id).sort(), ['s1', 'y'.repeat(200)]);
  const d = m.coda.voci.find((v) => v.uid === 's1').domanda.domande;
  assert.equal(d.length, 20);
  assert.ok(d.every((x) => x.opzioni.length === 12));
  assert.ok(!d.some((x) => x.chiede === 'dropped'));
});
