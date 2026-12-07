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
  const PANEL_HTML = /*@PANEL_HTML@*/ '';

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
