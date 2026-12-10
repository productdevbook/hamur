// What the share cards (build.ts) and the brand images (brand.ts) share: the fonts, the site's
// tokens per theme, and the /components drawings' styles resolved for Takumi.
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..')

/** `--out <dir>`: the folder the images are written to, which `module.ts` serves as public files. */
export function outDir(): string {
  const i = process.argv.indexOf('--out')
  const dir = i === -1 ? undefined : process.argv[i + 1]
  if (!dir) throw new Error('og: give the folder to write to with --out <dir>')
  return dir
}
const require = createRequire(import.meta.url)

export const FONTS = [
  { name: 'Paper Mono', data: readFileSync(join(ROOT, 'public/fonts/paper-mono.woff2')) },
  {
    name: 'Inter Variable',
    data: readFileSync(
      require.resolve('@fontsource-variable/inter/files/inter-latin-opsz-normal.woff2'),
    ),
  },
]

export interface Theme {
  /** The canvas behind everything. */
  page: string
  bg: string
  fg: string
  fg2: string
  muted: string
  muted2: string
  subtle: string
  'line-strong': string
  /** A sheet's border and its dot grid. */
  line: string
  dot: string
  accent: string
}

/** The site's dark theme (app/shell.css), a step brighter for a small image. */
export const DARK: Theme = {
  page: '#0c0c0c',
  bg: '#121212',
  fg: '#ececea',
  fg2: '#d4d4d0',
  muted: '#a3a3a0',
  muted2: '#8a8a87',
  subtle: '#121212',
  'line-strong': '#3a3a38',
  line: '#2a2a28',
  dot: '#2c2c2a',
  accent: '#ececea',
}

/** The site's light theme (app/shell.css). */
export const LIGHT: Theme = {
  page: '#f8f8f6',
  bg: '#ffffff',
  fg: '#1c1c1a',
  fg2: '#30302d',
  muted: '#4c4c48',
  muted2: '#62625e',
  subtle: '#f1f1ee',
  'line-strong': '#d3d3ce',
  line: '#e2e2dd',
  dot: '#d9d9d4',
  accent: '#1c1c1a',
}

const hex = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16))
/** `color-mix(in oklab, a p%, b)` between two hex colours or `transparent`, mixed in sRGB. */
export function mix(a: string, p: number, b: string) {
  if (b === 'transparent') return `rgb(${hex(a).join(' ')} / ${p / 100})`
  const [x, y] = [hex(a), hex(b)]
  return `rgb(${x.map((v, i) => Math.round(v * (p / 100) + y[i] * (1 - p / 100))).join(' ')})`
}

const SOURCE = readFileSync(join(ROOT, 'app/lib/anatomy.css'), 'utf8')

/**
 * The drawings' styles (app/lib/anatomy.css) with every token and `color-mix()` resolved for a
 * theme: Takumi styles an SVG from its own sheet, not the page's, so each cover carries this.
 */
export function drawingCss(theme: Theme) {
  const tokens: Record<string, string> = {
    ...theme,
    'font-mono': "'Paper Mono'",
    'font-sans': "'Inter Variable'",
  }
  let css = SOURCE
  for (let last = ''; last !== css;) {
    last = css
    css = css.replace(
      /var\(--([\w-]+)(?:,\s*([^()]*(?:\([^()]*\))?[^()]*))?\)/g,
      (_, name: string, fallback?: string) => tokens[name] ?? fallback?.trim() ?? '',
    )
  }
  return css.replace(
    /color-mix\(in oklab,\s*(#\w+)\s+(\d+)%,\s*(#\w+|transparent)\)/g,
    (_, a: string, p: string, b: string) => mix(a, Number(p), b),
  )
}

/** A cover's SVG with the drawing styles inside it. */
export const styled = (svg: string, css: string) =>
  svg.replace(/^(<svg[^>]*>)/, `$1<style>${css}</style>`)

export const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)
