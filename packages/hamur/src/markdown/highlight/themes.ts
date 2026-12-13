import { DiagnosticError } from "../../shared/diagnostic-link.ts"
import { HAMUR_E1319 } from "../../shared/diagnostics/build/HAMUR_E1319.ts"
import type { TokenKind } from "./tokens.ts"

/** `markdown.highlight.theme`: the shipped theme for light schemes and, optionally, for dark ones. */
export interface HighlightTheme {
  light: string
  dark?: string
}

export const DEFAULT_THEME: HighlightTheme = { light: "hamur-light", dark: "hamur-dark" }

type Palette = Record<TokenKind, string> & { "line-highlight": string; "line-added": string; "line-removed": string }

const KINDS: readonly TokenKind[] = [
  "keyword",
  "string",
  "number",
  "comment",
  "function",
  "type",
  "variable",
  "property",
  "operator",
  "punctuation",
  "tag",
  "attribute",
  "regexp",
  "constant",
  "builtin",
  "meta",
]

const THEMES: Record<string, Palette> = {
  "hamur-light": {
    keyword: "#8b3dbb",
    string: "#0f7b3f",
    number: "#b35900",
    comment: "#6b7280",
    function: "#1d5fd1",
    type: "#0b7285",
    variable: "#9a3412",
    property: "#0b5cad",
    operator: "#475569",
    punctuation: "#64748b",
    tag: "#b42318",
    attribute: "#b35900",
    regexp: "#0f7b3f",
    constant: "#b35900",
    builtin: "#0b7285",
    meta: "#7c3aed",
    "line-highlight": "rgba(255, 213, 0, 0.18)",
    "line-added": "rgba(46, 160, 67, 0.16)",
    "line-removed": "rgba(248, 81, 73, 0.16)",
  },
  "hamur-dark": {
    keyword: "#c792ea",
    string: "#9ece6a",
    number: "#ff9e64",
    comment: "#7a8499",
    function: "#7aa2f7",
    type: "#2ac3de",
    variable: "#e0af68",
    property: "#73b8ff",
    operator: "#a9b1d6",
    punctuation: "#8892a8",
    tag: "#f7768e",
    attribute: "#e0af68",
    regexp: "#9ece6a",
    constant: "#ff9e64",
    builtin: "#2ac3de",
    meta: "#bb9af7",
    "line-highlight": "rgba(255, 255, 255, 0.09)",
    "line-added": "rgba(63, 185, 80, 0.2)",
    "line-removed": "rgba(248, 81, 73, 0.2)",
  },
  "github-light": {
    keyword: "#cf222e",
    string: "#0a3069",
    number: "#0550ae",
    comment: "#6e7781",
    function: "#8250df",
    type: "#953800",
    variable: "#953800",
    property: "#0550ae",
    operator: "#0550ae",
    punctuation: "#24292f",
    tag: "#116329",
    attribute: "#0550ae",
    regexp: "#0a3069",
    constant: "#0550ae",
    builtin: "#953800",
    meta: "#8250df",
    "line-highlight": "rgba(255, 223, 93, 0.25)",
    "line-added": "rgba(46, 160, 67, 0.15)",
    "line-removed": "rgba(255, 129, 130, 0.2)",
  },
  "github-dark": {
    keyword: "#ff7b72",
    string: "#a5d6ff",
    number: "#79c0ff",
    comment: "#8b949e",
    function: "#d2a8ff",
    type: "#ffa657",
    variable: "#ffa657",
    property: "#79c0ff",
    operator: "#79c0ff",
    punctuation: "#c9d1d9",
    tag: "#7ee787",
    attribute: "#79c0ff",
    regexp: "#a5d6ff",
    constant: "#79c0ff",
    builtin: "#ffa657",
    meta: "#d2a8ff",
    "line-highlight": "rgba(187, 128, 9, 0.2)",
    "line-added": "rgba(46, 160, 67, 0.25)",
    "line-removed": "rgba(248, 81, 73, 0.25)",
  },
}

export const THEME_NAMES: readonly string[] = Object.keys(THEMES)

const variables = (palette: Palette, indent: string): string =>
  Object.entries(palette)
    .map(([name, value]) => `${indent}--tok-${name}: ${value};`)
    .join("\n")

/** The CSS of a theme as variables for light, the dark set under `prefers-color-scheme` and `data-theme="dark"`, and the rules that use them. */
export function highlightThemeCss(theme: HighlightTheme = DEFAULT_THEME): string {
  const light = THEMES[theme.light]
  const dark = theme.dark === undefined ? undefined : THEMES[theme.dark]
  if (!light || (theme.dark !== undefined && !dark))
    throw new DiagnosticError(HAMUR_E1319, { name: !light ? theme.light : theme.dark!, names: THEME_NAMES.join(", ") })
  const rules = [
    ...KINDS.map((kind) => `.tok-${kind} { color: var(--tok-${kind}); }`),
    ".tok-comment { font-style: italic; }",
    ".line-highlight { background: var(--tok-line-highlight); }",
    ".line-added { background: var(--tok-line-added); }",
    ".line-removed { background: var(--tok-line-removed); }",
  ]
  return [
    `:root {\n${variables(light, "  ")}\n}`,
    ...(dark
      ? [
          `@media (prefers-color-scheme: dark) {\n  :root:not([data-theme="light"]) {\n${variables(dark, "    ")}\n  }\n}`,
          `:root[data-theme="dark"] {\n${variables(dark, "  ")}\n}`,
        ]
      : []),
    rules.join("\n"),
    "",
  ].join("\n")
}
