<a href="https://promptops.it"><img src="https://raw.githubusercontent.com/shellonback/promptops-plugin-templates/main/docs/brand/promptops-icon.png" alt="Built for PromptOps" width="40"></a>

# Regia

A control room for your [PromptOps](https://promptops.it) agents, at the top of the session sidebar. It answers four questions without opening a terminal: who hands work to whom, what is waiting on you, what changed, and where everybody sits.

It never writes to an agent or a terminal and never presses a permission. A click on an option of a question copies that option and opens the session, where you paste or pick it; a click on a card or an avatar opens its session.

A port of [Regia for Orca](https://github.com/cryptosecco/orca-regia-plugin), by the same author (MIT): the same panel, the same views, the same look, fed by PromptOps instead of Orca.

| | |
|---|---|
| Plugin id | `cryptosecco.regia` |
| Section | `pages`, as a sidebar entry drawn as an HTML panel (`"ui": "html"`) |
| Requires | PromptOps 2.2.11 or later (HTML panel pages and `sessions:questions`) |
| License | MIT (see `NOTICE.md` for the third-party marks) |

## What you get

A scoreboard on top of every view (agents working, by provider, waiting on you, in error) and a status bar at the bottom. Dark and light theme follow PromptOps; animations stop when the system asks for reduced motion, or with the setting.

| View | What it shows |
|---|---|
| **Overview** | The diagram: you on top, the Queue and the Office below, one card per session, its sub-agents hanging under it. Dashed wires flow toward whoever receives work; amber where something waits on you. Then one card per session: its state, its questions for you, its sub-agents. |
| **Queue** | "Decide now": up to five sessions that wait on you, by priority and deadline, with the agent's questions and their options as buttons (A, B, C; "recommended" only when the option ends with "(Recommended)"). A permission, or a wait without a written question, is a card with a button that opens the session. Next to it: today, to decide, in progress, and every open session in one lane per project, with filters. |
| **Flows** | The diagram, then the last status changes: started, waiting on you, done, error. PromptOps agents do not mail each other, so Regia compares each snapshot with the previous one; the last 50 are kept in memory and reset when PromptOps restarts. |
| **Office** | A map seen from above: one numbered room per folder (or workspace, when a session has no folder), a pixel avatar per session and per sub-agent, drawn from its name. "?" waits on you, "!" is an error, the couch is idle. Filters, map or list, and a card with a button that opens the session. |

Sessions are what Regia for Orca calls bots, sub-agents are its workers, folders are its projects.

A toast tells you when something new waits on you: one per waiting agent. The same wait never notifies twice, even after a restart or when a question appears or goes while the agent keeps waiting; when it ends and the agent asks again, you hear about it again.

With very many sessions the panel shows at most 8 sub-agents per session, and leaves out the quietest sessions if the whole would not fit in what PromptOps accepts; a line on top says what was left out.

### Titles

Name a session like `🔴 Shop · Checkout with coupons · ⏰ 24/12 17:00` and Regia reads it: the dot is the priority (🔴 today, 🟠 within 3 days, 🟡 this week, ⚪ whenever), then the project, then the task, then an optional deadline as day/month and time. The Queue sorts by priority, then by deadline, and marks late ones. Any other name is shown as it is.

## Settings

| Setting | Default | What it does |
|---|---|---|
| Read priority, project and deadline from session names | on | See "Titles". Off: names are shown as they are. |
| Folder order in the Queue | empty | Folder names separated by commas, in the order you want their lanes. Others follow alphabetically, "No project" last. |
| Notify when something new waits on you | on | |
| Animations | on | Off: the panel stays still. Reduced motion in the system always stops them. |

## What it is allowed to do

| Permission | Used for |
|---|---|
| `sessions:read` | The names and status of your folders, workspaces, sessions and agents. Never prompts, answers, paths or terminal output. |
| `sessions:questions` | The questions your agents are asking you and their options (for a permission, only the tool name), not the rest of the conversation. |
| `storage` | Remembering which waits you were already told about, and which Queue lanes you closed. |
| `notify` | The toast when something new waits on you. A setting turns it off. |

A click on an option asks PromptOps to copy it and open the session: each click replaces the copy, so for a question with several answers, paste one before clicking the next.

The panel runs in a sandboxed iframe with no network, no storage and no navigation. It talks to PromptOps only with the four messages of the HTML panel contract: ready, event (refresh, closed lanes), open-session and choose. No telemetry, no dependencies.

## Install

Open **Plugins** in PromptOps, find **Regia** and press **Install**. Its entry appears at the top of the session sidebar.

## Develop

```bash
node tools/build.mjs                                         # builds dist/plugin.js from src/ and panel/
node --test test/                                            # the tests, against fixtures.json
```

The validator lives in the templates repository. Clone it next to this folder, then run it on this folder:

```bash
git clone https://github.com/shellonback/promptops-plugin-templates ../promptops-plugin-templates
node ../promptops-plugin-templates/tools/validate.mjs .      # manifest and reviewer scan
```

To try it inside PromptOps, open **Plugins › Installed**, turn on **Developer mode** and link this folder.

| File | What it is |
|---|---|
| `promptops-plugin.json` | The manifest: id, section, permissions, settings |
| `src/plugin.js` | The plugin: turns the snapshot and the questions into the model the panel draws |
| `panel/` | The panel, from Regia for Orca: `index.html`, `regia.css`, `regia.js` (messages and clicks), `viste.js` (model → HTML), `testi.js` (every English text), `marchi/` (provider marks) |
| `tools/build.mjs` | Inlines the panel into `src/plugin.js` and writes `dist/plugin.js`: no minification, one readable file |
| `dist/plugin.js` | The entry PromptOps runs. Built, not edited |
| `fixtures.json` | An invented snapshot, with questions, for the tests |

Method names and return shapes: [HTML panel contract](https://github.com/shellonback/promptops-plugin-templates/blob/main/docs/CONTRACTS.md#pages).

## Credits

The panel (design, views, diagram, office map, pixel faces and texts) comes from [Regia for Orca](https://github.com/cryptosecco/orca-regia-plugin) by cryptosecco, MIT. What changed for PromptOps: the model is built from PromptOps sessions instead of Orca's bots, items and mail; the sandbox room, the audit, the paired servers, the context view, pull requests and the orchestrator bot are gone, because PromptOps has none of them.

The panel follows Regia for Orca 0.9.3. From 0.9.3 it takes the lighter drawing: lit wires and the Office's keys, bubbles, sub-agent dots and message lights moved to an HTML layer animated with transforms, the spinner drawn by CSS, a redraw that only touches what changed, and no timers or redraws while the page is hidden. The paired-server mark and the pictures of server bots are left out, for the same reason as above.
