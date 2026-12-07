// The marks of the coding CLIs an agent runs, shown instead of a neutral shape where the vendor's rules
// allow it (same list and same reasons as Regia for Orca; see NOTICE.md).
//   `dati`: the picture inlined as a data: URL, because the panel has no network and no files of its own.
//             It is grok-cli.svg, next to this file, encoded as it is (never recoloured or stretched).
//   `testo`: the mark is made of characters, written as the CLI writes them.
// A provider that is not here keeps its neutral shape with its name written next to it:
//   - Claude Code: Anthropic's trademark guidelines allow its marks only as specifically permitted, in
//     materials approved beforehand. Only the name is written.
//   - Gemini CLI: Google licenses its brand features only after it approves a permission request. Its
//     icon is not here.
//   - Every other provider of PromptOps (Copilot, Cursor, OpenCode, Antigravity, Kimi, Z.AI, Hermes, Muse…):
//     no permission to show a mark, so a neutral shape and the name.
export const MARCHI = {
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
export const NOMI_CLI = { claude: 'Claude Code', openai: 'Codex', grok: 'Grok CLI', gemini: 'Gemini CLI' }
