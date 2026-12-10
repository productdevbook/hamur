import { describe, expect, it } from 'vitest'
import { maskedInputGuideClassName, maskedInputInputClassName } from '../styles/masked-input.ts'
import { contrast, oklch, over, themeCases, themeTokens, utility } from './contrast.ts'

function guideForeground(values: Record<string, string>) {
  const color = maskedInputGuideClassName
    .split(' ')
    .find((name) => name.startsWith('text-') && name.slice(5).split('/')[0] in values)
  if (!color) {
    throw new Error(`No text-<token> color in "${maskedInputGuideClassName}"`)
  }
  return utility(color, 'text-')
}

describe('guide contrast', () => {
  it.each(themeCases)(
    "$theme $mode: the Guide's foreground has 4.5:1 against the Input's background",
    ({ theme, mode }) => {
      const values = themeTokens(theme, mode)
      const color = (token: string) => oklch(values[token])
      const page = over(color('background'), 1, [1, 1, 1])
      const fill = mode === 'dark' ? utility(maskedInputInputClassName, 'dark:bg-') : null
      const input = fill ? over(color(fill.token), fill.opacity, page) : page
      const foreground = guideForeground(values)
      const guide = over(color(foreground.token), foreground.opacity, input)
      expect(contrast(guide, input)).toBeGreaterThanOrEqual(4.5)
    },
  )
})
