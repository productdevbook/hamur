import { expect, it } from 'vitest'
import {
  inlineCompletionGhostClassName,
  inlineCompletionInputClassName,
} from '../styles/inline-completion.ts'
import { contrast, oklch, over, themeCases, themeTokens, utility } from './contrast.ts'

it.each(themeCases)(
  'keeps the suggestion and placeholder readable in $theme $mode',
  ({ theme, mode }) => {
    const values = themeTokens(theme, mode)
    const fill = utility(inlineCompletionInputClassName, 'bg-')
    const background = over(oklch(values[fill.token]), fill.opacity, [1, 1, 1])
    for (const color of [
      utility(inlineCompletionGhostClassName, 'text-'),
      utility(inlineCompletionInputClassName, 'placeholder:text-'),
    ]) {
      const text = over(oklch(values[color.token]), color.opacity, background)
      expect(contrast(text, background)).toBeGreaterThanOrEqual(4.5)
    }
  },
)
