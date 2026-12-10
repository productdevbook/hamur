import { describe, expect, it } from 'vitest'
import {
  transferListItemClassName,
  transferListItemIndicatorClassName,
  transferListListClassName,
} from '../styles/transfer-list.ts'
import { contrast, oklch, over, themeCases, themeTokens, utility } from './contrast.ts'
import type { Rgb } from './contrast.ts'

function surfaces(theme: string, mode: string) {
  const values = themeTokens(theme, mode)
  const color = (token: string) => oklch(values[token])
  const page = over(color('background'), 1, [1, 1, 1])
  const fill = mode === 'dark' ? utility(transferListListClassName, 'dark:bg-') : null
  const list = fill ? over(color(fill.token), fill.opacity, page) : page
  return { color, page, list }
}

function onto(color: (token: string) => ReturnType<typeof oklch>, classes: string, prefix: string) {
  const { token, opacity } = utility(classes, prefix)
  return (below: Rgb) => over(color(token), opacity, below)
}

describe('transfer contrast', () => {
  it.each(themeCases)(
    "$theme $mode: the List's edge has 3:1 against the List and the page",
    ({ theme, mode }) => {
      const { color, page, list } = surfaces(theme, mode)
      const edge = onto(color, transferListListClassName, 'border-')(list)
      expect(Math.min(contrast(edge, list), contrast(edge, page))).toBeGreaterThanOrEqual(3)
    },
  )

  it.each(themeCases)(
    "$theme $mode: the selected item's box has 3:1 against its row, highlighted or not",
    ({ theme, mode }) => {
      const { color, list } = surfaces(theme, mode)
      const rows = ['data-selected:bg-', 'data-selected:data-highlighted:bg-'].map((prefix) =>
        onto(color, transferListItemClassName, prefix)(list),
      )
      const box = onto(color, transferListItemIndicatorClassName, 'data-selected:bg-')(list)
      expect(Math.min(...rows.map((row) => contrast(box, row)))).toBeGreaterThanOrEqual(3)
    },
  )
})
