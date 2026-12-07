#!/usr/bin/env node
// Builds dist/plugin.js: src/plugin.js with the panel (panel/index.html, its CSS and its modules) inlined as one
// HTML string. No dependencies, no minification: every line of the output is the source line it came from, so
// the published file stays readable and the hash covers code a person can review.
//
//   node tools/build.mjs           writes dist/plugin.js
//   node tools/build.mjs --check   fails if dist/plugin.js is not what the sources build to
//
// The panel runs in a sandboxed iframe whose CSP allows inline scripts and styles only: the <link> and the
// <script type="module"> of panel/index.html become an inline <style> and an inline classic <script>. The ES
// modules are joined with a tiny module table (`__regia(name)`), in dependency order.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { dirname, join, posix } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const PANEL = join(ROOT, 'panel')
const MARKER = "/*@PANEL_HTML@*/ ''"

/** One ES module as a function body: imports become lookups in the table, exports are collected at the end. */
function asModule(name, code) {
  const exported = []
  const deps = []
  const body = code
    .replace(/^import \* as (\w+) from '(\.[^']+)'\s*$/gm, (_, local, from) => {
      deps.push(posix.join(posix.dirname(name), from))
      return `const ${local} = __regia(${JSON.stringify(posix.join(posix.dirname(name), from))})`
    })
    .replace(/^import \{([^}]+)\} from '(\.[^']+)'\s*$/gm, (_, names, from) => {
      deps.push(posix.join(posix.dirname(name), from))
      const list = names.split(',').map((n) => n.trim()).filter(Boolean).map((n) => n.replace(/\s+as\s+/, ': '))
      return `const { ${list.join(', ')} } = __regia(${JSON.stringify(posix.join(posix.dirname(name), from))})`
    })
    .replace(/^export \{([^}]+)\}\s*$/gm, (_, names) => {
      exported.push(...names.split(',').map((n) => n.trim()).filter(Boolean))
      return ''
    })
    .replace(/^export (const|let|function|async function|class) (\w+)/gm, (_, kind, id) => {
      exported.push(id)
      return `${kind} ${id}`
    })
  if (/^\s*(import|export)\b/m.test(body)) throw new Error(`${name}: an import or export the build does not understand`)
  return { name, deps, text: `__regiaModules[${JSON.stringify(name)}] = function (__exports) {\n${body.trimEnd()}\n${exported.map((id) => `__exports.${id} = ${id}`).join('\n')}\n}` }
}

/** The modules reachable from the entry, dependencies first. */
function bundle(entry) {
  const seen = new Map()
  const order = []
  const visit = (name) => {
    if (seen.has(name)) return
    seen.set(name, true)
    const mod = asModule(name, readFileSync(join(PANEL, name), 'utf8'))
    for (const dep of mod.deps) visit(dep)
    order.push(mod)
  }
  visit(entry)
  return [
    '(() => {',
    "'use strict'",
    'const __regiaModules = {}',
    'const __regiaDone = {}',
    'function __regia(name) {',
    '  if (!__regiaDone[name]) { __regiaDone[name] = {}; __regiaModules[name](__regiaDone[name]) }',
    '  return __regiaDone[name]',
    '}',
    ...order.map((m) => m.text),
    `__regia(${JSON.stringify(entry)})`,
    '})()'
  ].join('\n')
}

/** panel/index.html with its stylesheet and its script inline. */
export function panelHtml() {
  const page = readFileSync(join(PANEL, 'index.html'), 'utf8')
  const css = readFileSync(join(PANEL, 'regia.css'), 'utf8')
  const js = bundle('regia.js')
  if (/<\/(script|style)/i.test(css + js)) throw new Error('the panel code contains a closing </script> or </style>')
  const out = page
    .replace(/^(\s*)<link rel="stylesheet" href="\.\/regia\.css" \/>$/m, (_, ind) => `${ind}<style>\n${css.trimEnd()}\n${ind}</style>`)
    .replace(/^(\s*)<script type="module" src="\.\/regia\.js"><\/script>$/m, (_, ind) => `${ind}<script>\n${js}\n${ind}</script>`)
  if (out.includes('href="./') || out.includes('src="./')) throw new Error('index.html still points to a file')
  return out
}

/** dist/plugin.js: src/plugin.js with the panel's HTML as a template literal (escaped, so it stays line by line). */
export function build() {
  const src = readFileSync(join(ROOT, 'src', 'plugin.js'), 'utf8')
  if (!src.includes(MARKER)) throw new Error(`src/plugin.js has no ${MARKER} marker`)
  const html = panelHtml().replace(/\\/g, '\\\\').replace(/`/g, '\\`').replace(/\$\{/g, '\\${')
  const head = '// Built by tools/build.mjs from src/plugin.js and panel/: do not edit, edit those and build again.\n'
  return head + src.replace(MARKER, '`' + html + '`')
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const out = build()
  const long = out.split('\n').map((l, i) => [i + 1, l.length]).filter(([, n]) => n > 1500)
  if (long.length) throw new Error(`lines longer than 1500 characters: ${long.map(([i, n]) => `${i} (${n})`).join(', ')}`)
  const file = join(ROOT, 'dist', 'plugin.js')
  if (process.argv.includes('--check')) {
    let now = ''
    try { now = readFileSync(file, 'utf8') } catch {}
    if (now !== out) { console.error('dist/plugin.js is out of date: run node tools/build.mjs'); process.exit(1) }
    console.log('dist/plugin.js is up to date')
  } else {
    mkdirSync(dirname(file), { recursive: true })
    writeFileSync(file, out)
    console.log(`dist/plugin.js: ${out.length} bytes, ${out.split('\n').length} lines`)
  }
}
