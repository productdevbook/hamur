import * as React from 'react'
import * as SearchHighlightModule from '@base-ui/react/search-highlight'
import { SearchField } from '@base-ui/react/search-field'
import { Accordion } from '@base-ui/react/accordion'
import { Collapsible } from '@base-ui/react/collapsible'
import { Field } from '@base-ui/react/field'
import { Form } from '@base-ui/react/form'
import { Virtualizer } from '@base-ui/react/virtualizer'
import { afterEach, beforeEach, vi } from 'vitest'
import { isJSDOM } from '#test-utils'
import { act, fireEvent, screen } from '@mui/internal-test-utils'
import { settle, tick } from '../neutral/timing'

/**
 * Shared by the Search Highlight suite. The module is read through its namespace: an adapter
 * without the port gets the unported stub, which has no `SearchHighlight`, and the suite skips
 * (`ported`) instead of failing to link.
 */
const namespace = SearchHighlightModule as Record<string, any>

export const SearchHighlight = namespace.SearchHighlight
export const ported = SearchHighlight != null

export const byTestId = (id: string) => screen.getByTestId(id)
export const root = () => byTestId('root')
export const input = () => byTestId('input') as HTMLInputElement
export const content = () => byTestId('content')
export const count = () => byTestId('count')
export const previous = () => byTestId('previous') as HTMLButtonElement
export const next = () => byTestId('next') as HTMLButtonElement
export const status = () => root().querySelector(':scope > [role="status"]') as HTMLElement
export const spoken = () => status().textContent!.replace('\u2060', '')
export const counted = () => count().textContent!.trim()

class FakeHighlight extends Set<Range> {
  priority = 0
}

const ranges = (name: string): Range[] =>
  Array.from((globalThis.CSS as any)?.highlights?.get(name) ?? ([] as Range[])).sort((a, b) =>
    (a as Range).compareBoundaryPoints(Range.START_TO_START, b as Range),
  ) as Range[]

export const marked = (name = 'search-highlight') => ranges(name).map((range) => range.toString())
export const current = (name = 'search-highlight') => ranges(`${name}-current`)[0]
/** The text of the element that holds the current match. */
export const currentIn = () => current()?.startContainer.parentElement?.textContent
export const priority = (name: string) => (globalThis.CSS as any).highlights.get(name).priority

/** jsdom has no Highlight API. */
export function useHighlights() {
  beforeEach(() => {
    if (isJSDOM) {
      vi.stubGlobal('CSS', { highlights: new Map() })
      vi.stubGlobal('Highlight', FakeHighlight)
    }
  })
  afterEach(() => {
    vi.unstubAllGlobals()
  })
}

/** The clock of the timers and the frames, installed before the render. */
export function useSearchClock() {
  beforeEach(() => {
    vi.useFakeTimers({
      toFake: [
        'setTimeout',
        'clearTimeout',
        'Date',
        'requestAnimationFrame',
        'cancelAnimationFrame',
      ],
    })
  })
  afterEach(() => {
    vi.useRealTimers()
  })
}

export async function type(value: string, element: HTMLInputElement = input()) {
  await act(async () => {
    fireEvent.input(element, { target: { value } })
  })
  await settle()
}

export async function press(key: string, init: KeyboardEventInit = {}) {
  await act(async () => {
    input().focus()
  })
  await act(async () => {
    fireEvent.keyDown(input(), { key, ...init })
  })
  await settle()
}

export async function click(element: HTMLElement) {
  await act(async () => {
    fireEvent.click(element)
  })
  await settle()
}

/** The frames and the task a step waits for after it opened something. */
export const shown = () => tick(100)

export interface FindProps {
  rootProps?: Record<string, any>
  searchProps?: Record<string, any>
  countProps?: Record<string, any>
  previousProps?: Record<string, any>
  nextProps?: Record<string, any>
  contentProps?: Record<string, any>
  lines?: string[]
  children?: React.ReactNode
}

export function Find({
  rootProps,
  searchProps,
  countProps,
  previousProps,
  nextProps,
  contentProps,
  lines,
  children,
}: FindProps) {
  return (
    <SearchHighlight.Root data-testid="root" {...rootProps}>
      <SearchHighlight.Search data-testid="search" {...searchProps}>
        <SearchField.Input data-testid="input" aria-label="Find" />
        <SearchField.Clear data-testid="clear">Clear</SearchField.Clear>
      </SearchHighlight.Search>
      <SearchHighlight.Count data-testid="count" {...countProps} />
      <SearchHighlight.Previous data-testid="previous" {...previousProps}>
        Previous
      </SearchHighlight.Previous>
      <SearchHighlight.Next data-testid="next" {...nextProps}>
        Next
      </SearchHighlight.Next>
      <SearchHighlight.Content data-testid="content" {...contentProps}>
        {children ??
          (lines ? (
            lines.map((line) => <p key={line}>{line}</p>)
          ) : (
            <React.Fragment>
              <p>
                One <b>c</b>at
              </p>
              <p>two cats</p>
            </React.Fragment>
          ))}
      </SearchHighlight.Content>
    </SearchHighlight.Root>
  )
}

