/**
 * `/ui/create`'s theme: the choices, the code that carries them in an address, and what the code
 * builds, a `registry:theme` item for the CLI and the same theme as live CSS for the preview. Pure,
 * for the page and the server (`server/ui-create.ts`); the base colors come in as `CreateData`.
 */
import type { CssObject } from '../../../../packages/ui/scripts/build-registry.ts'
import type { IconLibrary } from '../../../../packages/ui/icons/sets.ts'
import type { ProofTools, ThemePreset } from './ui-code.ts'

type Tokens = Record<string, string>
export type Mode = 'light' | 'dark'

/** What the page and the endpoint read of the registry (`virtual:ui/guide/create`). */
export interface CreateData {
  origin: string
  tools: ProofTools
  /** Every base color, in `BASES`' order. */
  bases: ThemePreset[]
  /** The theme item's `@theme inline` mapping, CSS and dependencies, the same for every base. */
  item: { theme: Tokens; css: CssObject; dependencies: string[] }
  /** The command that creates each app of `/ui/installation`, by its id, for an app named `app`. */
  starts: Record<string, string[]>
  /** The UI libraries each module of the server framework supports, by its name. */
  modules: Record<string, string[]>
  /** Every styled component with a React preview, for the Components preview and Find. */
  components: { name: string; title: string }[]
}

/** Tailwind CSS's steps 300, 400, 500, 600, 700, 800 and 950 of each hue, as `oklch()` values. */
const HUES: Record<string, string> = {
  red: '80.8% 0.114 19.571|70.4% 0.191 22.216|63.7% 0.237 25.331|57.7% 0.245 27.325|50.5% 0.213 27.518|44.4% 0.177 26.899|25.8% 0.092 26.042',
  orange:
    '83.7% 0.128 66.29|75% 0.183 55.934|70.5% 0.213 47.604|64.6% 0.222 41.116|55.3% 0.195 38.402|47% 0.157 37.304|26.6% 0.079 36.259',
  amber:
    '87.9% 0.169 91.605|82.8% 0.189 84.429|76.9% 0.188 70.08|66.6% 0.179 58.318|55.5% 0.163 48.998|47.3% 0.137 46.201|27.9% 0.077 45.635',
  yellow:
    '90.5% 0.182 98.111|85.2% 0.199 91.936|79.5% 0.184 86.047|68.1% 0.162 75.834|55.4% 0.135 66.442|47.6% 0.114 61.907|28.6% 0.066 53.813',
  lime: '89.7% 0.196 126.665|84.1% 0.238 128.85|76.8% 0.233 130.85|64.8% 0.2 131.684|53.2% 0.157 131.589|45.3% 0.124 130.933|27.4% 0.072 132.109',
  green:
    '87.1% 0.15 154.449|79.2% 0.209 151.711|72.3% 0.219 149.579|62.7% 0.194 149.214|52.7% 0.154 150.069|44.8% 0.119 151.328|26.6% 0.065 152.934',
  emerald:
    '84.5% 0.143 164.978|76.5% 0.177 163.223|69.6% 0.17 162.48|59.6% 0.145 163.225|50.8% 0.118 165.612|43.2% 0.095 166.913|26.2% 0.051 172.552',
  teal: '85.5% 0.138 181.071|77.7% 0.152 181.912|70.4% 0.14 182.503|60% 0.118 184.704|51.1% 0.096 186.391|43.7% 0.078 188.216|27.7% 0.046 192.524',
  cyan: '86.5% 0.127 207.078|78.9% 0.154 211.53|71.5% 0.143 215.221|60.9% 0.126 221.723|52% 0.105 223.128|45% 0.085 224.283|30.2% 0.056 229.695',
  sky: '82.8% 0.111 230.318|74.6% 0.16 232.661|68.5% 0.169 237.323|58.8% 0.158 241.966|50% 0.134 242.749|44.3% 0.11 240.79|29.3% 0.066 243.157',
  blue: '80.9% 0.105 251.813|70.7% 0.165 254.624|62.3% 0.214 259.815|54.6% 0.245 262.881|48.8% 0.243 264.376|42.4% 0.199 265.638|28.2% 0.091 267.935',
  indigo:
    '78.5% 0.115 274.713|67.3% 0.182 276.935|58.5% 0.233 277.117|51.1% 0.262 276.966|45.7% 0.24 277.023|39.8% 0.195 277.366|25.7% 0.09 281.288',
  violet:
    '81.1% 0.111 293.571|70.2% 0.183 293.541|60.6% 0.25 292.717|54.1% 0.281 293.009|49.1% 0.27 292.581|43.2% 0.232 292.759|28.3% 0.141 291.089',
  purple:
    '82.7% 0.119 306.383|71.4% 0.203 305.504|62.7% 0.265 303.9|55.8% 0.288 302.321|49.6% 0.265 301.924|43.8% 0.218 303.724|29.1% 0.149 302.717',
  fuchsia:
    '83.3% 0.145 321.434|74% 0.238 322.16|66.7% 0.295 322.15|59.1% 0.293 322.896|51.8% 0.253 323.949|45.2% 0.211 324.591|29.3% 0.136 325.661',
  pink: '82.3% 0.12 346.018|71.8% 0.202 349.761|65.6% 0.241 354.308|59.2% 0.249 0.584|52.5% 0.223 3.958|45.9% 0.187 3.815|28.4% 0.109 3.907',
  rose: '81% 0.117 11.638|71.2% 0.194 13.428|64.5% 0.246 16.439|58.6% 0.253 17.585|51.4% 0.222 16.935|45.5% 0.188 13.697|27.1% 0.105 12.094',
}

