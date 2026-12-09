import { readdirSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { compile } from '@tailwindcss/node'
import { describe, expect, it } from 'vitest'
import { registry } from '../registry.ts'
import { loadFixture } from './names.ts'

const TOKENS = join(dirname(fileURLToPath(import.meta.url)), '../tokens')
const COLORS = join(dirname(fileURLToPath(import.meta.url)), 'fixtures/shadcn/colors')

function read(path: string) {
  return readFileSync(join(TOKENS, path), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
}

/** The custom properties declared directly in the rule or at-rule whose prelude is `selector`. */
function declarations(css: string, selector: string) {
  const start = css.indexOf(`${selector} {`)
  if (start === -1) {
    throw new Error(`No "${selector}" block`)
  }
  const end = css.indexOf('}', start)
  const body = css.slice(start + selector.length + 2, end)
  return Object.fromEntries(
    [...body.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)].map(([, name, value]) => [name, value.trim()]),
  )
}

/** shadcn's base colors (BN-318): every preset theme of `tokens/themes/`. */
const THEMES = ['neutral', 'stone', 'zinc', 'gray', 'slate']
const MODES = [
  { mode: 'light', selector: ':root' },
  { mode: 'dark', selector: '.dark' },
] as const

const neutral = read('themes/neutral.css')
const base = read('base.css')
const { item } = loadFixture('neutral')
const shadcn = (mode: string) => Object.keys(item.cssVars![mode]).map((name) => `--${name}`)

/** `r/colors/<name>.json` of shadcn's registry, `cssVarsV4` (values per mode, names without `--`). */
function preset(name: string): Record<string, Record<string, string>> {
  return JSON.parse(readFileSync(join(COLORS, `${name}.json`), 'utf8')).item.cssVarsV4
}

const cases = THEMES.flatMap((theme) => MODES.map((mode) => ({ theme, ...mode })))

describe('tokens', () => {
  it('tokens/themes/ holds the five preset themes, each a theme-<name> item', () => {
    const files = readdirSync(join(TOKENS, 'themes')).map((file) => file.replace(/\.css$/, ''))
    expect(files.toSorted()).toEqual(THEMES.toSorted())
    const items = registry.filter((entry) => entry.type === 'registry:theme')
    expect(items.map((entry) => [entry.name, entry.theme?.colors]).toSorted()).toEqual(
      THEMES.map((name) => [`theme-${name}`, `tokens/themes/${name}.css`]).toSorted(),
    )
  })

  it.each(cases)(
    '$theme $selector sets every token of shadcn $mode',
    ({ theme, mode, selector }) => {
      const css = read(`themes/${theme}.css`)
      expect(Object.keys(declarations(css, selector)).toSorted()).toEqual(shadcn(mode).toSorted())
    },
  )

  it.each(cases)(
    "$theme $selector has the values of shadcn's $theme base color",
    ({ theme, mode, selector }) => {
      const css = read(`themes/${theme}.css`)
      const values = Object.fromEntries(
        Object.entries(declarations(css, selector)).map(([name, value]) => [name.slice(2), value]),
      )
      expect(values).toEqual(preset(theme)[mode])
    },
  )

  it.each(cases)('$theme $selector colors are oklch', ({ theme, selector }) => {
    const colors = Object.entries(declarations(read(`themes/${theme}.css`), selector)).filter(
      ([name]) => name !== '--radius',
    )
    expect(colors.filter(([, value]) => !value.startsWith('oklch('))).toEqual([])
  })

  it('@theme inline maps every color token and the radius scale', () => {
    const mapped = declarations(base, '@theme inline')
    const colors = Object.keys(declarations(neutral, ':root')).filter((name) => name !== '--radius')
    expect(
      Object.entries(mapped)
        .filter(([name]) => name.startsWith('--color-'))
        .toSorted(),
    ).toEqual(colors.map((name) => [`--color-${name.slice(2)}`, `var(${name})`]).toSorted())
    expect(mapped['--radius-lg']).toBe('var(--radius)')
  })

  it('compiles with Tailwind CSS v4 into utilities that read the tokens', async () => {
    const stylesheet = [
      `@import 'tailwindcss';`,
      `@import '${join(TOKENS, 'base.css')}';`,
      `@import '${join(TOKENS, 'themes/neutral.css')}';`,
    ].join('\n')
    const compiler = await compile(stylesheet, { base: TOKENS, onDependency: () => {} })
    const css = compiler.build(['bg-primary', 'rounded-lg', 'dark:bg-muted']).replace(/\s+/g, ' ')
    expect(css).toContain('.bg-primary { background-color: var(--primary); }')
    expect(css).toContain('.rounded-lg { border-radius: var(--radius); }')
    expect(css).toContain('.dark\\:bg-muted:is(.dark *) { background-color: var(--muted); }')
    expect(css).toContain('.dark { --background: oklch(0.145 0 0);')
  })
})
