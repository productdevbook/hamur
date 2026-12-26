import { expect, it } from 'vitest'
import { searchHighlightContentClassName } from '../styles/search-highlight.ts'
import { contrast, oklch, themeCases, themeTokens, utility } from './contrast.ts'

it.each(themeCases)('keeps both matches legible in $theme $mode', ({ theme, mode }) => {
  const values = themeTokens(theme, mode)
  const fills = new Set<string>()
  for (const name of ['search-highlight', 'search-highlight-current']) {
    const prefix = `[&::highlight(${name})]:`
    const fill = utility(searchHighlightContentClassName, prefix + 'bg-')
    const text = utility(searchHighlightContentClassName, prefix + 'text-')
    fills.add(values[fill.token])
    const background = oklch(values[fill.token]).rgb
    expect(contrast(oklch(values[text.token]).rgb, background)).toBeGreaterThanOrEqual(4.5)
  }
  expect(fills.size).toBe(2)
})