interface Style {
  name: string
  note: string
  /** Variables of the app's `@theme inline` block. */
  theme: Tokens
  /** No shadows, and cards on the muted color. */
  flat?: boolean
}

const radii = (sm: number, md: number, lg: number, xl: number): Tokens => ({
  '--radius-sm': `calc(var(--radius) * ${sm})`,
  '--radius-md': `calc(var(--radius) * ${md})`,
  '--radius-lg': `calc(var(--radius) * ${lg})`,
  '--radius-xl': `calc(var(--radius) * ${xl})`,
})

export const STYLES: Style[] = [
  { name: 'Somun', note: 'The hamur default', theme: {} },
  {
    name: 'Yufka',
    note: 'Thin and dense',
    theme: { '--spacing': '0.225rem', '--text-sm': '0.8125rem', ...radii(0.5, 0.6, 0.8, 1.1) },
  },
  { name: 'Simit', note: 'Round controls', theme: radii(1.4, 1.8, 1.8, 2) },
  {
    name: 'Lavash',
    note: 'Flat, tinted cards',
    flat: true,
    theme: Object.fromEntries(
      ['2xs', 'xs', 'sm', 'md', 'lg', 'xl'].map((size) => [`--shadow-${size}`, '0 0 #0000']),
    ),
  },
  {
    name: 'Pide',
    note: 'Roomy, for touch',
    theme: { '--spacing': '0.27rem', '--text-sm': '0.9375rem', '--text-base': '1.0625rem' },
  },
]

export const BASES = [
  'hamur',
  'neutral',
  'stone',
  'zinc',
  'gray',
  'slate',
  'mauve',
  'olive',
  'mist',
  'taupe',
]
/** The accents and chart colors; the first keeps the base color's own. */
export const ACCENTS = ['base', ...Object.keys(HUES)]

export type FontKind = 'Sans' | 'Serif' | 'Mono'
/** Each is `@fontsource-variable/<name>`, whose family is `<Name> Variable`. */
export const FONTS: [name: string, kind: FontKind][] = [
  ['Inter', 'Sans'],
  ['Geist', 'Sans'],
  ['Figtree', 'Sans'],
  ['DM Sans', 'Sans'],
  ['Manrope', 'Sans'],
  ['Outfit', 'Sans'],
  ['Space Grotesk', 'Sans'],
  ['IBM Plex Sans', 'Sans'],
  ['Public Sans', 'Sans'],
  ['Instrument Sans', 'Sans'],
  ['Lora', 'Serif'],
  ['Playfair Display', 'Serif'],
  ['Merriweather', 'Serif'],
  ['EB Garamond', 'Serif'],
  ['JetBrains Mono', 'Mono'],
  ['Geist Mono', 'Mono'],
]

