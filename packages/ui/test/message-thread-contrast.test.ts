import { expect, it } from 'vitest'
import {
  messageThreadMessageClassName,
  messageThreadTimeClassName,
} from '../styles/message-thread.ts'
import { contrast, oklch, over, themeCases, themeTokens, utility } from './contrast.ts'

it.each(themeCases)(
  'keeps timestamps readable on incoming and outgoing messages in $theme $mode',
  ({ theme, mode }) => {
    const values = themeTokens(theme, mode)
    const opacity = Number(messageThreadTimeClassName.match(/opacity-(\d+)/)?.[1]) / 100
    for (const prefix of ['', 'data-own:']) {
      const fill = utility(messageThreadMessageClassName, prefix + 'bg-')
      const color = utility(messageThreadMessageClassName, prefix + 'text-')
      const background = over(oklch(values[fill.token]), fill.opacity, [1, 1, 1])
      const time = over(oklch(values[color.token]), opacity, background)
      expect(contrast(time, background)).toBeGreaterThanOrEqual(4.5)
    }
  },
)
