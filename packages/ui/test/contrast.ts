import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const THEMES = join(dirname(fileURLToPath(import.meta.url)), '../tokens/themes')

export type Rgb = [number, number, number]
export interface Color {
  rgb: Rgb
  alpha: number
}

export function tokens(theme: string, selector: string) {
  const css = readFileSync(join(THEMES, `${theme}.css`), 'utf8')
  const start = css.indexOf(`${selector} {`)
  const body = css.slice(start, css.indexOf('}', start))
  return Object.fromEntries(
    [...body.matchAll(/--([\w-]+)\s*:\s*([^;]+);/g)].map(([, name, value]) => [name, value.trim()]),
  )
}

/** The theme's tokens in a mode: `:root`, with `.dark` over it in dark. */
export function themeTokens(theme: string, mode: string): Record<string, string> {
  return {
    ...tokens(theme, ':root'),
    ...(mode === 'dark' ? tokens(theme, '.dark') : {}),
  }
}

export function oklch(value: string): Color {
  const match = value.match(/^oklch\(([\d.]+) ([\d.]+) ([\d.]+)(?: \/ ([\d.]+)%)?\)$/)
  if (!match) {
    throw new Error(`Not an oklch() color: ${value}`)
  }
  const [l, c, h] = [Number(match[1]), Number(match[2]), (Number(match[3]) * Math.PI) / 180]
  const [a, b] = [c * Math.cos(h), c * Math.sin(h)]
  const lms = [
    (l + 0.3963377774 * a + 0.2158037573 * b) ** 3,
    (l - 0.1055613458 * a - 0.0638541728 * b) ** 3,
    (l - 0.0894841775 * a - 1.291485548 * b) ** 3,
  ]
  const linear = [
    4.0767416621 * lms[0] - 3.3077115913 * lms[1] + 0.2309699292 * lms[2],
    -1.2684380046 * lms[0] + 2.6097574011 * lms[1] - 0.3413193965 * lms[2],
    -0.0041960863 * lms[0] - 0.7034186147 * lms[1] + 1.707614701 * lms[2],
  ]
  const rgb = linear.map((channel) => {
    const v = Math.min(1, Math.max(0, channel))
    return v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055
  }) as Rgb
  return { rgb, alpha: match[4] ? Number(match[4]) / 100 : 1 }
}

export function over({ rgb, alpha }: Color, opacity: number, below: Rgb): Rgb {
  const a = alpha * opacity
  return rgb.map((channel, i) => channel * a + below[i] * (1 - a)) as Rgb
}

function luminance(rgb: Rgb) {
  const [r, g, b] = rgb.map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

export function contrast(a: Rgb, b: Rgb) {
  const [light, dark] = [luminance(a), luminance(b)].toSorted((x, y) => y - x)
  return (light + 0.05) / (dark + 0.05)
}

/** `<prefix><token>` or `<prefix><token>/<opacity>` in a class string, as the token and 0–1. */
export function utility(classes: string, prefix: string) {
  const escaped = prefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const match = classes.match(new RegExp(`(?:^| )${escaped}([a-z-]+)(?:/(\\d+))?(?= |$)`))
  if (!match) {
    throw new Error(`No ${prefix}<token> in "${classes}"`)
  }
  return { token: match[1], opacity: match[2] ? Number(match[2]) / 100 : 1 }
}

/** The five preset themes, light and dark. */
export const themeCases = ['neutral', 'stone', 'zinc', 'gray', 'slate'].flatMap((theme) => [
  { theme, mode: 'light' },
  { theme, mode: 'dark' },
])