export const ICONS: [library: IconLibrary, name: string][] = [
  ['lucide', 'Lucide'],
  ['tabler', 'Tabler'],
  ['phosphor', 'Phosphor'],
  ['remix', 'Remix Icon'],
  ['hugeicons', 'Hugeicons'],
]

export const RADII: [name: string, value: string][] = [
  ['None', '0rem'],
  ['Small', '0.375rem'],
  ['Default', '0.625rem'],
  ['Large', '0.875rem'],
  ['Extra large', '1.25rem'],
]

export const MENUS: [name: string, note: string][] = [
  ['Default', 'Same ground as the page'],
  ['Inverted', 'Dark on light, light on dark'],
  ['Translucent', 'The page shows through'],
  ['Inverted translucent', 'Both together'],
]

export const HIGHLIGHTS: [name: string, note: string][] = [
  ['Subtle', 'A quiet highlight'],
  ['Bold', 'The accent color'],
]

/** The choices in the code's order. A new one goes last, so an old code keeps its meaning. */
export const ORDER = [
  'style',
  'base',
  'accent',
  'chart',
  'heading',
  'body',
  'icons',
  'radius',
  'menu',
  'highlight',
  'pointer',
] as const
export type Choice = (typeof ORDER)[number]
/** An index into each list, and an own brand color (`#rrggbb`, or `''`) over the accent. */
export type Config = Record<Choice, number> & { brand: string }

export const COUNT: Record<Choice, number> = {
  style: STYLES.length,
  base: BASES.length,
  accent: ACCENTS.length,
  chart: ACCENTS.length,
  heading: FONTS.length,
  body: FONTS.length,
  icons: ICONS.length,
  radius: RADII.length,
  menu: MENUS.length,
  highlight: HIGHLIGHTS.length,
  pointer: 2,
}

export const START: Config = {
  style: 0,
  base: 0,
  accent: 0,
  chart: 3,
  heading: 0,
  body: 0,
  icons: 0,
  radius: 2,
  menu: 0,
  highlight: 0,
  pointer: 0,
  brand: '',
}

const made = (base: string, accent: string, chart: string, rest: Partial<Config>): Config => ({
  ...START,
  base: BASES.indexOf(base),
  accent: ACCENTS.indexOf(accent),
  chart: ACCENTS.indexOf(chart),
  ...rest,
})

export const PRESETS: [name: string, config: Config][] = [
  ['Paper', START],
  ['Crust', made('stone', 'orange', 'amber', { heading: 10, radius: 3 })],
  ['Olive', made('olive', 'lime', 'green', { heading: 4, body: 4, icons: 2, radius: 4, style: 2 })],
  ['Harbor', made('slate', 'blue', 'sky', { heading: 1, body: 1 })],
  ['Beet', made('mauve', 'rose', 'fuchsia', { heading: 11, body: 3, radius: 1, menu: 1 })],
  [
    'Fig',
    made('zinc', 'violet', 'violet', {
      heading: 5,
      body: 2,
      icons: 4,
      radius: 4,
      style: 4,
      highlight: 1,
    }),
  ],
  ['Mint', made('mist', 'teal', 'emerald', { heading: 6, style: 3, menu: 2 })],
  [
    'Receipt',
    made('neutral', 'base', 'base', { heading: 14, body: 14, icons: 1, radius: 0, style: 1 }),
  ],
]

/** Chart hues that sit well beside an accent, for Shuffle. */
const PAIRS: Record<string, string> = {
  red: 'teal sky',
  orange: 'teal blue',
  amber: 'cyan indigo',
  yellow: 'sky violet',
  lime: 'indigo pink',
  green: 'purple rose',
  emerald: 'purple red',
  teal: 'fuchsia red',
  cyan: 'rose amber',
  sky: 'red yellow',
  blue: 'orange yellow',
  indigo: 'amber yellow',
  violet: 'yellow lime',
  purple: 'green lime',
  fuchsia: 'lime teal',
  pink: 'green cyan',
  rose: 'emerald sky',
}

