import { existsSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { contrast, oklch, over, themeCases, themeTokens, utility } from './contrast.ts'

// Read by path so the test skips, instead of failing to load, until the ui item adds the module.
const STYLES = '../styles/currency-input.ts'
const styles: Record<string, string> = existsSync(new URL(STYLES, import.meta.url))
  ? await import(/* @vite-ignore */ STYLES)
  : {}
const rootClassName = styles.currencyInputClassName
const symbolClassName = styles.currencyInputSymbolClassName

function symbolForeground(values: Record<string, string>) {
  const color = symbolClassName
    .split(' ')
    .find((name) => name.startsWith('text-') && name.slice(5).split('/')[0] in values)
  if (!color) {
    throw new Error(`No text-<token> color in "${symbolClassName}"`)
  }
  return utility(color, 'text-')
}

describe.skipIf(!rootClassName || !symbolClassName)('symbol contrast', () => {
  it.each(themeCases)(
    "$theme $mode: the Symbol's foreground has 4.5:1 against the Root's ground",
    ({ theme, mode }) => {
      const values = themeTokens(theme, mode)
      const color = (token: string) => oklch(values[token])
      const page = over(color('background'), 1, [1, 1, 1])
      const fill = mode === 'dark' ? utility(rootClassName, 'dark:bg-') : null
      const ground = fill ? over(color(fill.token), fill.opacity, page) : page
      const foreground = symbolForeground(values)
      const symbol = over(color(foreground.token), foreground.opacity, ground)
      expect(contrast(symbol, ground)).toBeGreaterThanOrEqual(4.5)
    },
  )
})
