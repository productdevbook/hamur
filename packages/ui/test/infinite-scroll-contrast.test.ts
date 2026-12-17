import { describe, expect, it } from 'vitest'
import {
  infiniteScrollEndClassName,
  infiniteScrollErrorClassName,
  infiniteScrollLoadingClassName,
} from '../styles/infinite-scroll.ts'
import { contrast, oklch, themeCases, themeTokens } from './contrast.ts'

function textToken(classes: string, values: Record<string, string>) {
  const token = classes
    .split(' ')
    .find((name) => name.startsWith('text-') && name.slice(5) in values)
  if (!token) {
    throw new Error(`No text-<token> color in "${classes}"`)
  }
  return token.slice(5)
}

describe('state text contrast', () => {
  it.each(
    themeCases.flatMap(({ theme, mode }) => [
      { part: 'Loading', classes: infiniteScrollLoadingClassName, theme, mode },
      { part: 'Error', classes: infiniteScrollErrorClassName, theme, mode },
      { part: 'End', classes: infiniteScrollEndClassName, theme, mode },
    ]),
  )('$theme $mode: $part text has 4.5:1 against the page', ({ classes, theme, mode }) => {
    const values = themeTokens(theme, mode)
    const color = (token: string) => oklch(values[token]).rgb
    expect(contrast(color(textToken(classes, values)), color('background'))).toBeGreaterThanOrEqual(
      4.5,
    )
  })
})