// The code ---------------------------------------------------------------------------------------

/** `a`, a base 36 digit per choice, and the brand color: `a00030002000-2f6f4f`. */
export const codeOf = (c: Config) =>
  `a${ORDER.map((key) => c[key].toString(36)).join('')}${c.brand && `-${c.brand.slice(1)}`}`

/** The choices of the code in `text` (a code, an address or a command), or null. */
export function parseCode(text: string): Config | null {
  const match = /(?:^|[^a-z0-9])(a[0-9a-z]{11})(?:-([0-9a-f]{6}))?(?:$|[^a-z0-9-])/.exec(
    text.trim(),
  )
  if (!match) return null
  const config = { ...START, brand: match[2] ? `#${match[2]}` : '' }
  for (const [at, key] of ORDER.entries()) {
    const value = Number.parseInt(match[1][at + 1], 36)
    if (value >= COUNT[key]) return null
    config[key] = value
  }
  return config
}

/** New random choices, for those `free` lets change. */
export function shuffled(from: Config, free: (key: Choice) => boolean): Config {
  const c = { ...from }
  const any = (n: number) => Math.floor(Math.random() * n)
  for (const key of ORDER) {
    if (key !== 'chart' && key !== 'pointer' && free(key)) c[key] = any(COUNT[key])
  }
  if (free('accent')) c.brand = ''
  if (free('body') && FONTS[c.body][1] !== 'Sans') {
    c.body = any(FONTS.filter(([, kind]) => kind === 'Sans').length)
  }
  if (free('menu') && any(2)) c.menu = 0
  if (free('highlight') && c.menu > 1) c.highlight = 0
  if (free('chart')) {
    const accent = ACCENTS[c.accent]
    const near = [...(PAIRS[accent]?.split(' ') ?? []), accent]
    c.chart = ACCENTS.indexOf(near[any(near.length)])
  }
  return c
}

// Colors -----------------------------------------------------------------------------------------

const linear = (x: number) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)
const unit = (x: number) => Math.min(1, Math.max(0, x))
const channels = (hex: string) => [1, 3, 5].map((at) => Number.parseInt(hex.slice(at, at + 2), 16))

