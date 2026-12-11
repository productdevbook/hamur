import * as React from 'react'
import { EmojiPicker } from '@base-ui/react/emoji-picker'
import { act, screen } from '@mui/internal-test-utils'
import {
  createLargeEmojiFixture,
  emojiFixture,
} from '../../../../packages/ui-core/test/emoji-picker-fixture'

export { createLargeEmojiFixture, emojiFixture }

export const TONES = ['none', 'light', 'medium-light', 'medium', 'medium-dark', 'dark'] as const

export interface PickerOptions {
  rootProps?: Record<string, any>
  searchProps?: Record<string, any>
  viewportProps?: Record<string, any>
  categories?: readonly string[]
  tones?: boolean
  active?: boolean
}

/** A picker with every default part: the search, a clear button, categories, the grid and the skin tones. */
export function Picker(props: PickerOptions) {
  const { rootProps = {}, searchProps = {}, viewportProps = {}, categories = [], tones = true, active = false } = props
  return (
    <div data-testid="container">
      <button type="button">Before</button>
      <EmojiPicker.Root
        data-testid="root"
        data={emojiFixture}
        emojiVersion={15}
        columns={5}
        virtualized={false}
        {...rootProps}
      >
        <EmojiPicker.Search data-testid="search" {...searchProps} />
        <EmojiPicker.SearchClear data-testid="clear">Clear</EmojiPicker.SearchClear>
        {categories.length ? (
          <EmojiPicker.Categories data-testid="categories">
            {categories.map((value) => (
              <EmojiPicker.Category key={value} value={value} data-testid={`category-${value}`}>
                {value}
              </EmojiPicker.Category>
            ))}
          </EmojiPicker.Categories>
        ) : null}
        <EmojiPicker.Viewport data-testid="viewport" {...viewportProps}>
          <EmojiPicker.Loading data-testid="loading">Loading emoji</EmojiPicker.Loading>
          <EmojiPicker.Error data-testid="error">Failed</EmojiPicker.Error>
          <EmojiPicker.Empty data-testid="empty">No emoji</EmojiPicker.Empty>
          <EmojiPicker.List data-testid="list" />
        </EmojiPicker.Viewport>
        {active ? (
          <EmojiPicker.ActiveEmoji
            data-testid="active"
            render={(props: Record<string, unknown>, state: { emoji: string }) => (
              <div {...props}>{state.emoji}</div>
            )}
          />
        ) : null}
        {tones ? (
          <EmojiPicker.SkinTone data-testid="tones">
            {TONES.map((value) => (
              <EmojiPicker.SkinToneItem key={value} value={value} data-testid={`tone-${value}`} />
            ))}
          </EmojiPicker.SkinTone>
        ) : null}
      </EmojiPicker.Root>
      <button type="button">After</button>
    </div>
  )
}

export const root = () => screen.getByTestId('root')
export const search = () => screen.getByTestId('search') as HTMLInputElement
export const list = () => screen.getByTestId('list')
export const viewport = () => screen.getByTestId('viewport')
export const tone = (value: string) => screen.getByTestId(`tone-${value}`)
export const category = (value: string) => screen.getByTestId(`category-${value}`)
export const cells = () => [...list().querySelectorAll<HTMLElement>('[role="gridcell"]')]
export const queryCell = (name: string) =>
  cells().find((element) => element.getAttribute('aria-label') === name) ?? null
export const cell = (name: string) => {
  const found = queryCell(name)
  if (!found) throw new Error(`hamur tests: no emoji named ${name} is rendered`)
  return found
}
export const rowElements = () => [...list().querySelectorAll<HTMLElement>('[role="row"]')]
export const groupElements = () => [...list().querySelectorAll<HTMLElement>('[role="rowgroup"]')]
export const status = () => root().nextElementSibling as HTMLElement
export const announced = () => (status().textContent ?? '').replace(/⁠/g, '')

export async function settle() {
  await act(async () => {
    for (let index = 0; index < 5; index += 1) {
      await new Promise((resolve) => {
        setTimeout(resolve, 0)
      })
    }
  })
}

export async function focus(element: HTMLElement) {
  await act(async () => {
    element.focus()
  })
}
