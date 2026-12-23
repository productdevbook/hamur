/** A preset's tokens on the page: as a style of one element, and as the block a reader pastes. */
import type { CSSProperties } from 'react'
import type { ThemePreset } from '../lib/ui-code'

export type Mode = 'light' | 'dark'
export type Tokens = Record<string, string>

export const declarations = (tokens: Tokens, prefix = '') =>
  Object.entries(tokens).map(([name, value]) => `--${prefix}${name}: ${value};`)

/**
 * The preset's tokens on an element, for the styled parts in it: the site renames them `--ui-*`
 * (`lib/ui-vite.ts`). A token with no dark value keeps its light one.
 */
export const presetStyle = (preset: ThemePreset, mode: Mode) =>
  Object.fromEntries(
    Object.entries(mode === 'dark' ? { ...preset.light, ...preset.dark } : preset.light).map(
      ([name, value]) => [`--ui-${name}`, value],
    ),
  ) as CSSProperties