/** Relative luminance (WCAG 2.2) of `#rrggbb` or `oklch()`. */
function luminance(color: string) {
  const weigh = ([r, g, b]: number[]) => 0.2126 * r + 0.7152 * g + 0.0722 * b
  if (color.startsWith('#')) return weigh(channels(color).map((v) => linear(v / 255)))
  const match = /oklch\(([\d.]+)(%?) ([\d.]+) ?([\d.]*)/.exec(color)
  if (!match) return 0
  const l = Number(match[1]) / (match[2] ? 100 : 1)
  const hue = (Number(match[4] || 0) * Math.PI) / 180
  const a = Number(match[3]) * Math.cos(hue)
  const b = Number(match[3]) * Math.sin(hue)
  const x = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3
  const y = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3
  const z = (l - 0.0894841775 * a - 1.291485548 * b) ** 3
  return weigh([
    unit(4.0767416621 * x - 3.3077115913 * y + 0.2309699292 * z),
    unit(-1.2684380046 * x + 2.6097574011 * y - 0.3413193965 * z),
    unit(-0.0041960863 * x - 0.7034186147 * y + 1.707614701 * z),
  ])
}

export function contrast(one: string, other: string) {
  const [a, b] = [luminance(one), luminance(other)]
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
}

/** `hex` darkened on a light ground, or lightened on a dark one, until it stands out at 3:1. */
function standOut(hex: string, ground: string, mode: Mode) {
  const to = mode === 'dark' ? 255 : 0
  let color = hex
  for (let step = 1; step <= 20 && contrast(color, ground) < 3; step++) {
    const mixed = channels(hex).map((v) => Math.round(v + ((to - v) * step) / 20))
    color = `#${mixed.map((v) => v.toString(16).padStart(2, '0')).join('')}`
  }
  return color
}

const shades = (accent: number) => HUES[ACCENTS[accent]].split('|').map((v) => `oklch(${v})`)

const other = (mode: Mode): Mode => (mode === 'dark' ? 'light' : 'dark')

/** The theme's color tokens in a mode, by their names without `--`. */
export function colorsOf(c: Config, mode: Mode, bases: ThemePreset[]): Tokens {
  const { radius: _radius, ...colors } = bases[c.base][mode]
  const set = (primary: string, foreground: string) => {
    colors.primary = primary
    colors['primary-foreground'] = foreground
    colors['sidebar-primary'] = primary
    colors['sidebar-primary-foreground'] = foreground
  }
  if (c.brand) {
    const primary = standOut(c.brand, colors.background, mode)
    set(primary, contrast(primary, '#ffffff') >= 4.5 ? '#ffffff' : '#000000')
  } else if (c.accent) {
    const name = ACCENTS[c.accent]
    const steps = shades(c.accent)
    // White text needs a dark step; amber, yellow and lime stay bright and take dark text.
    if (mode === 'light' && !/amber|yellow|lime/.test(name)) {
      set(steps[/red|blue|indigo|violet|purple/.test(name) ? 3 : 4], 'oklch(0.985 0 0)')
    } else set(steps[1], steps[6])
  }
  if (c.chart) {
    const steps = shades(c.chart)
    for (const [at, step] of [0, 2, 3, 4, 5].entries()) colors[`chart-${at + 1}`] = steps[step]
  }
  if (STYLES[c.style].flat) colors.card = colors.muted
  return colors
}

// Menus ------------------------------------------------------------------------------------------

/** The popups that are a menu or a list to pick from. */
const MENU_SLOTS = [
  'dropdown-menu-content',
  'dropdown-menu-sub-content',
  'context-menu-content',
  'context-menu-sub-content',
  'menubar-content',
  'menubar-sub-content',
  'select-content',
  'combobox-content',
  'autocomplete-popup',
  'cascader-popup',
  'tree-select-popup',
  'phone-input-popup',
  'mention-input-popup',
]
const MENU_SELECTOR = `:is(${MENU_SLOTS.map((slot) => `[data-slot='${slot}']`).join(', ')})`

/** The tokens a menu redefines for what is in it; none for the default surface and highlight. */
export function menuColors(c: Config, mode: Mode, bases: ThemePreset[]): Tokens {
  const inverted = c.menu === 1 || c.menu === 3
  const translucent = c.menu > 1
  const page = colorsOf(c, mode, bases)
  const ground: Tokens = inverted ? colorsOf(c, other(mode), bases) : page
  const out: Tokens = {}
  if (inverted) {
    for (const name of [
      'popover',
      'popover-foreground',
      'foreground',
      'muted',
      'muted-foreground',
      'border',
      'input',
      'accent',
      'accent-foreground',
      'destructive',
    ]) {
      out[name] = ground[name]
    }
  }
  if (translucent) {
    out.popover = `color-mix(in oklab, ${ground.popover} 78%, transparent)`
    out.accent = `color-mix(in oklab, ${ground.foreground} 12%, transparent)`
  }
  if (c.highlight) {
    out.accent = ground.primary
    out['accent-foreground'] = ground['primary-foreground']
  }
  return out
}

// What a code builds -----------------------------------------------------------------------------

const GENERIC: Record<FontKind, string> = {
  Sans: 'sans-serif',
  Serif: 'serif',
  Mono: 'monospace',
}
export const familyOf = (font: number) => `'${FONTS[font][0]} Variable', ${GENERIC[FONTS[font][1]]}`
const fontPackage = (font: number) =>
  `@fontsource-variable/${FONTS[font][0].toLowerCase().replaceAll(' ', '-')}`

const HEADINGS = `:is(h1, h2, h3, h4, h5, h6, [data-slot$='-title'])`
const POINTER = `:is(button, [role='button'], [role='tab'], summary):not(:disabled, [aria-disabled='true'])`

const declared = (tokens: Tokens, prefix = '--') =>
  Object.fromEntries(Object.entries(tokens).map(([name, value]) => [`${prefix}${name}`, value]))

/** The rules of `@layer base` the choices add to the theme's own. */
function baseRules(c: Config, bases: ThemePreset[]): CssObject {
  const rules: CssObject = {}
  if (c.heading !== c.body) rules[HEADINGS] = { 'font-family': familyOf(c.heading) }
  if (c.pointer) rules[POINTER] = { cursor: 'pointer' }
  const light = menuColors(c, 'light', bases)
  if (Object.keys(light).length > 0) {
    rules[MENU_SELECTOR] = {
      ...declared(light),
      ...(c.menu > 1 && { 'backdrop-filter': 'blur(14px) saturate(1.4)' }),
    }
    rules[`.dark ${MENU_SELECTOR}`] = declared(menuColors(c, 'dark', bases))
  }
  return rules
}

export type Part = 'all' | 'colors' | 'fonts'
/** Where a framework's items are under `/r/`: SvelteKit installs shadcn-svelte's. */
export const dirOf = (fw: string) => (fw === 'svelte' ? 'shadcn-svelte' : fw)
/** The same for a Hamur app, which has Vue items of its own (`packages/ui/scripts/hamur-vue.ts`). */
export const hamurDirOf = (fw: string) => (fw === 'vue' ? 'hamur-vue' : dirOf(fw))

/** The address every item of a framework is under, with the chosen icons. */
export const itemsAt = (c: Config, dir: string, origin: string) =>
  `${origin}/r/${c.icons ? `icons/${ICONS[c.icons][0]}/` : ''}${dir}`

/** The `registry:theme` item of the choices, as the CLI of `dir`'s framework installs it. */
export function createItem(c: Config, data: CreateData, dir: string, part: Part = 'all') {
  const { bases, item, origin } = data
  const svelte = dir === 'shadcn-svelte'
  const fonts = [...new Set([c.body, c.heading])]
  const imports = Object.fromEntries(fonts.map((font) => [`@import "${fontPackage(font)}"`, {}]))
  const fontTheme = { '--font-sans': familyOf(c.body), '--font-heading': familyOf(c.heading) }
  const light = colorsOf(c, 'light', bases)
  const dark = colorsOf(c, 'dark', bases)

  let dependencies: string[] = []
  let css: CssObject = {}
  let cssVars: Record<string, Tokens>
  if (part === 'colors') cssVars = { light, dark }
  else if (part === 'fonts') {
    dependencies = fonts.map(fontPackage)
    const heading = baseRules({ ...START, heading: c.heading, body: c.body }, bases)
    css = { ...imports, ...(Object.keys(heading).length > 0 && { '@layer base': heading }) }
    cssVars = { theme: fontTheme }
  } else {
    dependencies = [...item.dependencies, ...fonts.map(fontPackage)]
    const { '@layer base': base, ...rest } = item.css
    const atImports = Object.entries(rest).filter(([key]) => key.startsWith('@import'))
    const others = Object.entries(rest).filter(([key]) => !key.startsWith('@import'))
    css = {
      ...Object.fromEntries(atImports),
      ...imports,
      ...Object.fromEntries(others),
      '@layer base': { ...(base as CssObject), ...baseRules(c, bases) },
    }
    cssVars = {
      theme: { ...item.theme, ...STYLES[c.style].theme, ...fontTheme },
      light: { radius: RADII[c.radius][1], ...light },
      dark,
    }
  }
  return {
    $schema: svelte
      ? 'https://shadcn-svelte.com/schema/registry-item.json'
      : 'https://ui.shadcn.com/schema/registry-item.json',
    name: `create-${codeOf(c)}`,
    type: 'registry:theme',
    title: 'Theme: your own',
    ...(dependencies.length > 0 && {
      dependencies: svelte ? dependencies.map((name) => `${name}@*`) : dependencies,
    }),
    ...(svelte && Object.keys(css).length > 0 && { devDependencies: ['shadcn-svelte@*'] }),
    cssVars,
    ...(Object.keys(css).length > 0 && { css }),
    docs: `Add components with this theme's icons from ${itemsAt(c, dir, origin)}/<name>.json`,
  }
}

const block = (selector: string, rules: Tokens) =>
  `${selector} {\n${Object.entries(rules)
    .map(([name, value]) => `  ${name}: ${value};`)
    .join('\n')}\n}`

function printCss(css: CssObject, indent = ''): string {
  return Object.entries(css)
    .map(([key, value]) => {
      if (typeof value === 'string') {
        return key.startsWith('@') ? `${indent}${key} ${value};` : `${indent}${key}: ${value};`
      }
      const body = printCss(value, `${indent}  `)
      return body ? `${indent}${key} {\n${body}\n${indent}}` : `${indent}${key};`
    })
    .join('\n')
}

/** The theme as the stylesheet the CLI writes, for an app that takes it by hand. */
export function cssOf(c: Config, data: CreateData) {
  const { css, cssVars } = createItem(c, data, 'react')
  const entries = Object.entries(css ?? {})
  const imports = entries.filter(([key]) => key.startsWith('@import'))
  const { '@theme inline': more, ...rest } = Object.fromEntries(
    entries.filter(([key]) => !key.startsWith('@import')),
  )
  return [
    `@import "tailwindcss";\n${printCss(Object.fromEntries(imports))}`,
    block(':root', declared(cssVars.light)),
    block('.dark', declared(cssVars.dark)),
    printCss({ '@theme inline': { ...cssVars.theme, ...(more as CssObject | undefined) } }),
    printCss(rest),
  ].join('\n\n')
}

const RANGES: Record<string, string> = { 'tw-animate-css': '^1.5.0' }
const FONT_RANGE = '^5.3.0'

/** What `hamur init --theme` adds to its starter: `app` with the theme as its stylesheet and the theme's packages. */
export function createApp(
  c: Config,
  data: CreateData,
  app: {
    css: string
    files: Record<string, string>
    dependencies: Record<string, string>
    devDependencies: Record<string, string>
  },
) {
  const { dependencies = [] } = createItem(c, data, 'react')
  return {
    files: { ...app.files, [app.css]: `${cssOf(c, data)}\n` },
    dependencies: {
      ...app.dependencies,
      ...Object.fromEntries(dependencies.map((name) => [name, RANGES[name] ?? FONT_RANGE])),
    },
    devDependencies: app.devDependencies,
  }
}

/**
 * The theme for the page's previews: the site names the tokens `--ui-*`, its dark mode is
 * `:root[data-theme='dark']` (`ui-vite.ts`), and the radii and shadows Tailwind CSS writes into the
 * utilities read `--create-*` first (`ui-tailwind.css`).
 */
export function liveCss(c: Config, bases: ThemePreset[]) {
  const dark = `:root:root[data-theme='dark']`
  const style = Object.fromEntries(
    Object.entries(STYLES[c.style].theme).map(([name, value]) => [
      /^--(?:radius|shadow)-/.test(name) ? name.replace('--', '--create-') : name,
      value.replaceAll('--radius', '--ui-radius'),
    ]),
  )
  const menu = menuColors(c, 'light', bases)
  return [
    block(':root:root', {
      ...declared({ radius: RADII[c.radius][1], ...colorsOf(c, 'light', bases) }, '--ui-'),
      ...style,
    }),
    block(dark, declared(colorsOf(c, 'dark', bases), '--ui-')),
    block('body, .ui-surface.ui-surface', { 'font-family': familyOf(c.body) }),
    block(`:is(.uc-preview :is(h1, h2, h3, h4), [data-slot$='-title'])`, {
      'font-family': familyOf(c.heading),
    }),
    ...(Object.keys(menu).length > 0
      ? [
          block(MENU_SELECTOR, {
            ...declared(menu, '--ui-'),
            ...(c.menu > 1 && { 'backdrop-filter': 'blur(14px) saturate(1.4)' }),
          }),
          block(`${dark} ${MENU_SELECTOR}`, declared(menuColors(c, 'dark', bases), '--ui-')),
        ]
      : []),
    ...(c.pointer ? [block(`.ui-surface ${POINTER}`, { cursor: 'pointer' })] : []),
  ].join('\n')
}

// Commands ---------------------------------------------------------------------------------------

export const MANAGERS: [name: string, run: string][] = [
  ['npm', 'npx'],
  ['pnpm', 'pnpm dlx'],
  ['yarn', 'yarn dlx'],
  ['bun', 'bunx'],
]

/** A tool to start an app with: the app of `/ui/installation` whose command creates it. */
export interface Start {
  id: string
  name: string
  note: string
}

export const HAMUR: Start = {
  id: 'hamur',
  name: 'Hamur',
  note: 'Pages, server and data in one app',
}
const VITE = { name: 'Vite', note: 'An app that runs in the browser' }
const STARTS: Record<string, Start[]> = {
  react: [{ id: 'vite-react', ...VITE }],
  vue: [
    { id: 'nuxt', name: 'Nuxt', note: 'Your Vue app on Nuxt' },
    { id: 'vite-vue', ...VITE },
  ],
  svelte: [{ id: 'sveltekit', name: 'SvelteKit', note: 'Your Svelte app on SvelteKit' }],
  solid: [{ id: 'vite-solid', ...VITE }],
  angular: [{ id: 'angular', name: 'Angular CLI', note: 'The standard Angular app' }],
}
export const startsOf = (fw: string) => [HAMUR, ...STARTS[fw]]

/** The modules a new Hamur app can start with. */
const EXTRAS: [module: string, label: string, note: string][] = [
  ['auth', 'Sign-in', 'Sessions, providers and guards'],
  ['db', 'Database', 'SQL database and migrations'],
  ['content', 'Content', 'Markdown and data collections'],
  ['i18n', 'Languages', 'Routing and messages for every language'],
  ['image', 'Images', 'Image optimisation and responsive images'],
  ['seo', 'SEO', 'Meta tags, sitemap and robots'],
  ['mail', 'Mail', 'Mail with transports and an outbox'],
  ['pwa', 'Installable', 'Web app manifest and service worker'],
]
export const extrasOf = (fw: string, data: CreateData) =>
  EXTRAS.filter(([name]) => data.modules[name]?.includes(fw))

/** The folder and package name of what was typed, `my-app` when nothing of it is left. */
export const appNameOf = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '-')
    .replace(/^[-._]+|-+$/g, '') || 'my-app'

