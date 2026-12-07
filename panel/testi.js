// The text table of the panel: every sentence, label, tooltip and status word a person reads lives
// here, in English. The views (viste.js) and the glue (regia.js) take all their text from this table.
// To add a language, provide another object with the same keys (strings, or functions that return
// strings when the text holds values) and pick it where `T` is imported.
// Plural pairs are `[one, many]`, used as `plurale(n, ...T.n.agent)`.
// In PromptOps a «bot» of Regia for Orca is a session, and its workers are the session's sub-agents.

// The hover box marks the line that says what a click does with this prefix (regia.js styles it).
const CLICK = 'click: '

export const T = {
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
    providerAgent: (nome) => [`${nome} agent`, `${nome} agents`]
  },

  // Time.
  tempo: {
    unit: { s: ' s', min: ' min', h: ' h', d: ' d' },
    ago: (d) => `${d} ago`,
    forDur: (d) => ` for ${d}`,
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
    omitted: (sessioni, sub) => `Too much to show at once: ${[sessioni ? `${sessioni} quiet ${sessioni === 1 ? 'session' : 'sessions'}` : '', sub ? `${sub} ${sub === 1 ? 'sub-agent' : 'sub-agents'}` : ''].filter(Boolean).join(' and ')} left out. The counts on top include them.`
  },

  // The scoreboard on top of every view, and the line at the bottom.
  tabellone: {
    ofWorking: (n, di) => `${n} of ${di} working now`,
    working: 'working',
    waiting: 'waiting',
    errors: 'errors',
    areWaiting: (x) => `${x} waiting on you`,
    inError: (x) => `${x} in error`,
    other: 'other',
    openSession: 'Open its session',
    noDetail: 'no detail',
    clearOffice: 'clear the Office filter ✕',
    showInOffice: 'show in Office ›',
    moreInOffice: (n) => `and ${n} more in the Office`
  },
  piede: {
    toDecide: (n) => `${n} to decide`,
    today: (n) => `${n} today`,
    nothing: 'nothing to decide',
    goTo: (laCoda) => `Go to ${laCoda}`,
    working: (n) => `${n} working`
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
    botChat: (nome, chat) => `${CLICK}${chat ? `the session ${nome} in PromptOps` : `${nome}'s card`}`,
    toYou: (nome) => `${nome} → YOU`,
    tasksWaitingAnswer: (x) => `${x} waiting on your answer`,
    inQueueOverall: (n) => `${n} in the queue overall`,
    youTo: (lead) => `YOU → ${lead}`,
    nothingWaitingQueue: 'nothing is waiting on you in the queue',
    nothingWaitingItsQueue: 'nothing is waiting on you in the queue',
    notOrcaBot: 'not one of your sessions',
    officeToYou: 'Office → YOU',
    agentsWaitingTerminals: (x) => `${x} waiting on you in the sessions`,
    youToOffice: 'YOU → Office',
    agentsWorking: (x, n) => `${x}, ${n} working`,
    noOneWaitingTerminals: 'no one is waiting on you in the sessions',
    tasksWaitingIn: (x, dove) => `${x} waiting on you in ${dove}`,
    nothingWaitingIn: (dove) => `nothing is waiting on you in ${dove}`,
    noAgentWaitingTerminals: 'no agent is waiting on you',
    queueNode: 'Queue · every session that needs you or is running',
    orchestrator: (nome) => `${nome} · orchestrator`,
    queueLine: (a, n) => `queue: ${a} waiting on you, ${n} open`,
    tasksWaiting: (x) => `${x} waiting on you`,
    checkSetting: '',
    officeNode: 'Office · every session and sub-agent, by project',
    today: (x) => `${x} today`,
    active15: 'changed in the last 15 minutes',
    botKind: (nome) => `${nome} · session`,
    workerOf: (nome, capo) => `${nome} · sub-agent of ${capo}`,
    noRoom: 'no room here: they are all in the Office',
    noWorkerAgent: 'no session has a sub-agent running',
    startedAgents: (x, parole) => `started ${x}: ${parole}`
  },

  // The flow diagram.
  diagramma: {
    you: 'YOU',
    office: 'Office',
    queue: 'Queue',
    nForYou: (n) => `${n} for you`,
    nInTerminals: (n) => `${n} in sessions`,
    msgBadge: (n) => `${n}${n > 9 ? '' : ' '}chg`,
    msgToday: (n) => `${n} chg today`,
    allBots: 'all sessions',
    orchestrator: 'orchestrator',
    notBotYet: 'not a session',
    noOneWaiting: 'no one waiting',
    ofWorking: (a, b) => `${a} of ${b} working`,
    noneWorking: 'none working',
    workers: 'Sub-agents',
    ariaLabel: (bot, worker) => `Workflow: you, the queue, the Office, ${bot}, ${worker}. Nodes can be clicked.`,
    legend: {
      waiting: 'waiting on you',
      active: 'active now',
      done: 'done',
      quiet: 'quiet channel',
      subAgent: 'sub-agent'
    },
    help: 'Click a session to open it in PromptOps, the Queue or the Office for their view. Hover for the numbers: «N chg» at a session\'s top right counts its status changes seen today; the filled number at its top left counts the sub-agents it started that are active now (working, waiting or failed). The small nodes hanging under a session are those sub-agents: they pulse while working and fade when done. Dashes flow toward whoever receives the work; amber wires wait on you.'
  },

  // The sub-agents a session started (the badge and the small hanging nodes).
  figlio: {
    type: { worker: 'sub-agent', agente: 'sub-agent', sub: 'sub-agent' },
    kindOf: (nome, tipo, padre) => `${nome} · ${tipo} of ${padre}`,
    gone: 'gone',
    moreStartedBy: (x, padre) => `${x} started by ${padre}`,
    listedBelow: 'they are listed in its card below',
    startedBy: (x, padre) => `${x} started by ${padre}`
  },

  // The queue.
  coda: {
    theQueue: 'the queue',
    botQueue: () => 'the queue',
    priority: ['today or overdue', 'within 3 days', 'this week', 'whenever'],
    noProject: 'No project',
    priorityLine: (p, testo) => `P${p}: ${testo}`,
    noPriority: 'no priority in the title: counts as whenever',
    noQuestion: 'No written question: the details are in the session.',
    recommended: 'recommended',
    answerIn: (nome) => `open ${nome}`,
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
    copiesAndOpens: (chi) => `Nothing is sent from here: asks PromptOps to copy this option and open ${chi}.`,
    pickMany: 'You can pick more than one, in the session. Each click here replaces what was copied: paste one before clicking the next.',
    answerThere: (scelta, chi) => `Asked PromptOps to copy ${scelta} and open ${chi}: paste or pick it there.`,
    readOnly: 'Nothing is sent from here: a choice asks PromptOps to copy the option and open the session, where you answer.',
    otherWait: (n) => ` The other ${n} wait in their lanes.`,
    nothingToDecideToday: 'Nothing to decide today',
    whenChoice: 'When a choice needs you, it shows up here.',
    all: 'all',
    filtersLabel: 'Queue filters',
    allOf: (cosa) => `all ${cosa}s`,
    nOf: (a, b) => `${a} of ${b}`,
    inLane: (nome) => ` in ${nome}`,
    showWhole: 'show the whole queue',
    decideNow: 'Decide now',
    wholeBy: (cosa) => `The whole queue, by ${cosa}`,
    by: (cosa) => `By ${cosa}`,
    forDur: (d) => `for ${d}`,
    waiting: (d) => `waiting ${d}`,
    inShort: (laCoda) => `${laCoda}, in short`,
    briefNothing: 'Nothing to decide today.',
    openQueue: 'open the queue ›'
  },

  // Due dates, in words.
  scad: {
    due: (x) => `Due: ${x}`,
    overdueSince: (hm) => `overdue since ${hm}`,
    overdueToday: 'overdue today',
    overdueYesterday: 'overdue since yesterday',
    overdueBy: (n) => `overdue by ${n} days`,
    todayAt: (hm) => `today ${hm}`,
    today: 'today',
    tomorrowAt: (hm) => `tomorrow ${hm}`,
    tomorrow: 'tomorrow',
    inDays: (n) => `in ${n} days`
  },

  // The session cards (Overview).
  bot: {
    tag: 'session',
    openChat: 'open session ›',
    forYou: 'for you',
    rows: { now: 'now', asks: 'asks', spawned: 'spawned' },
    goQueue: 'go to the queue ›',
    andMore: (n) => `and ${n} more`,
    notShown: (n) => `${n} more not shown`,
    started: 'started',
    title: 'What the sessions are doing',
    nActive: (n) => `${n} open`,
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
    showAll: (n) => `Show all ${n}`,
    noMessages: 'No status changes yet: they show up here as sessions start, wait on you, finish or fail.',
    note: 'PromptOps agents do not mail each other, so this list holds status changes instead: the plugin compares each snapshot with the previous one and records who started working, who is waiting on you, who finished and who failed. Only the last 50 are kept, in memory: they reset when PromptOps restarts.'
  },

  // Office.
  ufficio: {
    workingFor: (d) => `working · ${d}`,
    waitingFor: (d) => `waiting for ${d}`,
    idleFor: (parola, d) => `${parola} for ${d}`,
    agent: 'agent',
    of: (padre) => `sub-agent of ${padre}`,
    noAgents: 'No agents to show.',
    clickDesk: 'Clicking a desk opens that session in PromptOps.',
    onlyAria: (nome) => `${nome} only: clear the filter`,
    only: 'only ✕',
    howToShow: 'How to show the office',
    map: 'map',
    list: 'list',
    legend: { working: 'at a desk, typing: working', waiting: '? waiting on you', error: '! error', couch: 'on the couch: idle', messages: 'sub-agent at work' },
    clickAvatar: 'Click an avatar to see what it is doing and open its session.',
    mapHelp: 'One room per folder (or workspace, when a session has no folder). Who is working sits at a desk and types; who is waiting on you has a question mark, who failed an exclamation mark; the others rest on the couch at the bottom of the room. New agents walk in and leave when they are gone. A light travels between a session and its sub-agents at work.',
    avatarAria: (nome, tipo, stato, stanza) => `${nome}, ${tipo}, ${stato}, in ${stanza}`,
    mapAria: (stanze, agenti) => `Office map: ${stanze}, ${agenti}. Avatars can be clicked.`,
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
