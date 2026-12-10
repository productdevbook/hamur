import * as React from 'react'
import { TagGroup } from '@base-ui/react/tag-group'
import { act, screen } from '@mui/internal-test-utils'

export const NAMES: Record<string, string> = {
  open: 'Open',
  bug: 'Bug',
  urgent: 'Urgent',
  docs: 'Docs',
}

/** Open, Bug, Urgent, Docs */
export const FILTERS = ['open', 'bug', 'urgent', 'docs'] as const

export const nameOf = (value: string) => NAMES[value] ?? `Tag ${value}`

export interface FilterOptions {
  /** Props of a Tag, by value. */
  tagProps?: Record<string, Record<string, any>>
  /** A TagRemove `remove-<value>` in every Tag: by default only when the Root has `onRemove`. */
  remove?: boolean
  /** Rendered inside TagContent after the TagRemove, by value. */
  extra?: Record<string, any>
}

export interface MoveDetails {
  items: string[]
  target: string
  position: 'before' | 'after'
}

/** The tags after the app applies a move it was told about. */
export function applyMove(tags: readonly string[], details: MoveDetails): string[] {
  const moved = tags.filter((value) => details.items.includes(value))
  const rest = tags.filter((value) => !details.items.includes(value))
  const at = rest.indexOf(details.target) + (details.position === 'after' ? 1 : 0)
  return [...rest.slice(0, at), ...moved, ...rest.slice(at)]
}

/** A Tag per value: one TagContent holding the TagText and the TagRemove. */
export function renderTags(values: readonly string[], options: FilterOptions = {}): any[] {
  return values.map((value) => (
    <TagGroup.Tag
      key={value}
      value={value}
      data-testid={`tag-${value}`}
      {...options.tagProps?.[value]}
    >
      <TagGroup.TagContent data-testid={`content-${value}`}>
        <TagGroup.TagText data-testid={`text-${value}`}>{nameOf(value)}</TagGroup.TagText>
        {options.remove ? (
          <TagGroup.TagRemove data-testid={`remove-${value}`}>×</TagGroup.TagRemove>
        ) : null}
        {options.extra?.[value]}
      </TagGroup.TagContent>
    </TagGroup.Tag>
  ))
}

/**
 * The applied filters, named "Filters", between an optional Before button and an After button,
 * with an Empty part `empty` ("No filters"), and a TagRemove in every tag when the Root has
 * `onRemove` (decision 45 warns for one without it) or `options.remove` asks. The app owns the tags: with `onRemove` it removes the
 * tags it is told about, with `onItemMove` it applies the move.
 */
export function Filters(props: {
  rootProps?: Record<string, any>
  options?: FilterOptions
  tags?: readonly string[]
  before?: boolean
}) {
  const { rootProps = {}, options = {}, tags = FILTERS, before = false } = props
  const [shown, setShown] = React.useState<string[]>([...tags])
  const { onRemove, onItemMove, ...other } = rootProps
  const handlers: Record<string, any> = {}
  if (onRemove) {
    handlers.onRemove = (removed: string[], eventDetails: unknown) => {
      onRemove(removed, eventDetails)
      setShown((previous: string[]) => previous.filter((value) => !removed.includes(value)))
    }
  }
  if (onItemMove) {
    handlers.onItemMove = (details: MoveDetails, eventDetails: unknown) => {
      onItemMove(details, eventDetails)
      setShown((previous: string[]) => applyMove(previous, details))
    }
  }
  return (
    <div data-testid="container">
      {before ? <button type="button">Before</button> : null}
      <TagGroup.Root aria-label="Filters" data-testid="group" {...handlers} {...other}>
        {renderTags(shown, { ...options, remove: options.remove ?? Boolean(onRemove) })}
        <TagGroup.Empty data-testid="empty">No filters</TagGroup.Empty>
      </TagGroup.Root>
      <button type="button">After</button>
    </div>
  )
}

export const group = () => screen.getByTestId('group')
export const tag = (value: string) => screen.getByTestId(`tag-${value}`)
export const queryTag = (value: string) => screen.queryByTestId(`tag-${value}`)
export const content = (value: string) => screen.getByTestId(`content-${value}`)
export const text = (value: string) => screen.getByTestId(`text-${value}`)
export const remove = (value: string) => screen.getByTestId(`remove-${value}`)
export const queryEmpty = () => screen.queryByTestId('empty')
export const button = (name: string) => screen.getByRole('button', { name })
const valueOf = (element: Element) => element.getAttribute('data-testid')!.replace(/^tag-/, '')
export const tags = () => screen.queryAllByRole('row').map(valueOf)
export const selected = () =>
  screen
    .queryAllByRole('row')
    .filter((element) => element.getAttribute('aria-selected') === 'true')
    .map(valueOf)
export const status = () => group().nextElementSibling as HTMLElement
export const announced = () => (status().textContent ?? '').replace(/⁠/g, '')

/** Moves focus to an element the way a reader's cursor or a script would. */
export async function focus(element: HTMLElement) {
  await act(async () => {
    element.focus()
  })
}

/** Dispatches `keydown` events on the focused element, one after the other in one task. */
export async function keysInOneTask(...keys: string[]) {
  await act(async () => {
    keys.forEach((key) => {
      ;(document.activeElement as HTMLElement).dispatchEvent(
        new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }),
      )
    })
  })
}

export async function settle() {
  await act(async () => {
    for (let index = 0; index < 5; index += 1) {
      await new Promise((resolve) => {
        setTimeout(resolve, 0)
      })
    }
  })
}

export async function wait(milliseconds: number) {
  await act(async () => {
    await new Promise((resolve) => {
      setTimeout(resolve, milliseconds)
    })
  })
}