/** The command that creates the app with another tool than Hamur. */
export const newAppCommand = (start: Start, name: string, manager: number, data: CreateData) =>
  [MANAGERS[manager][1], ...data.starts[start.id].map((arg) => (arg === 'app' ? name : arg))].join(
    ' ',
  )

/** The one command that creates a Hamur app with the theme, the component setup and `modules`. */
export function hamurCommand(
  c: Config,
  fw: string,
  name: string,
  modules: string[],
  manager: number,
) {
  const [tool] = MANAGERS[manager]
  return [
    tool === 'npm' ? `npm create hamur@latest ${name} --` : `${tool} create hamur ${name}`,
    `--framework ${fw}`,
    ...(modules.length > 0 ? [`--modules ${modules.join(',')}`] : []),
    `--theme ${codeOf(c)} --install`,
  ].join(' ')
}

const add = (fw: string, manager: number, tools: ProofTools, urls: string[]) =>
  `${MANAGERS[manager][1]} ${fw === 'svelte' ? tools.shadcnSvelte : tools.shadcn} add ${urls.join(' ')}`

/** The command that adds the theme. */
export function themeCommand(c: Config, fw: string, manager: number, data: CreateData, part: Part) {
  const url = `${data.origin}/r/${dirOf(fw)}/create/${codeOf(c)}.json`
  return add(fw, manager, data.tools, [part === 'all' ? url : `"${url}?only=${part}"`])
}

/** The command that adds components with the theme's icons. */
export const componentsCommand = (
  c: Config,
  names: string[],
  fw: string,
  manager: number,
  data: CreateData,
  dir = dirOf(fw),
) =>
  add(
    fw,
    manager,
    data.tools,
    names.map((name) => `${itemsAt(c, dir, data.origin)}/${name}.json`),
  )