export function Controlled({
  onQueryChange,
  onIndexChange,
}: {
  onQueryChange?: (query: string) => void
  onIndexChange?: (index: number) => void
}) {
  const [query, setQuery] = React.useState('')
  const [index, setIndex] = React.useState(-1)
  return (
    <div>
      <button type="button" data-testid="set-query" onClick={() => setQuery('cat')}>
        Search cat
      </button>
      <button type="button" data-testid="set-index" onClick={() => setIndex(2)}>
        Third
      </button>
      <Find
        rootProps={{
          query,
          onQueryChange(value: string) {
            onQueryChange?.(value)
            setQuery(value)
          },
          index,
          onIndexChange(value: number) {
            onIndexChange?.(value)
            setIndex(value)
          },
        }}
        lines={['cat one', 'cat two', 'cat three']}
      />
    </div>
  )
}

export function Two({ second = true }: { second?: boolean }) {
  return (
    <div>
      <SearchHighlight.Root>
        <SearchHighlight.Search>
          <SearchField.Input data-testid="first-input" aria-label="Find in first" />
        </SearchHighlight.Search>
        <SearchHighlight.Content>first cat</SearchHighlight.Content>
      </SearchHighlight.Root>
      {second ? (
        <SearchHighlight.Root>
          <SearchHighlight.Search>
            <SearchField.Input data-testid="second-input" aria-label="Find in second" />
          </SearchHighlight.Search>
          <SearchHighlight.Content>second cat</SearchHighlight.Content>
        </SearchHighlight.Root>
      ) : null}
    </div>
  )
}

export function Folded({
  rootProps,
  onOpenChange,
}: {
  rootProps?: Record<string, any>
  onOpenChange?: (open: boolean, details: { cancel(): void }) => void
}) {
  return (
    <Find rootProps={rootProps}>
      <p>shown needle</p>
      <Collapsible.Root onOpenChange={onOpenChange}>
        <Collapsible.Trigger data-testid="trigger">Keys</Collapsible.Trigger>
        <Collapsible.Panel data-testid="panel" hiddenUntilFound>
          folded needle
        </Collapsible.Panel>
      </Collapsible.Root>
      <details data-testid="details">
        <summary>More</summary>
        <p>detailed needle</p>
      </details>
    </Find>
  )
}

export function InAccordion() {
  return (
    <Find>
      <Accordion.Root>
        <Accordion.Item>
          <Accordion.Header>
            <Accordion.Trigger data-testid="trigger">Delivery</Accordion.Trigger>
          </Accordion.Header>
          <Accordion.Panel data-testid="panel" hiddenUntilFound>
            Orders leave within a day
          </Accordion.Panel>
        </Accordion.Item>
      </Accordion.Root>
    </Find>
  )
}

export const WINDOW = 5

/** A windowed list by hand: `WINDOW` rows from the one last scrolled to. */
export function Windowed({
  total = 100,
  scrolls,
  rootProps,
}: {
  total?: number
  scrolls?: (index: number) => void
  rootProps?: Record<string, any>
}) {
  const [first, setFirst] = React.useState(0)
  const source = React.useMemo(
    () => ({
      count: total,
      getText: (index: number) => `row ${index}${index % 10 === 0 ? ' needle' : ''}`,
      scrollToIndex(index: number) {
        scrolls?.(index)
        setFirst(Math.min(index, total - WINDOW))
      },
    }),
    [total, scrolls],
  )
  return (
    <Find rootProps={{ source, ...rootProps }}>
      {Array.from({ length: WINDOW }, (_, offset) => first + offset).map((index) => (
        <div key={index} data-index={index}>
          {source.getText(index)}
        </div>
      ))}
    </Find>
  )
}

const ROWS = Array.from({ length: 10000 }, (_, index) => index)
const rowText = (index: number) => `entry ${index}${index % 4000 === 3999 ? ' needle' : ''}`

export function Virtualized() {
  const actions = React.useRef<{ scrollToIndex(index: number): void } | null>(null)
  const source = React.useMemo(
    () => ({
      count: ROWS.length,
      getText: rowText,
      scrollToIndex: (index: number) => actions.current?.scrollToIndex(index),
    }),
    [],
  )
  return (
    <Find rootProps={{ source }}>
      <Virtualizer
        actionsRef={actions}
        items={ROWS}
        estimatedItemHeight={20}
        style={{ display: 'block', height: '100px', overflow: 'auto' }}
      >
        {(row: number, _index: number, props: object) => (
          <div {...props} style={{ ...(props as any).style, height: '20px' }}>
            {rowText(row)}
          </div>
        )}
      </Virtualizer>
    </Find>
  )
}

/** Forty lines of 20 px in a scroller of 100 px, "needle" in the lines given. */
export function Scrolled({
  needles = [30],
  rootProps,
}: {
  needles?: number[]
  rootProps?: Record<string, any>
}) {
  return (
    <Find
      rootProps={rootProps}
      contentProps={{
        style: { display: 'block', height: '100px', overflow: 'auto', lineHeight: '20px' },
      }}
    >
      {Array.from({ length: 40 }, (_, index) => (
        <p key={index} style={{ margin: 0 }}>
          line {index}
          {needles.includes(index) ? ' needle' : ''}
        </p>
      ))}
    </Find>
  )
}

/** A form whose field is in the Content. */
export function InForm({ onFormSubmit }: { onFormSubmit?: (values: object) => void }) {
  return (
    <Form onFormSubmit={onFormSubmit}>
      <Find>
        <Field.Root name="city">
          <Field.Label data-testid="city-label">City</Field.Label>
          <Field.Control data-testid="city" required defaultValue="Van" />
        </Field.Root>
      </Find>
      <button type="submit" data-testid="submit">
        Save
      </button>
    </Form>
  )
}

export function InField() {
  return (
    <Field.Root disabled>
      <Field.Label data-testid="outer-label">Outer</Field.Label>
      <Find />
    </Field.Root>
  )
}
