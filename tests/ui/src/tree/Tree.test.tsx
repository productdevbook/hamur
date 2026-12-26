import * as React from 'react'
import { describe, expect, it, onTestFinished, vi } from 'vitest'
import { Tree } from '@base-ui/react/tree'
import { Field } from '@base-ui/react/field'
import { Form } from '@base-ui/react/form'
import { Dialog } from '@base-ui/react/dialog'
import { DirectionProvider } from '@base-ui/react/direction-provider'
import { createRenderer, isJSDOM } from '#test-utils'
import { act, fireEvent, screen, waitFor } from '@mui/internal-test-utils'
import { cancelledReset } from '../neutral/formReset'

/**
 * The behavior tests of Tree. Upstream has no tree, so this file is the spec
 * (`docs/design/log/tree.md`, the 28 decisions, on top of section 5 of `tree-research.md`, whose
 * 5.13 lists the titles): it is written once in the neutral form and runs on every adapter and on
 * the React mirror.
 *
 * Items are found by `data-testid` (`item-<value>`), so a broken accessible name fails its own
 * test only. Tests that need layout (drop positions) or `beforematch` run in a browser only.
 */

const NAMES: Record<string, string> = {
  docs: 'Docs',
  intro: 'Intro.md',
  api: 'API',
  'api-tree': 'Tree.md',
  'api-select': 'Select.md',
  reports: 'Reports',
  q3: 'Q3.pdf',
  q4: 'Q4.pdf',
  readme: 'Readme.md',
  summary: 'ReportsQ3 summary.txt',
  notes: 'Notes.txt',
  a: 'Alpha',
  b: 'Beta',
  c: 'Gamma',
  d: 'Delta',
  e: 'Epsilon.txt',
  a1: 'Alpha one',
  b1: 'Beta one',
  c1: 'Gamma one',
  d1: 'Delta one',
  archive: 'Archive',
  y2024: '2024',
  old: 'Old.pdf',
  report: 'Report.pdf',
}

const CHILDREN: Record<string, readonly string[]> = {
  docs: ['intro', 'api'],
  api: ['api-tree', 'api-select'],
  reports: ['q3', 'q4'],
  a: ['a1'],
  b: ['b1'],
  c: ['c1'],
  d: ['d1'],
  archive: ['y2024'],
  y2024: ['old'],
}

/**
 * Docs
 *   Intro.md
 *   API
 *     Tree.md
 *     Select.md
 * Reports
 *   Q3.pdf
 *   Q4.pdf
 * Readme.md
 */
const ROOTS = ['docs', 'reports', 'readme'] as const

interface NodeOptions {
  toggle?: boolean
  indicator?: boolean
  disabled?: readonly string[]
  itemProps?: Record<string, Record<string, any>>
  contentProps?: Record<string, Record<string, any>>
  groupProps?: Record<string, any>
  children?: Record<string, readonly string[]>
  extra?: Record<string, any>
}

/** The nested shape: an Item per value, its children in a Group. */
function renderNodes(values: readonly string[], options: NodeOptions = {}): any[] {
  const children = options.children ?? CHILDREN
  return values.map((value) => (
    <Tree.Item
      key={value}
      value={value}
      disabled={options.disabled?.includes(value) ? true : undefined}
      data-testid={`item-${value}`}
      {...options.itemProps?.[value]}
    >
      <Tree.ItemContent data-testid={`content-${value}`} {...options.contentProps?.[value]}>
        {options.toggle === false ? null : <Tree.ItemToggle data-testid={`toggle-${value}`} />}
        {options.indicator ? (
          <Tree.ItemIndicator keepMounted data-testid={`indicator-${value}`} />
        ) : null}
        <Tree.ItemText>{NAMES[value]}</Tree.ItemText>
        {options.extra?.[value]}
      </Tree.ItemContent>
      {children[value] ? (
        <Tree.Group data-testid={`group-${value}`} {...options.groupProps}>
          {renderNodes(children[value], options)}
        </Tree.Group>
      ) : null}
    </Tree.Item>
  ))
}

function Files(props: {
  rootProps?: Record<string, any>
  options?: NodeOptions
  roots?: readonly string[]
}) {
  const { rootProps = {}, options = {}, roots = ROOTS } = props
  return (
    <div data-testid="container">
      <Tree.Root aria-label="Files" data-testid="tree" {...rootProps}>
        {renderNodes(roots, options)}
      </Tree.Root>
      <button type="button">After</button>
    </div>
  )
}

/** The whole tree as data, for the cases where unmounted items must be known. */
const DATA = {
  items: ROOTS,
  getItemChildren: (value: string) => CHILDREN[value],
  itemToStringLabel: (value: string) => NAMES[value],
}

const tree = () => screen.getByRole('tree')
const item = (value: string) => screen.getByTestId(`item-${value}`)
const queryItem = (value: string) => screen.queryByTestId(`item-${value}`)
const content = (value: string) => screen.getByTestId(`content-${value}`)
const toggle = (value: string) => screen.getByTestId(`toggle-${value}`)
const indicator = (value: string) => screen.getByTestId(`indicator-${value}`)
const valueOf = (element: Element) => element.getAttribute('data-testid')!.replace(/^item-/, '')
const visible = () => screen.queryAllByRole('treeitem').map(valueOf)
const withAttribute = (name: string, expected: string) =>
  screen
    .queryAllByRole('treeitem')
    .filter((element) => element.getAttribute(name) === expected)
    .map(valueOf)
const selected = () => withAttribute('aria-selected', 'true')
const checked = () => withAttribute('aria-checked', 'true')
const sorted = (values: readonly string[]) => values.toSorted()
const status = () => tree().nextElementSibling as HTMLElement
const announced = () => (status().textContent ?? '').replace(/⁠/g, '')
const submitted = (form: HTMLFormElement) => Array.from(new FormData(form).entries())

async function settle() {
  await act(async () => {
    for (let index = 0; index < 5; index += 1) {
      await new Promise((resolve) => {
        setTimeout(resolve, 0)
      })
    }
  })
}

function deferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (error: unknown) => void
  const promise = new Promise<T>((done, fail) => {
    resolve = done
    reject = fail
  })
  return { promise, resolve, reject }
}

function fireBeforeMatch(element: Element) {
  return fireEvent(element, new window.Event('beforematch', { bubbles: true, cancelable: false }))
}

/** A row's lazy children: `load` decides when and what; the app keeps what it returned. */
function Lazy(props: {
  load: (value: string, options: { signal: AbortSignal }) => Promise<string[]>
  rootProps?: Record<string, any>
  /** Also hand the tree its data: `getItemChildren` is `null` for Reports until it loads. */
  data?: boolean
}) {
  const { load, rootProps = {}, data = false } = props
  const [loaded, setLoaded] = React.useState<Record<string, string[]>>({})
  const loadChildren = async (value: string, options: { signal: AbortSignal }) => {
    const children = await load(value, options)
    setLoaded((previous: Record<string, string[]>) => ({ ...previous, [value]: children }))
    return children
  }
  return (
    <div>
      <Tree.Root
        aria-label="Files"
        loadChildren={loadChildren}
        {...(data
          ? {
              items: ['reports', 'readme'],
              getItemChildren: (value: string) =>
                value === 'reports' ? (loaded.reports ?? null) : undefined,
            }
          : {})}
        {...rootProps}
      >
        <Tree.Item value="reports" expandable data-testid="item-reports">
          <Tree.ItemContent data-testid="content-reports">
            <Tree.ItemToggle data-testid="toggle-reports" />
            <Tree.ItemIndicator keepMounted data-testid="indicator-reports" />
            <Tree.ItemText>Reports</Tree.ItemText>
          </Tree.ItemContent>
          {loaded.reports?.length ? (
            <Tree.Group data-testid="group-reports">
              {loaded.reports.map((value) => (
                <Tree.Item key={value} value={value} data-testid={`item-${value}`}>
                  <Tree.ItemContent>
                    <Tree.ItemText>{NAMES[value]}</Tree.ItemText>
                  </Tree.ItemContent>
                </Tree.Item>
              ))}
            </Tree.Group>
          ) : null}
        </Tree.Item>
        <Tree.Item value="readme" data-testid="item-readme">
          <Tree.ItemContent>
            <Tree.ItemText>Readme.md</Tree.ItemText>
          </Tree.ItemContent>
        </Tree.Item>
      </Tree.Root>
    </div>
  )
}

/** The visible rows of the flat shape, as an app computes them from its data. */
function visibleRows(values: readonly string[], expanded: readonly string[]): string[] {
  return values.flatMap((value) => [
    value,
    ...(CHILDREN[value] && expanded.includes(value) ? visibleRows(CHILDREN[value], expanded) : []),
  ])
}

/** The flat shape over the file data, its expansion kept by the app. */
function FlatFiles(props: {
  defaultExpanded?: string[]
  onExpandedChange?: (...args: any[]) => void
}) {
  const [expanded, setExpanded] = React.useState<string[]>(props.defaultExpanded ?? [])
  const rows = visibleRows(ROOTS, expanded)
  return (
    <Tree.Root
      aria-label="Files"
      virtualized
      {...DATA}
      expanded={expanded}
      onExpandedChange={(next: string[], details: unknown) => {
        props.onExpandedChange?.(next, details)
        setExpanded(next)
      }}
    >
      {rows.map((value, index) => (
        <Tree.Item key={value} value={value} index={index} data-testid={`item-${value}`}>
          <Tree.ItemContent>
            <Tree.ItemText>{NAMES[value]}</Tree.ItemText>
          </Tree.ItemContent>
        </Tree.Item>
      ))}
    </Tree.Root>
  )
}

const MANY = Array.from({ length: 1000 }, (_, index) => `row-${index + 1}`)
const WINDOW = 8
const windowFor = (index: number) => Math.min(Math.max(index - 3, 0), MANY.length - WINDOW)

/** 1,000 root rows of which `WINDOW` are mounted; the window follows `onItemHighlighted`. */
function Windowed(props: {
  first: number
  onHighlighted: (item: unknown, details: { index: number }) => void
  rootProps?: Record<string, any>
}) {
  const { first, onHighlighted, rootProps = {} } = props
  const [requested, setRequested] = React.useState<number | null>(null)
  const start = requested ?? first
  const data: typeof MANY = rootProps.items ?? MANY
  return (
    <Tree.Root
      aria-label="Rows"
      items={MANY}
      getItemChildren={() => undefined}
      itemToStringLabel={(value: string) => `Row ${value.slice(4)}`}
      virtualized
      onItemHighlighted={(value: unknown, details: { index: number }) => {
        onHighlighted(value, details)
        setRequested(windowFor(details.index))
      }}
      {...rootProps}
    >
      {data.slice(start, start + WINDOW).map((value, offset) => (
        <Tree.Item key={value} value={value} index={start + offset} data-testid={`item-${value}`}>
          <Tree.ItemContent>
            <Tree.ItemText>{`Row ${start + offset + 1}`}</Tree.ItemText>
          </Tree.ItemContent>
        </Tree.Item>
      ))}
    </Tree.Root>
  )
}

/** Report.pdf, Archive (2024 (Old.pdf)), Notes.txt, for moves. */
const MOVE_ROOTS = ['report', 'archive', 'notes'] as const

function dragEventOf(type: string, dataTransfer: DataTransfer, x: number, y: number) {
  return new DragEvent(type, {
    bubbles: true,
    cancelable: true,
    dataTransfer,
    clientX: x,
    clientY: y,
  })
}

function pointIn(target: Element, where: 'before' | 'inside' | 'after') {
  const rect = target.getBoundingClientRect()
  const y =
    where === 'before'
      ? rect.top + rect.height * 0.1
      : where === 'after'
        ? rect.bottom - rect.height * 0.1
        : rect.top + rect.height / 2
  return { x: rect.left + rect.width / 2, y }
}

/** A native drag started on `source`'s row. */
async function startDrag(source: Element) {
  const dataTransfer = new DataTransfer()
  const rect = source.getBoundingClientRect()
  await fireEvent(
    source,
    dragEventOf('dragstart', dataTransfer, rect.left + 4, rect.top + rect.height / 2),
  )
  return dataTransfer
}

/** The drag entering and moving over a part of `target`'s row. */
async function dragOver(
  target: Element,
  where: 'before' | 'inside' | 'after',
  dataTransfer: DataTransfer,
) {
  const { x, y } = pointIn(target, where)
  await fireEvent(target, dragEventOf('dragenter', dataTransfer, x, y))
  await fireEvent(target, dragEventOf('dragover', dataTransfer, x, y))
}

/** A whole drag of `source`'s row dropped on a part of `target`'s row. */
async function dragRow(source: Element, target: Element, where: 'before' | 'inside' | 'after') {
  const dataTransfer = await startDrag(source)
  await dragOver(target, where, dataTransfer)
  const { x, y } = pointIn(target, where)
  await fireEvent(target, dragEventOf('drop', dataTransfer, x, y))
  await fireEvent(source, dragEventOf('dragend', dataTransfer, x, y))
}

function Controlled() {
  const [expanded, setExpanded] = React.useState<string[]>([])
  return (
    <Tree.Root aria-label="Files" expanded={expanded} onExpandedChange={setExpanded}>
      {renderNodes(ROOTS)}
    </Tree.Root>
  )
}

function Movable(props: { rootProps?: Record<string, any>; options?: NodeOptions }) {
  return (
    <Files
      roots={MOVE_ROOTS}
      rootProps={{ allowMove: true, ...props.rootProps }}
      options={props.options}
    />
  )
}

function Toggled(props: { roots: readonly string[] }) {
  return (
    <Tree.Root aria-label="Files">
      {renderNodes(props.roots)}
      <Tree.Empty data-testid="empty">No files</Tree.Empty>
    </Tree.Root>
  )
}

describe('<Tree />', () => {
  const { render } = createRenderer()

  describe('roles and ARIA', () => {
    it('reads moved siblings before the observer runs', async () => {
      const { user } = await render(<Files />)
      await user.tab()
      const current = item('docs')
      expect(current).toHaveFocus()
      await act(async () => {
        item('reports').before(item('readme'))
        current.dispatchEvent(
          new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }),
        )
      })
      expect(item('readme')).toHaveFocus()
    })

    it('updates positions and navigation for keyed siblings reordered below focus', async () => {
      const { user, setProps } = await render(<Files />)

      await user.tab()
      expect(item('docs')).toHaveFocus()
      await setProps({ roots: ['docs', 'readme', 'reports'] })
      await settle()
      expect(item('readme')).toHaveAttribute('aria-posinset', '2')
      await user.keyboard('{ArrowDown}')
      expect(item('readme')).toHaveFocus()
    })

    it('the tree has role="tree", is named by its Field.Label, and every item has role="treeitem", aria-level, aria-posinset and aria-setsize matching its place', async () => {
      await render(
        <Field.Root>
          <Field.Label data-testid="label">Files</Field.Label>
          <Files rootProps={{ 'aria-label': undefined, defaultExpanded: ['docs', 'api'] }} />
        </Field.Root>,
      )

      expect(tree().getAttribute('aria-labelledby')).toBe(screen.getByTestId('label').id)
      expect(screen.getByRole('tree', { name: 'Files' })).toBe(tree())
      const places: Record<string, [number, number, number]> = {
        docs: [1, 1, 3],
        intro: [2, 1, 2],
        api: [2, 2, 2],
        'api-tree': [3, 1, 2],
        'api-select': [3, 2, 2],
        reports: [1, 2, 3],
        readme: [1, 3, 3],
      }
      expect(visible()).toEqual(Object.keys(places))
      Object.entries(places).forEach(([value, [level, posinset, setsize]]) => {
        expect(item(value)).toHaveAttribute('role', 'treeitem')
        expect(item(value)).toHaveAttribute('aria-level', String(level))
        expect(item(value)).toHaveAttribute('aria-posinset', String(posinset))
        expect(item(value)).toHaveAttribute('aria-setsize', String(setsize))
      })
    })

    it('names each item by its ItemContent, not by the text of its group', async () => {
      await render(<Files rootProps={{ defaultExpanded: ['docs'] }} />)

      expect(item('docs').getAttribute('aria-labelledby')).toBe(content('docs').id)
      expect(screen.getByRole('treeitem', { name: 'Docs' })).toBe(item('docs'))
    })

    it('has a vertical orientation, no aria-activedescendant and no tab stop of its own', async () => {
      await render(<Files />)

      expect(tree()).toHaveAttribute('aria-orientation', 'vertical')
      expect(tree()).toHaveAttribute('data-orientation', 'vertical')
      expect(tree()).not.toHaveAttribute('aria-activedescendant')
      expect(tree()).not.toHaveAttribute('aria-multiselectable')
      expect(tree()).not.toHaveAttribute('aria-disabled')
      expect(tree()).not.toHaveAttribute('aria-required')
      expect(tree().tabIndex).toBe(-1)
    })

    it('reflects the root flags in ARIA and data attributes, with no aria-readonly', async () => {
      await render(
        <Files
          rootProps={{
            multiple: true,
            cascade: true,
            disabled: true,
            readOnly: true,
            required: true,
          }}
        />,
      )

      expect(tree()).toHaveAttribute('aria-multiselectable', 'true')
      expect(tree()).toHaveAttribute('aria-disabled', 'true')
      expect(tree()).toHaveAttribute('aria-required', 'true')
      expect(tree()).not.toHaveAttribute('aria-readonly')
      expect(tree()).toHaveAttribute('data-multiple')
      expect(tree()).toHaveAttribute('data-cascade')
      expect(tree()).toHaveAttribute('data-disabled')
      expect(tree()).toHaveAttribute('data-readonly')
      expect(tree()).toHaveAttribute('data-required')
    })

    it('a parent has aria-expanded="false" then "true", and a leaf has no aria-expanded', async () => {
      const { user } = await render(<Files />)

      expect(item('docs')).toHaveAttribute('aria-expanded', 'false')
      expect(item('readme')).not.toHaveAttribute('aria-expanded')
      await user.click(toggle('docs'))
      expect(item('docs')).toHaveAttribute('aria-expanded', 'true')
      expect(item('intro')).not.toHaveAttribute('aria-expanded')
      expect(item('api')).toHaveAttribute('aria-expanded', 'false')
    })

    it('every selectable item has aria-selected="false" or "true", and an item with selectable={false} has neither', async () => {
      await render(
        <Files
          rootProps={{ defaultValue: 'readme' }}
          options={{ itemProps: { reports: { selectable: false } } }}
        />,
      )

      expect(item('readme')).toHaveAttribute('aria-selected', 'true')
      expect(item('docs')).toHaveAttribute('aria-selected', 'false')
      expect(item('reports')).not.toHaveAttribute('aria-selected')
      expect(item('reports')).not.toHaveAttribute('aria-checked')
    })

    it('declares no selection state with selectable={false} on the root, unless an item sets selectable', async () => {
      await render(
        <Files
          rootProps={{ selectable: false }}
          options={{ itemProps: { readme: { selectable: true } } }}
        />,
      )

      expect(item('docs')).not.toHaveAttribute('aria-selected')
      expect(item('reports')).not.toHaveAttribute('aria-selected')
      expect(item('readme')).toHaveAttribute('aria-selected', 'false')
    })

    it('with cascade, items use aria-checked, never aria-selected, and a parent of one checked child of two is mixed', async () => {
      await render(
        <Files
          rootProps={{
            multiple: true,
            cascade: true,
            defaultValue: ['q3'],
            defaultExpanded: ['reports'],
          }}
        />,
      )

      screen.getAllByRole('treeitem').forEach((element) => {
        expect(element).not.toHaveAttribute('aria-selected')
        expect(element).toHaveAttribute('aria-checked')
      })
      expect(item('q3')).toHaveAttribute('aria-checked', 'true')
      expect(item('q4')).toHaveAttribute('aria-checked', 'false')
      expect(item('reports')).toHaveAttribute('aria-checked', 'mixed')
      expect(item('reports')).toHaveAttribute('data-indeterminate')
      expect(item('q3')).toHaveAttribute('data-checked')
      expect(item('docs')).toHaveAttribute('aria-checked', 'false')
    })

    it('marks items with data-leaf, data-level, data-expanded and data-selected', async () => {
      await render(<Files rootProps={{ defaultExpanded: ['docs'], defaultValue: 'intro' }} />)

      expect(item('readme')).toHaveAttribute('data-leaf')
      expect(item('docs')).not.toHaveAttribute('data-leaf')
      expect(item('docs')).toHaveAttribute('data-expanded')
      expect(item('reports')).not.toHaveAttribute('data-expanded')
      expect(item('intro')).toHaveAttribute('data-level', '2')
      expect(item('intro')).toHaveAttribute('data-selected')
      expect(item('docs')).not.toHaveAttribute('data-selected')
    })

    it('mirrors the item state on ItemContent and sets --tree-item-level', async () => {
      await render(<Files rootProps={{ defaultExpanded: ['docs', 'api'], defaultValue: 'api' }} />)

      expect(content('api')).toHaveAttribute('data-expanded')
      expect(content('api')).toHaveAttribute('data-selected')
      expect(content('api')).not.toHaveAttribute('role')
      expect(content('docs').style.getPropertyValue('--tree-item-level')).toBe('1')
      expect(content('api-tree').style.getPropertyValue('--tree-item-level')).toBe('3')
    })

    it('renders ItemToggle hidden from assistive technology, unfocusable, and for parents only unless keepMounted', async () => {
      await render(
        <Tree.Root aria-label="Files">
          <Tree.Item value="docs">
            <Tree.ItemContent>
              <Tree.ItemToggle data-testid="parent-toggle" />
              Docs
            </Tree.ItemContent>
            <Tree.Group>
              <Tree.Item value="intro">
                <Tree.ItemContent>
                  <Tree.ItemToggle data-testid="leaf-toggle" />
                  Intro
                </Tree.ItemContent>
              </Tree.Item>
            </Tree.Group>
          </Tree.Item>
          <Tree.Item value="readme">
            <Tree.ItemContent>
              <Tree.ItemToggle data-testid="leaf-toggle-a" />
              <Tree.ItemToggle keepMounted data-testid="leaf-toggle-kept" />
              Readme
            </Tree.ItemContent>
          </Tree.Item>
        </Tree.Root>,
      )

      const parentToggle = screen.getByTestId('parent-toggle')
      expect(parentToggle).toHaveAttribute('aria-hidden', 'true')
      expect(parentToggle).not.toHaveAttribute('tabindex')
      expect(parentToggle.tagName).toBe('SPAN')
      expect(screen.queryByTestId('leaf-toggle-a')).toBe(null)
      expect(screen.getByTestId('leaf-toggle-kept')).toHaveAttribute('data-leaf')
    })

    it('renders ItemIndicator hidden from assistive technology, only for selected items unless keepMounted', async () => {
      await render(
        <Tree.Root aria-label="Files" defaultValue="a">
          <Tree.Item value="a">
            <Tree.ItemContent>
              Alpha
              <Tree.ItemIndicator data-testid="a" />
            </Tree.ItemContent>
          </Tree.Item>
          <Tree.Item value="b">
            <Tree.ItemContent>
              Beta
              <Tree.ItemIndicator data-testid="b" />
              <Tree.ItemIndicator keepMounted data-testid="b-kept" />
            </Tree.ItemContent>
          </Tree.Item>
        </Tree.Root>,
      )

      expect(screen.getByTestId('a')).toHaveAttribute('aria-hidden', 'true')
      expect(screen.getByTestId('a')).toHaveAttribute('data-selected')
      expect(screen.queryByTestId('b')).toBe(null)
      expect(screen.getByTestId('b-kept')).not.toHaveAttribute('data-selected')
    })

    it('renders each Group with role="group" inside its item, with data-open', async () => {
      await render(<Files rootProps={{ defaultExpanded: ['docs'] }} />)

      const group = screen.getByTestId('group-docs')
      expect(group).toHaveAttribute('role', 'group')
      expect(group.parentElement).toBe(item('docs'))
      expect(group).toHaveAttribute('data-open')
      expect(item('intro').parentElement).toBe(group)
    })

    it('sets aria-current="page" and data-active on an active item', async () => {
      await render(<Files options={{ itemProps: { readme: { active: true } } }} />)

      expect(item('readme')).toHaveAttribute('aria-current', 'page')
      expect(item('readme')).toHaveAttribute('data-active')
      expect(item('docs')).not.toHaveAttribute('aria-current')
    })

    it('marks a disabled item and its descendants with aria-disabled and data-disabled', async () => {
      await render(
        <Files rootProps={{ defaultExpanded: ['docs', 'api'] }} options={{ disabled: ['api'] }} />,
      )

      expect(item('api')).toHaveAttribute('aria-disabled', 'true')
      expect(item('api')).toHaveAttribute('data-disabled')
      expect(item('api-tree')).toHaveAttribute('aria-disabled', 'true')
      expect(item('api-select')).toHaveAttribute('data-disabled')
      expect(item('intro')).not.toHaveAttribute('aria-disabled')
      expect(item('docs')).not.toHaveAttribute('data-disabled')
    })

    it('forwards the id prop and lets render replace the element', async () => {
      await render(
        <Tree.Root id="my-tree" render={<section />} aria-label="Files">
          <Tree.Item value="a">
            <Tree.ItemContent>A</Tree.ItemContent>
          </Tree.Item>
        </Tree.Root>,
      )

      expect(tree().tagName).toBe('SECTION')
      expect(tree()).toHaveAttribute('id', 'my-tree')
    })
  })

  describe('nested and flat shapes', () => {
    it('unmounts a collapsed group by default', async () => {
      const { user } = await render(<Files rootProps={{ defaultExpanded: ['docs'] }} />)

      expect(screen.getByTestId('group-docs')).toBeInTheDocument()
      await user.click(toggle('docs'))
      expect(screen.queryByTestId('group-docs')).toBe(null)
      expect(queryItem('intro')).toBe(null)
    })

    it('keeps a collapsed group mounted and hidden with keepMounted, and keeps its items out of the navigation', async () => {
      const { user } = await render(<Files options={{ groupProps: { keepMounted: true } }} />)

      const group = screen.getByTestId('group-docs')
      expect(group).toHaveAttribute('hidden')
      expect(group).toHaveAttribute('data-closed')
      expect(queryItem('intro')).not.toBe(null)

      await user.tab()
      expect(item('docs')).toHaveFocus()
      await user.keyboard('{ArrowDown}')
      expect(item('reports')).toHaveFocus()
    })

    it('hides a collapsed group with hidden="until-found" with hiddenUntilFound', async () => {
      await render(<Files options={{ groupProps: { hiddenUntilFound: true } }} />)

      expect(screen.getByTestId('group-docs')).toHaveAttribute('hidden', 'until-found')
    })

    it.skipIf(isJSDOM)(
      'a find-in-page beforematch inside a hiddenUntilFound group expands its parents with reason none',
      async () => {
        const onExpandedChange = vi.fn()
        await render(
          <Files
            rootProps={{ onExpandedChange }}
            options={{ groupProps: { hiddenUntilFound: true } }}
          />,
        )

        expect(item('docs')).toHaveAttribute('aria-expanded', 'false')
        await fireBeforeMatch(screen.getByTestId('group-api'))
        await waitFor(() => {
          expect(item('docs')).toHaveAttribute('aria-expanded', 'true')
        })
        expect(item('api')).toHaveAttribute('aria-expanded', 'true')
        expect(onExpandedChange).toHaveBeenCalled()
        const [expanded, details] = onExpandedChange.mock.calls.at(-1)!
        expect(sorted(expanded)).toEqual(['api', 'docs'])
        expect(details.reason).toBe('none')
      },
    )

    it('in the flat shape, renders the items as children of the tree and declares level, position and size from items', async () => {
      await render(<FlatFiles defaultExpanded={['docs']} />)

      expect(screen.queryAllByRole('group')).toHaveLength(0)
      screen.getAllByRole('treeitem').forEach((element) => {
        expect(element.parentElement).toBe(tree())
      })
      expect(item('intro')).toHaveAttribute('aria-level', '2')
      expect(item('intro')).toHaveAttribute('aria-posinset', '1')
      expect(item('intro')).toHaveAttribute('aria-setsize', '2')
      expect(item('api')).toHaveAttribute('aria-expanded', 'false')
      expect(item('reports')).toHaveAttribute('aria-level', '1')
      expect(item('reports')).toHaveAttribute('aria-posinset', '2')
      expect(item('reports')).toHaveAttribute('aria-setsize', '3')
      expect(item('readme')).not.toHaveAttribute('aria-expanded')
    })

    it('in the flat shape, Right expands a closed parent and focuses its first child on the next Right', async () => {
      const onExpandedChange = vi.fn()
      const { user } = await render(<FlatFiles onExpandedChange={onExpandedChange} />)

      await user.tab()
      await user.keyboard('{ArrowDown}')
      expect(item('reports')).toHaveFocus()
      await user.keyboard('{ArrowRight}')
      expect(onExpandedChange).toHaveBeenCalledTimes(1)
      expect(onExpandedChange.mock.calls[0][0]).toEqual(['reports'])
      expect(item('reports')).toHaveFocus()
      expect(item('q3')).toHaveAttribute('aria-level', '2')
      await user.keyboard('{ArrowRight}')
      expect(item('q3')).toHaveFocus()
      await user.keyboard('{ArrowLeft}')
      expect(item('reports')).toHaveFocus()
    })

    it('in the flat shape with 1,000 items, End focuses item 1,000 through onItemHighlighted, and the item keeps focus after scrolling it out of view and back', async () => {
      const onItemHighlighted = vi.fn()
      const { user, setProps } = await render(
        <Windowed first={0} onHighlighted={onItemHighlighted} />,
      )

      await user.tab()
      expect(item('row-1')).toHaveFocus()
      expect(queryItem('row-1000')).toBe(null)

      await user.keyboard('{End}')
      expect(onItemHighlighted).toHaveBeenCalledTimes(1)
      expect(onItemHighlighted.mock.calls[0][0]).toBe('row-1000')
      expect(onItemHighlighted.mock.calls[0][1]).toMatchObject({ index: 999 })
      expect(item('row-1000')).toHaveFocus()
      expect(item('row-1000')).toHaveAttribute('aria-posinset', '1000')
      expect(item('row-1000')).toHaveAttribute('aria-setsize', '1000')
      expect(item('row-1000')).toHaveAttribute('aria-level', '1')

      await setProps({ first: 0 })
      await user.keyboard('{Home}')
      expect(item('row-1')).toHaveFocus()
      await user.keyboard('{ArrowDown}{ArrowDown}')
      expect(item('row-3')).toHaveFocus()
    })

    it('restores focus by value after sorting offscreen rows', async () => {
      const { user, setProps } = await render(<Windowed first={0} onHighlighted={vi.fn()} />)
      await user.tab()
      expect(item('row-1')).toHaveFocus()
      await setProps({ first: 40 })
      const data = [MANY[1], MANY[0], ...MANY.slice(2)]
      await setProps({ first: 0, rootProps: { items: data } })
      await waitFor(() => expect(item('row-1')).toHaveFocus())
    })

    it('in the flat shape, returns focus to a row that unmounted and mounted again', async () => {
      const { user, setProps } = await render(<Windowed first={0} onHighlighted={() => {}} />)

      await user.tab()
      await user.keyboard('{ArrowDown}{ArrowDown}')
      expect(item('row-3')).toHaveFocus()

      await setProps({ first: 500 })
      expect(queryItem('row-3')).toBe(null)
      await setProps({ first: 0 })
      await waitFor(() => {
        expect(item('row-3')).toHaveFocus()
      })
    })

    it('in the flat shape, typeahead reaches a row that is not mounted', async () => {
      const onItemHighlighted = vi.fn()
      const { user } = await render(
        <Windowed
          first={0}
          onHighlighted={onItemHighlighted}
          rootProps={{
            itemToStringLabel: (value: string) => (value === 'row-700' ? 'Zed' : value),
          }}
        />,
      )

      await user.tab()
      await user.keyboard('z')
      expect(onItemHighlighted).toHaveBeenLastCalledWith(
        'row-700',
        expect.objectContaining({ index: 699 }),
      )
      expect(item('row-700')).toHaveFocus()
    })
  })

  describe('focus and the tab stop', () => {
    it('Tab focuses the selected item; with the selected item inside a collapsed parent, Tab focuses that parent', async () => {
      const first = await render(
        <Files rootProps={{ ...DATA, defaultValue: 'q3', defaultExpanded: ['reports'] }} />,
      )
      await first.user.tab()
      expect(item('q3')).toHaveFocus()
      first.unmount()

      const second = await render(<Files rootProps={{ ...DATA, defaultValue: 'q3' }} />)
      expect(item('reports')).toHaveAttribute('tabindex', '0')
      await second.user.tab()
      expect(item('reports')).toHaveFocus()
    })

    it('puts the tab stop on the active item before the selected one', async () => {
      await render(
        <Files
          rootProps={{ defaultValue: 'docs' }}
          options={{ itemProps: { readme: { active: true } } }}
        />,
      )

      expect(item('readme')).toHaveAttribute('tabindex', '0')
      expect(item('docs')).toHaveAttribute('tabindex', '-1')
    })

    it('puts the tab stop on the first enabled item when nothing is selected', async () => {
      await render(<Files options={{ disabled: ['docs'] }} />)

      expect(item('reports')).toHaveAttribute('tabindex', '0')
      expect(item('docs')).toHaveAttribute('tabindex', '-1')
      expect(item('readme')).toHaveAttribute('tabindex', '-1')
    })

    it('after moving focus, tabbing away and back, focus returns to the last focused item', async () => {
      const { user } = await render(<Files />)

      await user.tab()
      await user.keyboard('{ArrowDown}')
      expect(item('reports')).toHaveFocus()
      await user.tab()
      expect(screen.getByRole('button', { name: 'After' })).toHaveFocus()
      await user.tab({ shift: true })
      expect(item('reports')).toHaveFocus()
    })

    it('collapsing the parent of the focused item with a click moves the tab stop to the parent', async () => {
      const { user } = await render(<Files rootProps={{ defaultExpanded: ['docs'] }} />)

      await user.tab()
      await user.keyboard('{ArrowDown}')
      expect(item('intro')).toHaveFocus()
      await user.click(toggle('docs'))
      expect(queryItem('intro')).toBe(null)
      expect(item('docs')).toHaveAttribute('tabindex', '0')
      await user.tab()
      await user.tab({ shift: true })
      expect(item('docs')).toHaveFocus()
    })

    it('a controlled collapse of an ancestor of the focused item moves focus to that ancestor', async () => {
      const { user, setProps } = await render(<Files rootProps={{ expanded: ['docs', 'api'] }} />)

      await user.tab()
      await user.keyboard('{ArrowDown}{ArrowDown}{ArrowDown}')
      expect(item('api-tree')).toHaveFocus()
      await setProps({ rootProps: { expanded: [] } })
      expect(item('docs')).toHaveAttribute('tabindex', '0')
      await waitFor(() => {
        expect(item('docs')).toHaveFocus()
      })
    })

    it('moves the tab stop to the collapsed ancestor of the last focused item, kept mounted, while focus is outside', async () => {
      const { user, setProps } = await render(
        <Files
          rootProps={{ expanded: ['docs', 'api'] }}
          options={{ groupProps: { keepMounted: true } }}
        />,
      )

      await user.tab()
      await user.keyboard('{ArrowDown}{ArrowDown}{ArrowDown}')
      expect(item('api-tree')).toHaveFocus()
      await user.tab()
      expect(screen.getByRole('button', { name: 'After' })).toHaveFocus()
      await setProps({
        rootProps: { expanded: [] },
        options: { groupProps: { keepMounted: true } },
      })
      expect(queryItem('api-tree')).not.toBe(null)
      expect(item('docs')).toHaveAttribute('tabindex', '0')
      expect(item('api-tree')).toHaveAttribute('tabindex', '-1')
      await user.tab({ shift: true })
      expect(item('docs')).toHaveFocus()
    })

    it('moves the tab stop to the next sibling when the focused item is removed, else the previous one', async () => {
      const { user, setProps } = await render(<Files />)

      await user.tab()
      await user.keyboard('{ArrowDown}')
      expect(item('reports')).toHaveFocus()
      await setProps({ roots: ['docs', 'readme'] })
      expect(item('readme')).toHaveAttribute('tabindex', '0')
      expect(item('docs')).toHaveAttribute('tabindex', '-1')

      await user.click(content('readme'))
      await setProps({ roots: ['docs'] })
      expect(item('docs')).toHaveAttribute('tabindex', '0')
    })

    it('takes no focus on mount', async () => {
      await render(<Files rootProps={{ defaultValue: 'readme' }} />)
      expect(document.body).toHaveFocus()
    })

    it('marks the focused item with data-highlighted and reports it with onHighlightChange, and null when focus leaves', async () => {
      const onHighlightChange = vi.fn()
      const { user } = await render(<Files rootProps={{ onHighlightChange }} />)

      expect(item('docs')).not.toHaveAttribute('data-highlighted')
      await user.tab()
      expect(item('docs')).toHaveAttribute('data-highlighted')
      expect(onHighlightChange).toHaveBeenLastCalledWith('docs')
      await user.keyboard('{ArrowDown}')
      expect(item('docs')).not.toHaveAttribute('data-highlighted')
      expect(item('reports')).toHaveAttribute('data-highlighted')
      expect(onHighlightChange).toHaveBeenLastCalledWith('reports')
      await user.tab()
      expect(onHighlightChange).toHaveBeenLastCalledWith(null)
    })

    it('moves focus to highlightedValue only while focus is inside the tree', async () => {
      const { user, setProps } = await render(<Files rootProps={{ highlightedValue: 'docs' }} />)

      await setProps({ rootProps: { highlightedValue: 'readme' } })
      expect(item('readme')).not.toHaveFocus()

      await user.tab()
      await setProps({ rootProps: { highlightedValue: 'reports' } })
      expect(item('reports')).toHaveFocus()
    })
  })

  describe('keyboard navigation', () => {
    it('moves through the visible items with Down and Up, disabled items included, past the children of closed parents', async () => {
      const { user } = await render(
        <Files rootProps={{ defaultExpanded: ['docs'] }} options={{ disabled: ['intro'] }} />,
      )

      await user.tab()
      expect(item('docs')).toHaveFocus()
      await user.keyboard('{ArrowDown}')
      expect(item('intro')).toHaveFocus()
      await user.keyboard('{ArrowDown}')
      expect(item('api')).toHaveFocus()
      await user.keyboard('{ArrowDown}')
      expect(item('reports')).toHaveFocus()
      await user.keyboard('{ArrowUp}{ArrowUp}')
      expect(item('intro')).toHaveFocus()
    })

    it('Down on the last visible item does nothing, and wraps with loopFocus', async () => {
      const first = await render(<Files />)
      await first.user.tab()
      await first.user.keyboard('{ArrowUp}')
      expect(item('docs')).toHaveFocus()
      await first.user.keyboard('{End}{ArrowDown}')
      expect(item('readme')).toHaveFocus()
      first.unmount()

      const second = await render(<Files rootProps={{ loopFocus: true }} />)
      await second.user.tab()
      await second.user.keyboard('{End}{ArrowDown}')
      expect(item('docs')).toHaveFocus()
      await second.user.keyboard('{ArrowUp}')
      expect(item('readme')).toHaveFocus()
    })

    it('Right on a closed parent expands it and keeps focus; Right again focuses its first child; Left on that child focuses the parent; Left on the parent collapses it', async () => {
      const onExpandedChange = vi.fn()
      const { user } = await render(<Files rootProps={{ onExpandedChange }} />)

      await user.tab()
      await user.keyboard('{ArrowRight}')
      expect(item('docs')).toHaveAttribute('aria-expanded', 'true')
      expect(item('docs')).toHaveFocus()
      expect(onExpandedChange).toHaveBeenCalledTimes(1)
      expect(onExpandedChange.mock.calls[0][0]).toEqual(['docs'])
      expect(onExpandedChange.mock.calls[0][1].reason).toBe('keyboard')

      await user.keyboard('{ArrowRight}')
      expect(item('intro')).toHaveFocus()
      expect(onExpandedChange).toHaveBeenCalledTimes(1)

      await user.keyboard('{ArrowLeft}')
      expect(item('docs')).toHaveFocus()
      expect(item('docs')).toHaveAttribute('aria-expanded', 'true')

      await user.keyboard('{ArrowLeft}')
      expect(item('docs')).toHaveAttribute('aria-expanded', 'false')
      expect(item('docs')).toHaveFocus()
      expect(onExpandedChange.mock.calls[1][0]).toEqual([])
    })

    it('Left on a leaf focuses its parent, Left on a closed child parent focuses its parent, and Left on a root leaf or closed root does nothing', async () => {
      const { user } = await render(<Files rootProps={{ defaultExpanded: ['docs'] }} />)

      await user.tab()
      await user.keyboard('{ArrowDown}{ArrowDown}')
      expect(item('api')).toHaveFocus()
      await user.keyboard('{ArrowLeft}')
      expect(item('docs')).toHaveFocus()

      await user.keyboard('{ArrowDown}{ArrowLeft}')
      expect(item('docs')).toHaveFocus()

      await user.keyboard('{End}{ArrowLeft}')
      expect(item('readme')).toHaveFocus()
      await user.keyboard('{ArrowUp}{ArrowLeft}')
      expect(item('reports')).toHaveFocus()
      expect(item('reports')).toHaveAttribute('aria-expanded', 'false')
    })

    it('Right on a leaf does nothing', async () => {
      const onExpandedChange = vi.fn()
      const { user } = await render(<Files rootProps={{ onExpandedChange }} />)

      await user.tab()
      await user.keyboard('{End}{ArrowRight}')
      expect(item('readme')).toHaveFocus()
      expect(onExpandedChange).not.toHaveBeenCalled()
    })

    it('Home focuses the first item, and End focuses the last visible item without expanding a closed one', async () => {
      const onExpandedChange = vi.fn()
      const { user } = await render(
        <Files roots={['docs', 'reports']} rootProps={{ onExpandedChange }} />,
      )

      await user.tab()
      await user.keyboard('{End}')
      expect(item('reports')).toHaveFocus()
      expect(item('reports')).toHaveAttribute('aria-expanded', 'false')
      expect(onExpandedChange).not.toHaveBeenCalled()
      await user.keyboard('{Home}')
      expect(item('docs')).toHaveFocus()
    })

    it('moves ten visible items with PageDown and PageUp, clamps at the ends and does not select', async () => {
      const values = Array.from({ length: 25 }, (_, index) => `n${index}`)
      values.forEach((value, index) => {
        NAMES[value] = `Node ${index}`
      })
      onTestFinished(() => values.forEach((value) => delete NAMES[value]))
      const onValueChange = vi.fn()
      const { user } = await render(<Files roots={values} rootProps={{ onValueChange }} />)

      await user.tab()
      await user.keyboard('{PageDown}')
      expect(item('n10')).toHaveFocus()
      await user.keyboard('{PageDown}{PageDown}')
      expect(item('n24')).toHaveFocus()
      await user.keyboard('{PageUp}')
      expect(item('n14')).toHaveFocus()
      await user.keyboard('{PageUp}{PageUp}')
      expect(item('n0')).toHaveFocus()
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('* expands every closed sibling and keeps focus, in one onExpandedChange, and the status reads "3 items expanded"', async () => {
      const onExpandedChange = vi.fn()
      const { user } = await render(
        <Files
          roots={['a', 'b', 'c', 'd', 'e']}
          rootProps={{ onExpandedChange }}
          options={{ disabled: ['d'] }}
        />,
      )

      await user.tab()
      await user.keyboard('{End}')
      expect(item('e')).toHaveFocus()
      await user.keyboard('*')
      expect(item('e')).toHaveFocus()
      expect(onExpandedChange).toHaveBeenCalledTimes(1)
      expect(sorted(onExpandedChange.mock.calls[0][0])).toEqual(['a', 'b', 'c'])
      expect(onExpandedChange.mock.calls[0][1].reason).toBe('keyboard')
      expect(item('a')).toHaveAttribute('aria-expanded', 'true')
      expect(item('d')).toHaveAttribute('aria-expanded', 'false')
      await waitFor(() => {
        expect(announced()).toBe('3 items expanded')
      })
    })

    it.each([
      { name: 'the numpad', init: { key: '*', code: 'NumpadMultiply' } },
      { name: 'Shift+8', init: { key: '*', code: 'Digit8', shiftKey: true } },
    ])('* from $name expands the closed siblings', async ({ init }) => {
      const { user } = await render(<Files roots={['a', 'b', 'e']} />)

      await user.tab()
      await fireEvent.keyDown(item('a'), init)
      expect(item('a')).toHaveAttribute('aria-expanded', 'true')
      expect(item('b')).toHaveAttribute('aria-expanded', 'true')
      expect(item('a')).toHaveFocus()
    })

    it('* expands only the siblings of the focused item, not their descendants', async () => {
      const { user } = await render(<Files />)

      await user.tab()
      await user.keyboard('*')
      expect(item('docs')).toHaveAttribute('aria-expanded', 'true')
      expect(item('reports')).toHaveAttribute('aria-expanded', 'true')
      expect(item('api')).toHaveAttribute('aria-expanded', 'false')
    })

    it('Tab leaves the tree from any item', async () => {
      const { user } = await render(<Files rootProps={{ defaultExpanded: ['docs'] }} />)

      await user.tab()
      await user.keyboard('{ArrowDown}')
      await user.tab()
      expect(screen.getByRole('button', { name: 'After' })).toHaveFocus()
    })

    it('Escape does nothing outside a move', async () => {
      const onValueChange = vi.fn()
      const onExpandedChange = vi.fn()
      const { user } = await render(
        <Files
          rootProps={{
            multiple: true,
            defaultValue: ['docs', 'readme'],
            defaultExpanded: ['docs'],
            onValueChange,
            onExpandedChange,
          }}
        />,
      )

      await user.tab()
      await user.keyboard('{ArrowDown}{Escape}')
      expect(item('intro')).toHaveFocus()
      expect(selected()).toEqual(['docs', 'readme'])
      expect(item('docs')).toHaveAttribute('aria-expanded', 'true')
      expect(onValueChange).not.toHaveBeenCalled()
      expect(onExpandedChange).not.toHaveBeenCalled()
    })

    describe('prop: orientation', () => {
      it('horizontal sets aria-orientation, moves with Right and Left, and expands and collapses with Down and Up', async () => {
        const { user } = await render(<Files rootProps={{ orientation: 'horizontal' }} />)

        expect(tree()).toHaveAttribute('aria-orientation', 'horizontal')
        expect(tree()).toHaveAttribute('data-orientation', 'horizontal')
        await user.tab()
        await user.keyboard('{ArrowRight}')
        expect(item('reports')).toHaveFocus()
        await user.keyboard('{ArrowLeft}')
        expect(item('docs')).toHaveFocus()
        await user.keyboard('{ArrowDown}')
        expect(item('docs')).toHaveAttribute('aria-expanded', 'true')
        expect(item('docs')).toHaveFocus()
        await user.keyboard('{ArrowDown}')
        expect(item('intro')).toHaveFocus()
        await user.keyboard('{ArrowUp}')
        expect(item('docs')).toHaveFocus()
        await user.keyboard('{ArrowUp}')
        expect(item('docs')).toHaveAttribute('aria-expanded', 'false')
      })
    })

    it('in RTL, Right collapses and Left expands', async () => {
      const { user } = await render(
        <DirectionProvider direction="rtl">
          <Files />
        </DirectionProvider>,
      )

      await user.tab()
      await user.keyboard('{ArrowLeft}')
      expect(item('docs')).toHaveAttribute('aria-expanded', 'true')
      await user.keyboard('{ArrowLeft}')
      expect(item('intro')).toHaveFocus()
      await user.keyboard('{ArrowRight}')
      expect(item('docs')).toHaveFocus()
      await user.keyboard('{ArrowRight}')
      expect(item('docs')).toHaveAttribute('aria-expanded', 'false')
    })
  })

  describe('typeahead', () => {
    it('typing "re" focuses "Reports"', async () => {
      const { user } = await render(<Files />)

      await user.tab()
      await user.keyboard('re')
      expect(item('reports')).toHaveFocus()
    })

    it('never matches the text inside a child of "Reports"', async () => {
      const { user } = await render(
        <Files
          roots={['reports', 'summary', 'notes']}
          rootProps={{ defaultExpanded: ['reports'] }}
        />,
      )

      await user.tab()
      await user.keyboard('{End}')
      expect(item('notes')).toHaveFocus()
      // "Reports" with the text of its open group would read "ReportsQ3.pdfQ4.pdf".
      await user.keyboard('reportsq3')
      expect(item('summary')).toHaveFocus()
    })

    it('typeahead skips items inside closed parents and wraps to the first match', async () => {
      const { user } = await render(<Files />)

      await user.tab()
      await user.keyboard('q')
      expect(item('docs')).toHaveFocus()
      await user.keyboard('{End}')
      await new Promise((resolve) => {
        setTimeout(resolve, 800)
      })
      await user.keyboard('d')
      expect(item('docs')).toHaveFocus()
    })

    it('reads the label prop first, then ItemText, then ItemContent', async () => {
      const { user } = await render(
        <Tree.Root aria-label="Animals">
          <Tree.Item value="start" data-testid="item-start">
            <Tree.ItemContent>Start</Tree.ItemContent>
          </Tree.Item>
          <Tree.Item value="labelled" label="zebra" data-testid="item-labelled">
            <Tree.ItemContent>
              <Tree.ItemText>Apple</Tree.ItemText>
            </Tree.ItemContent>
          </Tree.Item>
          <Tree.Item value="text" data-testid="item-text">
            <Tree.ItemContent>
              <span>x-</span>
              <Tree.ItemText>Yak</Tree.ItemText>
            </Tree.ItemContent>
          </Tree.Item>
          <Tree.Item value="content" data-testid="item-content">
            <Tree.ItemContent>Walrus</Tree.ItemContent>
          </Tree.Item>
          <Tree.Item value="apricot" data-testid="item-apricot">
            <Tree.ItemContent>
              <Tree.ItemText>Apricot</Tree.ItemText>
            </Tree.ItemContent>
          </Tree.Item>
        </Tree.Root>,
      )

      await user.tab()
      await user.keyboard('z')
      expect(item('labelled')).toHaveFocus()
      await user.keyboard('{Home}')
      await new Promise((resolve) => {
        setTimeout(resolve, 800)
      })
      await user.keyboard('a')
      expect(item('apricot')).toHaveFocus()
      await new Promise((resolve) => {
        setTimeout(resolve, 800)
      })
      await user.keyboard('y')
      expect(item('text')).toHaveFocus()
      await user.keyboard('{Home}')
      await new Promise((resolve) => {
        setTimeout(resolve, 800)
      })
      // ItemContent reads "x-Yak"; ItemText comes first.
      await user.keyboard('x')
      expect(item('start')).toHaveFocus()
      await new Promise((resolve) => {
        setTimeout(resolve, 800)
      })
      await user.keyboard('w')
      expect(item('content')).toHaveFocus()
    })

    it('does not select the item it moves to', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Files rootProps={{ onValueChange }} />)

      await user.tab()
      await user.keyboard('r')
      expect(item('reports')).toHaveFocus()
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('treats Space as part of the typed text while typing', async () => {
      NAMES['pine'] = 'Pine apple'
      NAMES['pear'] = 'Pear'
      onTestFinished(() => {
        delete NAMES['pine']
        delete NAMES['pear']
      })
      const onValueChange = vi.fn()
      const { user } = await render(
        <Files roots={['readme', 'pine', 'pear']} rootProps={{ onValueChange }} />,
      )

      await user.tab()
      await user.keyboard('pine a')
      expect(item('pine')).toHaveFocus()
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('typing in an input inside an item inserts the text and moves no focus', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Files
          rootProps={{ onValueChange }}
          options={{ extra: { readme: <input aria-label="Rename" defaultValue="" /> } }}
        />,
      )

      const input = screen.getByRole('textbox', { name: 'Rename' })
      await act(async () => {
        input.focus()
      })
      await user.keyboard('re *{Enter}{ArrowDown}')
      expect(input).toHaveFocus()
      expect((input as HTMLInputElement).value).toBe('re *')
      expect(onValueChange).not.toHaveBeenCalled()
      expect(item('docs')).toHaveAttribute('aria-expanded', 'false')
    })

    it.each([{ modifier: 'Control' }, { modifier: 'Meta' }])(
      'plain a reaches typeahead, $modifier+A selects all',
      async ({ modifier }) => {
        const onValueChange = vi.fn()
        const { user } = await render(
          <Files roots={['readme', 'a', 'b']} rootProps={{ multiple: true, onValueChange }} />,
        )

        await user.tab()
        await user.keyboard('a')
        expect(item('a')).toHaveFocus()
        expect(onValueChange).not.toHaveBeenCalled()

        await user.keyboard(`{${modifier}>}a{/${modifier}}`)
        expect(onValueChange).toHaveBeenCalledTimes(1)
        expect(sorted(onValueChange.mock.calls[0][0])).toEqual(['a', 'b', 'readme'])
        expect(item('a')).toHaveFocus()
      },
    )
  })

  describe('selection', () => {
    it('starts at focus after removing the range anchor', async () => {
      const roots = ['reports', 'readme', 'a', 'notes']
      const { user, setProps } = await render(
        <Files roots={roots} rootProps={{ multiple: true }} />,
      )
      await user.click(content('notes'))
      await user.keyboard(' {Home}')
      expect(item('reports')).toHaveFocus()
      await setProps({ roots: roots.slice(0, -1) })
      expect(item('reports')).toHaveFocus()
      await user.keyboard('{Shift>}{ArrowDown}{ArrowDown}{/Shift}')
      expect(selected()).toEqual(['reports', 'readme', 'a'])
    })

    it('does not keep the anchor of a canceled first range', async () => {
      const onValueChange = vi.fn().mockImplementationOnce((_value, details) => details.cancel())
      const { user } = await render(<Files rootProps={{ multiple: true, onValueChange }} />)
      await user.tab()
      await user.keyboard('{Shift>}{ArrowDown}{/Shift}')
      expect(selected()).toEqual([])
      await user.keyboard('{Shift>}{ArrowDown}{/Shift}')
      expect(selected()).toEqual(['reports', 'readme'])
    })

    it('discards the anchor of a refused controlled press', async () => {
      const onValueChange = vi.fn((_value, details) => {
        if (customElements.get('hamur-tree')) details.cancel()
      })
      const rootProps = { multiple: true, value: [], onValueChange }
      const { user } = await render(<Files rootProps={rootProps} />)
      await user.click(content('docs'))
      await user.keyboard('{Shift>}')
      await user.click(content('readme'))
      await user.keyboard('{/Shift}')
      expect(onValueChange.mock.calls[1][0]).toEqual(['readme'])
    })

    it('is uncontrolled with defaultValue and selects on click with a pointer reason and the item', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Files rootProps={{ defaultValue: 'readme', onValueChange }} />)

      expect(selected()).toEqual(['readme'])
      await user.click(content('reports'))
      expect(selected()).toEqual(['reports'])
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(onValueChange.mock.calls[0][0]).toBe('reports')
      expect(onValueChange.mock.calls[0][1].reason).toBe('pointer')
      expect(onValueChange.mock.calls[0][1].item).toBe('reports')
    })

    it('selects nothing by default', async () => {
      await render(<Files />)
      expect(selected()).toEqual([])
    })

    it('ignores a click on the selected item in single mode', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Files rootProps={{ defaultValue: 'readme', onValueChange }} />)

      await user.click(content('readme'))
      expect(selected()).toEqual(['readme'])
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('keeps a controlled value until the prop changes', async () => {
      const onValueChange = vi.fn()
      const { user, setProps } = await render(
        <Files rootProps={{ value: 'readme', onValueChange }} />,
      )

      await user.click(content('docs'))
      expect(onValueChange.mock.calls[0][0]).toBe('docs')
      expect(selected()).toEqual(['readme'])
      await setProps({ rootProps: { value: 'docs', onValueChange } })
      expect(selected()).toEqual(['docs'])
    })

    it('does not update an uncontrolled tree when the change is canceled', async () => {
      const { user } = await render(
        <Files
          rootProps={{
            defaultValue: 'readme',
            onValueChange: (_value: unknown, details: { cancel(): void }) => details.cancel(),
          }}
        />,
      )

      await user.click(content('reports'))
      expect(selected()).toEqual(['readme'])
    })

    it('compares object values with isItemEqualToValue', async () => {
      await render(
        <Tree.Root
          aria-label="Users"
          value={{ id: 2 }}
          isItemEqualToValue={(itemValue: { id: number }, value: { id: number }) =>
            itemValue.id === value.id
          }
        >
          <Tree.Item value={{ id: 1 }} data-testid="item-one">
            <Tree.ItemContent>One</Tree.ItemContent>
          </Tree.Item>
          <Tree.Item value={{ id: 2 }} data-testid="item-two">
            <Tree.ItemContent>Two</Tree.ItemContent>
          </Tree.Item>
        </Tree.Root>,
      )

      expect(item('two')).toHaveAttribute('aria-selected', 'true')
      expect(item('one')).toHaveAttribute('aria-selected', 'false')
    })

    it('Enter selects in single mode and the navigation keys never change the selection', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Files rootProps={{ defaultValue: 'readme', onValueChange }} />)

      await user.tab()
      expect(item('readme')).toHaveFocus()
      await user.keyboard(
        '{Home}{ArrowRight}{ArrowRight}{ArrowDown}{ArrowLeft}{End}{PageUp}{ArrowDown}',
      )
      expect(item('intro')).toHaveFocus()
      expect(onValueChange).not.toHaveBeenCalled()
      expect(selected()).toEqual(['readme'])

      await user.keyboard('{Enter}')
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(onValueChange.mock.calls[0][0]).toBe('intro')
      expect(onValueChange.mock.calls[0][1].reason).toBe('keyboard')
      expect(selected()).toEqual(['intro'])
    })

    it('Space selects the focused item in single mode', async () => {
      const { user } = await render(<Files />)

      await user.tab()
      await user.keyboard('{ArrowDown} ')
      expect(selected()).toEqual(['reports'])
    })

    it('Enter and Space on an item that is not selectable toggle a parent and change no value', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Files rootProps={{ selectable: false, onValueChange }} />)

      await user.tab()
      await user.keyboard('{Enter}')
      expect(item('docs')).toHaveAttribute('aria-expanded', 'true')
      await user.keyboard(' ')
      expect(item('docs')).toHaveAttribute('aria-expanded', 'false')
      expect(onValueChange).not.toHaveBeenCalled()
    })

    describe('prop: expandOnPress', () => {
      it('a press on a parent row selects it and toggles its expansion by default', async () => {
        const onExpandedChange = vi.fn()
        const { user } = await render(<Files rootProps={{ onExpandedChange }} />)

        await user.click(content('docs'))
        expect(selected()).toEqual(['docs'])
        expect(item('docs')).toHaveAttribute('aria-expanded', 'true')
        expect(onExpandedChange.mock.calls[0][1].reason).toBe('pointer')
        expect(item('docs')).toHaveFocus()
        await user.click(content('docs'))
        expect(item('docs')).toHaveAttribute('aria-expanded', 'false')
      })

      it('a press on a parent row only selects with expandOnPress={false}', async () => {
        const { user } = await render(<Files rootProps={{ expandOnPress: false }} />)

        await user.click(content('docs'))
        expect(selected()).toEqual(['docs'])
        expect(item('docs')).toHaveAttribute('aria-expanded', 'false')
        await user.click(toggle('docs'))
        expect(item('docs')).toHaveAttribute('aria-expanded', 'true')
      })

      it.each([{ modifier: 'Shift' }, { modifier: 'Control' }, { modifier: 'Meta' }])(
        'a $modifier press in multiple never toggles the expansion',
        async ({ modifier }) => {
          const { user } = await render(<Files rootProps={{ multiple: true }} />)

          await user.click(content('readme'))
          await user.keyboard(`{${modifier}>}`)
          await user.click(content('docs'))
          await user.keyboard(`{/${modifier}}`)
          expect(selected()).toContain('docs')
          expect(item('docs')).toHaveAttribute('aria-expanded', 'false')
        },
      )
    })

    it('a click on ItemToggle only toggles the expansion', async () => {
      const onValueChange = vi.fn()
      const onExpandedChange = vi.fn()
      const { user } = await render(<Files rootProps={{ onValueChange, onExpandedChange }} />)

      await user.click(toggle('docs'))
      expect(item('docs')).toHaveAttribute('aria-expanded', 'true')
      expect(onExpandedChange.mock.calls[0][1].reason).toBe('pointer')
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('a click on ItemIndicator in multiple toggles the item without replacing the selection or expanding it', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Files
          rootProps={{ multiple: true, defaultValue: ['readme'], onValueChange }}
          options={{ indicator: true }}
        />,
      )

      await user.click(indicator('docs'))
      expect(selected()).toEqual(['docs', 'readme'])
      expect(item('docs')).toHaveAttribute('aria-expanded', 'false')
      await user.click(indicator('docs'))
      expect(selected()).toEqual(['readme'])
    })

    it('a click inside a nested item belongs to the innermost item only', async () => {
      const onValueChange = vi.fn()
      const onExpandedChange = vi.fn()
      const { user } = await render(
        <Files rootProps={{ defaultExpanded: ['docs'], onValueChange, onExpandedChange }} />,
      )

      await user.click(content('intro'))
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(onValueChange.mock.calls[0][0]).toBe('intro')
      expect(onExpandedChange).not.toHaveBeenCalled()
      expect(item('docs')).toHaveAttribute('aria-expanded', 'true')
      expect(item('intro')).toHaveFocus()
    })

    describe('prop: multiple', () => {
      it('toggles items on click and reports arrays', async () => {
        const onValueChange = vi.fn()
        const { user } = await render(<Files rootProps={{ multiple: true, onValueChange }} />)

        await user.click(content('readme'))
        await user.click(content('reports'))
        expect(sorted(selected())).toEqual(['readme', 'reports'])
        expect(sorted(onValueChange.mock.calls[1][0])).toEqual(['readme', 'reports'])
        await user.click(content('readme'))
        expect(selected()).toEqual(['reports'])
      })

      it('Space and Enter toggle the focused item', async () => {
        const { user } = await render(
          <Files rootProps={{ multiple: true, defaultValue: ['docs'] }} />,
        )

        await user.tab()
        await user.keyboard(' ')
        expect(selected()).toEqual([])
        await user.keyboard('{ArrowDown}{Enter}')
        expect(selected()).toEqual(['reports'])
        await user.keyboard('{Enter}')
        expect(selected()).toEqual([])
      })

      it('Shift+Down twice then Shift+Up once leaves two items selected', async () => {
        const onValueChange = vi.fn()
        const { user } = await render(
          <Files rootProps={{ multiple: true, defaultValue: ['docs'], onValueChange }} />,
        )

        await user.tab()
        await user.keyboard('{Shift>}{ArrowDown}{ArrowDown}{/Shift}')
        expect(item('readme')).toHaveFocus()
        expect(selected()).toEqual(['docs', 'reports', 'readme'])
        await user.keyboard('{Shift>}{ArrowUp}{/Shift}')
        expect(item('reports')).toHaveFocus()
        expect(selected()).toEqual(['docs', 'reports'])
        expect(onValueChange.mock.calls.at(-1)![1].reason).toBe('keyboard')
      })

      it('Shift+click after a Shift+click extends from the same anchor', async () => {
        const { user } = await render(
          <Files rootProps={{ multiple: true, defaultExpanded: ['docs'] }} />,
        )

        await user.click(content('intro'))
        await user.keyboard('{Shift>}')
        await user.click(content('readme'))
        expect(selected()).toEqual(['intro', 'api', 'reports', 'readme'])
        await user.click(content('api'))
        await user.keyboard('{/Shift}')
        expect(selected()).toEqual(['intro', 'api'])
      })

      it('Ctrl+click toggles one item and keeps the rest', async () => {
        const { user } = await render(
          <Files rootProps={{ multiple: true, defaultValue: ['docs', 'readme'] }} />,
        )

        await user.keyboard('{Control>}')
        await user.click(content('docs'))
        await user.keyboard('{/Control}')
        expect(selected()).toEqual(['readme'])
      })

      it('Shift+Space selects the range from the anchor, which focus does not move', async () => {
        const { user } = await render(
          <Files rootProps={{ multiple: true, defaultExpanded: ['docs'] }} />,
        )

        await user.click(content('intro'))
        await user.keyboard('{ArrowDown}{ArrowDown}')
        expect(item('reports')).toHaveFocus()
        expect(selected()).toEqual(['intro'])
        await user.keyboard('{Shift>} {/Shift}')
        expect(selected()).toEqual(['intro', 'api', 'reports'])
      })

      it('Ctrl+Shift+End and Ctrl+Shift+Home select to the last and the first visible item', async () => {
        const onValueChange = vi.fn()
        const { user } = await render(
          <Files
            rootProps={{
              multiple: true,
              expandOnPress: false,
              defaultExpanded: ['docs'],
              onValueChange,
            }}
          />,
        )

        await user.click(content('api'))
        await user.keyboard('{Control>}{Shift>}{End}{/Shift}{/Control}')
        expect(item('readme')).toHaveFocus()
        expect(selected()).toEqual(['api', 'reports', 'readme'])
        await user.keyboard('{Control>}{Shift>}{Home}{/Shift}{/Control}')
        expect(item('docs')).toHaveFocus()
        expect(selected()).toEqual(['docs', 'intro', 'api'])
        expect(onValueChange).toHaveBeenCalledTimes(3)
      })

      it('Shift+Home and Shift+End extend the range', async () => {
        const { user } = await render(
          <Files rootProps={{ multiple: true, expandOnPress: false }} />,
        )

        await user.click(content('reports'))
        await user.keyboard('{Shift>}{End}{/Shift}')
        expect(selected()).toEqual(['reports', 'readme'])
        await user.keyboard('{Shift>}{Home}{/Shift}')
        expect(selected()).toEqual(['docs', 'reports'])
      })

      it('a range skips disabled items', async () => {
        const { user } = await render(
          <Files
            rootProps={{ multiple: true, expandOnPress: false }}
            options={{ disabled: ['reports'] }}
          />,
        )

        await user.click(content('docs'))
        await user.keyboard('{Shift>}{End}{/Shift}')
        expect(selected()).toEqual(['docs', 'readme'])
      })

      it.each([{ modifier: 'Control' }, { modifier: 'Meta' }])(
        '$modifier+A selects the visible enabled items only, and announces it',
        async ({ modifier }) => {
          const onValueChange = vi.fn()
          const { user } = await render(
            <Files
              rootProps={{ multiple: true, defaultExpanded: ['docs'], onValueChange }}
              options={{ disabled: ['readme'] }}
            />,
          )

          await user.tab()
          await user.keyboard(`{${modifier}>}a{/${modifier}}`)
          expect(onValueChange).toHaveBeenCalledTimes(1)
          expect(sorted(onValueChange.mock.calls[0][0])).toEqual([
            'api',
            'docs',
            'intro',
            'reports',
          ])
          expect(onValueChange.mock.calls[0][1].reason).toBe('keyboard')
          await waitFor(() => {
            expect(announced()).toBe('4 items selected')
          })
        },
      )

      it('Ctrl+A clears the visible items when all of them are selected, and announces it', async () => {
        const { user } = await render(
          <Files
            rootProps={{ multiple: true, defaultValue: ['docs', 'reports', 'readme', 'q3'] }}
          />,
        )

        await user.tab()
        await user.keyboard('{Control>}a{/Control}')
        expect(selected()).toEqual([])
        await waitFor(() => {
          expect(announced()).toBe('Selection cleared')
        })
      })

      it('keeps a selected item selected when a collapse hides it', async () => {
        const { user } = await render(
          <Files rootProps={{ multiple: true, defaultExpanded: ['docs'] }} />,
        )

        await user.click(content('intro'))
        await user.click(toggle('docs'))
        await user.click(toggle('docs'))
        expect(item('intro')).toHaveAttribute('aria-selected', 'true')
      })

      it('does not select all in single mode', async () => {
        const onValueChange = vi.fn()
        const { user } = await render(<Files rootProps={{ onValueChange }} />)

        await user.tab()
        await user.keyboard('{Control>}a{/Control}')
        expect(onValueChange).not.toHaveBeenCalled()
      })

      it('does not deselect the last item with disallowEmptySelection', async () => {
        const onValueChange = vi.fn()
        const { user } = await render(
          <Files
            rootProps={{
              multiple: true,
              disallowEmptySelection: true,
              defaultValue: ['docs', 'readme'],
              onValueChange,
            }}
          />,
        )

        await user.click(content('readme'))
        expect(selected()).toEqual(['docs'])
        await user.keyboard('{Control>}')
        await user.click(content('docs'))
        await user.keyboard('{/Control}')
        expect(selected()).toEqual(['docs'])
        expect(onValueChange).toHaveBeenCalledTimes(1)
      })

      it('does not clear everything with Ctrl+A with disallowEmptySelection', async () => {
        const onValueChange = vi.fn()
        const { user } = await render(
          <Files
            rootProps={{
              multiple: true,
              disallowEmptySelection: true,
              defaultValue: ['docs', 'reports', 'readme'],
              onValueChange,
            }}
          />,
        )

        await user.tab()
        await user.keyboard('{Control>}a{/Control}')
        expect(selected()).toEqual(['docs', 'reports', 'readme'])
        expect(onValueChange).not.toHaveBeenCalled()
      })
    })
  })

  describe('prop: cascade', () => {
    const cascadeProps = { multiple: true, cascade: true, ...DATA }

    it('checking a child first makes its parent mixed; checking a mixed parent checks every enabled descendant and leaves a disabled one as it was', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Files
          rootProps={{ ...cascadeProps, defaultExpanded: ['docs', 'api'], onValueChange }}
          options={{ disabled: ['api-select'] }}
        />,
      )

      await user.click(content('intro'))
      expect(item('intro')).toHaveAttribute('aria-checked', 'true')
      expect(item('docs')).toHaveAttribute('aria-checked', 'mixed')

      await user.keyboard('{Home}')
      expect(item('docs')).toHaveFocus()
      await user.keyboard(' ')
      expect(item('docs')).toHaveAttribute('aria-checked', 'true')
      expect(item('api')).toHaveAttribute('aria-checked', 'true')
      expect(item('api-tree')).toHaveAttribute('aria-checked', 'true')
      expect(item('api-select')).toHaveAttribute('aria-checked', 'false')
      expect(onValueChange.mock.calls.at(-1)![1].changed).toEqual({
        checked: expect.arrayContaining(['docs', 'api', 'api-tree']),
        unchecked: [],
      })
      expect(onValueChange.mock.calls.at(-1)![0]).not.toContain('api-select')
    })

    it('a parent is checked when every enabled descendant is checked, a disabled unchecked one aside', async () => {
      const { user } = await render(
        <Files
          rootProps={{ ...cascadeProps, defaultExpanded: ['reports'] }}
          options={{ disabled: ['q4'] }}
        />,
      )

      await user.click(content('q3'))
      expect(item('reports')).toHaveAttribute('aria-checked', 'true')
    })

    it('pressing a checked parent unchecks it and every enabled descendant', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Files
          rootProps={{
            ...cascadeProps,
            defaultExpanded: ['reports'],
            defaultValue: ['reports', 'q3', 'q4'],
            expandOnPress: false,
            onValueChange,
          }}
        />,
      )

      expect(item('reports')).toHaveAttribute('aria-checked', 'true')
      await user.click(content('reports'))
      expect(item('reports')).toHaveAttribute('aria-checked', 'false')
      expect(item('q3')).toHaveAttribute('aria-checked', 'false')
      expect(onValueChange.mock.calls[0][0]).toEqual([])
      expect(sorted(onValueChange.mock.calls[0][1].changed.unchecked)).toEqual([
        'q3',
        'q4',
        'reports',
      ])
    })

    it('checks the collapsed descendants of a checked parent, and they show checked once expanded', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Files rootProps={{ ...cascadeProps, onValueChange }} />)

      await user.tab()
      await user.keyboard(' ')
      expect(sorted(onValueChange.mock.calls[0][0])).toEqual([
        'api',
        'api-select',
        'api-tree',
        'docs',
        'intro',
      ])
      await user.keyboard('{ArrowRight}')
      expect(item('intro')).toHaveAttribute('aria-checked', 'true')
      expect(item('api')).toHaveAttribute('aria-checked', 'true')
    })

    it.each([
      { cascadeValue: 'all', expected: ['api', 'api-select', 'api-tree', 'docs', 'intro'] },
      { cascadeValue: 'parents', expected: ['docs'] },
      { cascadeValue: 'leaves', expected: ['api-select', 'api-tree', 'intro'] },
    ])(
      'cascadeValue "$cascadeValue" reports $expected when all of Docs is checked',
      async ({ cascadeValue, expected }) => {
        const onValueChange = vi.fn()
        const { user } = await render(
          <Files
            rootProps={{
              ...cascadeProps,
              cascadeValue,
              defaultExpanded: ['docs', 'api'],
              onValueChange,
            }}
          />,
        )

        await user.tab()
        await user.keyboard(' ')
        expect(sorted(onValueChange.mock.calls[0][0])).toEqual(expected)
      },
    )

    it('the default cascadeValue is "all"', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Files rootProps={{ ...cascadeProps, defaultExpanded: ['reports'], onValueChange }} />,
      )

      await user.tab()
      await user.keyboard('{ArrowDown} ')
      expect(sorted(onValueChange.mock.calls[0][0])).toEqual(['q3', 'q4', 'reports'])
    })

    it.each([
      { cascadeValue: 'all', value: ['reports', 'q3', 'q4'] },
      { cascadeValue: 'parents', value: ['reports'] },
      { cascadeValue: 'leaves', value: ['q3', 'q4'] },
    ])(
      'a controlled value in the "$cascadeValue" form shows the same checked items',
      async ({ cascadeValue, value }) => {
        await render(
          <Files
            rootProps={{ ...cascadeProps, cascadeValue, value, defaultExpanded: ['reports'] }}
          />,
        )

        expect(sorted(checked())).toEqual(['q3', 'q4', 'reports'])
      },
    )

    it('checking a parent whose children are not loaded under "leaves" loads them first', async () => {
      const gate = deferred<string[]>()
      const load = vi.fn(() => gate.promise)
      const onValueChange = vi.fn()
      const { user } = await render(
        <Lazy
          data
          load={load}
          rootProps={{ multiple: true, cascade: true, cascadeValue: 'leaves', onValueChange }}
        />,
      )

      await user.tab()
      await user.keyboard(' ')
      expect(load).toHaveBeenCalledTimes(1)
      expect(item('reports')).toHaveAttribute('data-loading')
      expect(onValueChange).not.toHaveBeenCalled()

      await act(async () => {
        gate.resolve(['q3', 'q4'])
      })
      await waitFor(() => {
        expect(onValueChange).toHaveBeenCalledTimes(1)
      })
      expect(sorted(onValueChange.mock.calls[0][0])).toEqual(['q3', 'q4'])
    })

    async function lazySelection(initial: Record<string, unknown> = {}) {
      const gate = deferred<string[]>()
      const load = vi.fn(() => gate.promise)
      const onValueChange = vi.fn()
      const rootProps = {
        multiple: true,
        cascade: true,
        cascadeValue: 'leaves',
        onValueChange,
        ...initial,
      }
      const { user, setProps } = await render(<Lazy data load={load} rootProps={rootProps} />)
      return {
        load,
        onValueChange,
        parent: () => user.click(content('reports')),
        leaf: () => user.click(item('readme')),
        update: () => setProps({ rootProps: { ...rootProps, value: ['readme'] } }),
        disable: () => setProps({ rootProps: { ...rootProps, disabled: true } }),
        finish: async () => {
          await act(async () => {
            gate.resolve(['q3'])
          })
          await settle()
        },
      }
    }

    it('keeps a pending parent check when another leaf is checked', async () => {
      const pending = await lazySelection()
      await pending.parent()
      expect(pending.load).toHaveBeenCalledTimes(1)
      await pending.leaf()
      expect(pending.onValueChange.mock.lastCall?.[0]).toEqual(['readme'])
      await pending.finish()
      await waitFor(() => expect(pending.onValueChange).toHaveBeenCalledTimes(2))
      expect(pending.onValueChange.mock.lastCall?.[0]).toEqual(['q3', 'readme'])
    })

    it('does not select leaves when disabled during loading', async () => {
      const pending = await lazySelection()
      await pending.parent()
      expect(pending.load).toHaveBeenCalledTimes(1)
      await pending.disable()
      await pending.finish()
      expect(pending.onValueChange).not.toHaveBeenCalled()
    })

    it('adds loaded leaves to the latest controlled selection', async () => {
      const pending = await lazySelection({ value: [] })
      await pending.parent()
      expect(pending.load).toHaveBeenCalledTimes(1)
      await pending.update()
      await pending.finish()
      expect(pending.onValueChange.mock.lastCall?.[0]).toEqual(['q3', 'readme'])
    })

    it.each([
      { action: 'checks', before: ['reports'], after: ['reports', 'readme'] },
      { action: 'unchecks', before: ['reports', 'readme'], after: ['reports'] },
    ])('$action a leaf without loading a previously selected parent', async ({ before, after }) => {
      const pending = await lazySelection({ defaultValue: before })
      await pending.leaf()
      expect(pending.load).not.toHaveBeenCalled()
      expect(pending.onValueChange.mock.lastCall?.[0]).toEqual(after)
    })

    it('waits for lazy leaves before selecting all', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Lazy
          data
          load={async () => ['q3', 'q4']}
          rootProps={{ multiple: true, cascade: true, cascadeValue: 'leaves', onValueChange }}
        />,
      )
      await user.tab()
      await user.keyboard('{Control>}a{/Control}')
      await waitFor(() => expect(onValueChange).toHaveBeenCalledTimes(1))
      expect(sorted(onValueChange.mock.calls[0][0])).toEqual(['q3', 'q4', 'readme'])
    })

    it('announces all checked nodes when selecting all shortens the parent value', async () => {
      const { user } = await render(
        <Files
          rootProps={{
            ...cascadeProps,
            cascadeValue: 'parents',
            defaultValue: ['intro', 'api-tree', 'q3', 'readme'],
          }}
        />,
      )
      await user.tab()
      await user.keyboard('{Control>}a{/Control}')
      await settle()
      expect(announced()).toBe('9 items selected')
    })

    it('does not announce a canceled Select All', async () => {
      const onValueChange = (_value: unknown, details: { cancel(): void }) => details.cancel()
      const { user } = await render(<Files rootProps={{ ...cascadeProps, onValueChange }} />)
      await user.tab()
      await user.keyboard('{Control>}a{/Control}')
      await settle()
      expect(checked()).toEqual([])
      expect(announced()).toBe('')
    })

    it('Ctrl+A checks every root, which checks everything, and clears it again', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Files rootProps={{ ...cascadeProps, onValueChange }} />)

      await user.tab()
      await user.keyboard('{Control>}a{/Control}')
      expect(sorted(onValueChange.mock.calls[0][0])).toEqual(
        sorted(['docs', 'intro', 'api', 'api-tree', 'api-select', 'reports', 'q3', 'q4', 'readme']),
      )
      expect(checked()).toEqual(['docs', 'reports', 'readme'])
      await user.keyboard('{Control>}a{/Control}')
      expect(checked()).toEqual([])
    })

    it('warns in development when cascade is set without multiple', async () => {
      await expect(async () => {
        await render(<Files rootProps={{ cascade: true }} />)
        await new Promise((resolve) => {
          setTimeout(resolve, 20)
        })
      }).toWarnDev('cascade')
    })
  })

  describe('disabled items', () => {
    it('a disabled item is focusable, keeps its aria-checked, and ignores press, Space, Right and Left', async () => {
      const onValueChange = vi.fn()
      const onExpandedChange = vi.fn()
      const { user } = await render(
        <Files
          rootProps={{
            multiple: true,
            cascade: true,
            defaultValue: ['intro'],
            defaultExpanded: ['docs'],
            onValueChange,
            onExpandedChange,
          }}
          options={{ disabled: ['intro', 'api'] }}
        />,
      )

      await user.tab()
      expect(item('intro')).toHaveFocus()
      expect(item('intro')).toHaveAttribute('aria-checked', 'true')
      await user.keyboard(' ')
      await user.click(content('intro'))
      expect(item('intro')).toHaveAttribute('aria-checked', 'true')

      await user.keyboard('{ArrowDown}')
      expect(item('api')).toHaveFocus()
      expect(item('api')).toHaveAttribute('aria-checked', 'false')
      await user.keyboard('{ArrowRight}')
      await user.click(toggle('api'))
      await user.click(content('api'))
      expect(item('api')).toHaveAttribute('aria-expanded', 'false')
      expect(onValueChange).not.toHaveBeenCalled()
      expect(onExpandedChange).not.toHaveBeenCalled()
    })

    it('Left on an open disabled parent does not collapse it', async () => {
      const { user } = await render(
        <Files rootProps={{ defaultExpanded: ['docs'] }} options={{ disabled: ['docs'] }} />,
      )

      await user.tab()
      await user.keyboard('{Home}')
      expect(item('docs')).toHaveFocus()
      await user.keyboard('{ArrowLeft}')
      expect(item('docs')).toHaveAttribute('aria-expanded', 'true')
    })

    it('the descendants of a disabled item cannot be selected', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Files
          rootProps={{ defaultExpanded: ['docs'], onValueChange }}
          options={{ disabled: ['docs'] }}
        />,
      )

      await user.click(content('intro'))
      expect(onValueChange).not.toHaveBeenCalled()
      expect(item('intro')).toHaveFocus()
    })

    it('a disabled root has no tab stop and ignores input', async () => {
      const onValueChange = vi.fn()
      const onExpandedChange = vi.fn()
      const { user } = await render(
        <Files rootProps={{ disabled: true, onValueChange, onExpandedChange }} />,
      )

      screen.getAllByRole('treeitem').forEach((element) => {
        expect(element).toHaveAttribute('tabindex', '-1')
        expect(element).toHaveAttribute('aria-disabled', 'true')
      })
      await user.click(content('docs'))
      await user.click(toggle('reports'))
      await user.keyboard(' {ArrowRight}')
      expect(onValueChange).not.toHaveBeenCalled()
      expect(onExpandedChange).not.toHaveBeenCalled()
    })
  })

  describe('prop: readOnly', () => {
    it('keeps focus, expansion and typeahead and changes no value', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Files rootProps={{ readOnly: true, defaultValue: 'readme', onValueChange }} />,
      )

      await user.click(content('reports'))
      expect(item('reports')).toHaveFocus()
      expect(item('reports')).toHaveAttribute('aria-expanded', 'true')
      await user.keyboard('{ArrowLeft}')
      expect(item('reports')).toHaveAttribute('aria-expanded', 'false')
      await user.keyboard('{Enter} ')
      await new Promise((resolve) => {
        setTimeout(resolve, 800)
      })
      await user.keyboard('d')
      expect(item('docs')).toHaveFocus()
      expect(onValueChange).not.toHaveBeenCalled()
      expect(selected()).toEqual(['readme'])
    })

    it('changes no multiple value with ranges or Ctrl+A', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Files rootProps={{ readOnly: true, multiple: true, onValueChange }} />,
      )

      await user.click(content('readme'))
      await user.keyboard('{Shift>}{ArrowUp}{/Shift}{Control>}a{/Control}')
      expect(onValueChange).not.toHaveBeenCalled()
      expect(item('reports')).toHaveFocus()
    })
  })

  describe('prop: expanded', () => {
    it('is uncontrolled with defaultExpanded', async () => {
      const { user } = await render(<Files rootProps={{ defaultExpanded: ['reports'] }} />)

      expect(item('reports')).toHaveAttribute('aria-expanded', 'true')
      await user.click(toggle('reports'))
      expect(item('reports')).toHaveAttribute('aria-expanded', 'false')
    })

    it('controlled expanded toggles on the first click', async () => {
      const { user } = await render(<Controlled />)

      await user.click(toggle('docs'))
      expect(item('docs')).toHaveAttribute('aria-expanded', 'true')
      await user.click(toggle('docs'))
      expect(item('docs')).toHaveAttribute('aria-expanded', 'false')
    })

    it('keeps a controlled expansion until the prop changes, reporting the item and open', async () => {
      const onExpandedChange = vi.fn()
      const { user, setProps } = await render(
        <Files rootProps={{ expanded: [], onExpandedChange }} />,
      )

      await user.click(toggle('reports'))
      expect(onExpandedChange).toHaveBeenCalledTimes(1)
      expect(onExpandedChange.mock.calls[0][0]).toEqual(['reports'])
      expect(onExpandedChange.mock.calls[0][1]).toMatchObject({ item: 'reports', open: true })
      expect(item('reports')).toHaveAttribute('aria-expanded', 'false')

      await setProps({ rootProps: { expanded: ['reports'], onExpandedChange } })
      expect(item('reports')).toHaveAttribute('aria-expanded', 'true')
    })
  })

  describe('prop: loadChildren', () => {
    it('does not expand a removed branch after its request completes', async () => {
      const gate = deferred<string[]>()
      const onExpandedChange = vi.fn()
      function ReportTree({ present }: { present: boolean }) {
        return (
          <Tree.Root
            aria-label="Files"
            loadChildren={() => gate.promise}
            onExpandedChange={onExpandedChange}
          >
            {present && (
              <Tree.Item value="reports" expandable>
                <Tree.ItemContent>
                  <Tree.ItemToggle data-testid="toggle-reports" />
                  <Tree.ItemText>Reports</Tree.ItemText>
                </Tree.ItemContent>
              </Tree.Item>
            )}
          </Tree.Root>
        )
      }
      const { user, setProps } = await render(<ReportTree present />)
      await user.click(toggle('reports'))
      expect(toggle('reports')).toHaveAttribute('data-loading')
      await setProps({ present: false })
      expect(screen.queryByRole('treeitem')).toBeNull()
      await act(async () => gate.resolve(['q3']))
      await settle()
      expect(onExpandedChange).not.toHaveBeenCalled()
    })

    it('expanding an expandable item calls loadChildren, sets aria-busy, expands when it resolves and announces "Reports loaded, 2 items"', async () => {
      const gate = deferred<string[]>()
      const load = vi.fn(() => gate.promise)
      const onExpandedChange = vi.fn()
      const { user } = await render(<Lazy load={load} rootProps={{ onExpandedChange }} />)

      expect(item('reports')).toHaveAttribute('aria-expanded', 'false')
      await user.click(toggle('reports'))
      expect(load).toHaveBeenCalledTimes(1)
      expect(load.mock.calls[0][0]).toBe('reports')
      expect(load.mock.calls[0][1].signal).toBeInstanceOf(AbortSignal)
      expect(item('reports')).toHaveAttribute('aria-busy', 'true')
      expect(item('reports')).toHaveAttribute('data-loading')
      expect(toggle('reports')).toHaveAttribute('data-loading')
      expect(item('reports')).toHaveAttribute('aria-expanded', 'false')
      expect(onExpandedChange).not.toHaveBeenCalled()
      await waitFor(() => {
        expect(announced()).toBe('Loading Reports')
      })

      await act(async () => {
        gate.resolve(['q3', 'q4'])
      })
      await settle()
      expect(item('reports')).toHaveAttribute('aria-expanded', 'true')
      expect(item('reports')).not.toHaveAttribute('aria-busy')
      expect(item('reports')).not.toHaveAttribute('data-loading')
      expect(onExpandedChange).toHaveBeenCalledTimes(1)
      expect(onExpandedChange.mock.calls[0][0]).toEqual(['reports'])
      expect(item('q3')).toHaveAttribute('aria-level', '2')
      await waitFor(() => {
        expect(announced()).toBe('Reports loaded, 2 items')
      })
    })

    it('announces "Reports loaded, 1 item" for one child', async () => {
      const { user } = await render(<Lazy load={async () => ['q3']} />)

      await user.click(toggle('reports'))
      await settle()
      await waitFor(() => {
        expect(announced()).toBe('Reports loaded, 1 item')
      })
    })

    it('loads on Right too, and keeps focus on the item', async () => {
      const load = vi.fn(async () => ['q3', 'q4'])
      const { user } = await render(<Lazy load={load} />)

      await user.tab()
      await user.keyboard('{ArrowRight}')
      await settle()
      expect(load).toHaveBeenCalledTimes(1)
      expect(item('reports')).toHaveAttribute('aria-expanded', 'true')
      expect(item('reports')).toHaveFocus()
    })

    it('a rejection keeps it collapsed and announces the error, and the next expand retries', async () => {
      const error = new Error('offline')
      const load = vi.fn().mockRejectedValueOnce(error).mockResolvedValueOnce(['q3', 'q4'])
      const onLoadChildrenError = vi.fn()
      const { user } = await render(<Lazy load={load} rootProps={{ onLoadChildrenError }} />)

      await user.click(toggle('reports'))
      await settle()
      expect(item('reports')).toHaveAttribute('aria-expanded', 'false')
      expect(item('reports')).toHaveAttribute('data-load-error')
      expect(item('reports')).not.toHaveAttribute('aria-busy')
      expect(onLoadChildrenError).toHaveBeenCalledTimes(1)
      expect(onLoadChildrenError).toHaveBeenCalledWith('reports', error)
      await waitFor(() => {
        expect(announced()).toBe('Reports could not be loaded')
      })

      await user.click(toggle('reports'))
      await settle()
      expect(load).toHaveBeenCalledTimes(2)
      expect(item('reports')).toHaveAttribute('aria-expanded', 'true')
      expect(item('reports')).not.toHaveAttribute('data-load-error')
    })

    it('collapsing while loading aborts the signal and does not expand', async () => {
      const gate = deferred<string[]>()
      const load = vi.fn((_value: string, _options: { signal: AbortSignal }) => gate.promise)
      const { user } = await render(<Lazy load={load} />)

      await user.click(toggle('reports'))
      const { signal } = load.mock.calls[0][1]
      expect(signal.aborted).toBe(false)
      await user.click(toggle('reports'))
      expect(signal.aborted).toBe(true)
      expect(item('reports')).not.toHaveAttribute('data-loading')

      await act(async () => {
        gate.resolve(['q3', 'q4'])
      })
      await settle()
      expect(item('reports')).toHaveAttribute('aria-expanded', 'false')
    })

    it('unmounting while loading aborts the signal', async () => {
      const gate = deferred<string[]>()
      const load = vi.fn((_value: string, _options: { signal: AbortSignal }) => gate.promise)
      const { user, unmount } = await render(<Lazy load={load} />)

      await user.click(toggle('reports'))
      const { signal } = load.mock.calls[0][1]
      unmount()
      expect(signal.aborted).toBe(true)
    })

    it('a load that returns no children makes the item a leaf and announces "Reports is empty"', async () => {
      const load = vi.fn(async () => [] as string[])
      const { user } = await render(<Lazy load={load} />)

      expect(item('reports')).toHaveAttribute('aria-expanded', 'false')
      await user.click(toggle('reports'))
      await settle()
      expect(item('reports')).not.toHaveAttribute('aria-expanded')
      expect(item('reports')).toHaveAttribute('data-leaf')
      await waitFor(() => {
        expect(announced()).toBe('Reports is empty')
      })

      await user.keyboard('{ArrowRight}')
      await settle()
      expect(load).toHaveBeenCalledTimes(1)
    })

    it('loads the children of a parent that getItemChildren reports as not loaded (null)', async () => {
      const load = vi.fn(async () => [] as string[])
      const { user } = await render(
        <Tree.Root
          aria-label="Files"
          items={['reports']}
          getItemChildren={(value: string) => (value === 'reports' ? null : undefined)}
          loadChildren={load}
        >
          <Tree.Item value="reports" data-testid="item-reports">
            <Tree.ItemContent>
              <Tree.ItemToggle data-testid="toggle-reports" />
              Reports
            </Tree.ItemContent>
          </Tree.Item>
        </Tree.Root>,
      )

      expect(item('reports')).toHaveAttribute('aria-expanded', 'false')
      await user.click(toggle('reports'))
      await settle()
      expect(load).toHaveBeenCalledTimes(1)
    })
  })

  describe('moving items', () => {
    it('makes each ItemContent draggable only with allowMove', async () => {
      const { unmount } = await render(<Movable />)
      expect(content('report')).toHaveAttribute('draggable', 'true')
      unmount()

      await render(<Files roots={MOVE_ROOTS} />)
      expect(content('report')).not.toHaveAttribute('draggable', 'true')
    })

    it('Ctrl/Cmd+X, Down, Ctrl/Cmd+V moves the item into the focused parent with reason keyboard', async () => {
      const onItemMove = vi.fn()
      const { user } = await render(<Movable rootProps={{ onItemMove }} />)

      await user.tab()
      expect(item('report')).toHaveFocus()
      await user.keyboard('{Control>}x{/Control}')
      expect(item('report')).toHaveAttribute('data-moving')
      expect(tree()).toHaveAttribute('data-moving')
      await waitFor(() => {
        expect(announced()).toBe('Report.pdf ready to move')
      })

      await user.keyboard('{ArrowDown}')
      expect(item('archive')).toHaveFocus()
      await user.keyboard('{Control>}v{/Control}')
      expect(onItemMove).toHaveBeenCalledTimes(1)
      expect(onItemMove.mock.calls[0][0]).toMatchObject({
        items: ['report'],
        target: 'archive',
        position: 'inside',
      })
      expect(onItemMove.mock.calls[0][1].reason).toBe('keyboard')
      expect(item('report')).not.toHaveAttribute('data-moving')
      expect(tree()).not.toHaveAttribute('data-moving')
      await waitFor(() => {
        expect(announced()).toBe('Report.pdf moved into Archive')
      })
    })

    it('Meta+X and Meta+V move the item too', async () => {
      const onItemMove = vi.fn()
      const { user } = await render(<Movable rootProps={{ onItemMove }} />)

      await user.tab()
      await user.keyboard('{Meta>}x{/Meta}{ArrowDown}{Meta>}v{/Meta}')
      expect(onItemMove).toHaveBeenCalledTimes(1)
      expect(onItemMove.mock.calls[0][0]).toMatchObject({ target: 'archive', position: 'inside' })
    })

    it('Ctrl/Cmd+V on a leaf drops after it', async () => {
      const onItemMove = vi.fn()
      const { user } = await render(<Movable rootProps={{ onItemMove }} />)

      await user.tab()
      await user.keyboard('{Control>}x{/Control}{End}{Control>}v{/Control}')
      expect(onItemMove.mock.calls[0][0]).toMatchObject({
        items: ['report'],
        target: 'notes',
        position: 'after',
      })
    })

    it('moves the selected items when the focused one is among them, and announces the count', async () => {
      const onItemMove = vi.fn()
      const { user } = await render(
        <Movable rootProps={{ multiple: true, defaultValue: ['report', 'notes'], onItemMove }} />,
      )

      await user.tab()
      expect(item('report')).toHaveFocus()
      await user.keyboard('{Control>}x{/Control}')
      expect(item('notes')).toHaveAttribute('data-moving')
      await waitFor(() => {
        expect(announced()).toBe('2 items ready to move')
      })
      await user.keyboard('{ArrowDown}{Control>}v{/Control}')
      expect(sorted(onItemMove.mock.calls[0][0].items)).toEqual(['notes', 'report'])
      await waitFor(() => {
        expect(announced()).toBe('2 items moved into Archive')
      })
    })

    it('Escape cancels a keyboard move and announces it', async () => {
      const onItemMove = vi.fn()
      const { user } = await render(<Movable rootProps={{ onItemMove }} />)

      await user.tab()
      await user.keyboard('{Control>}x{/Control}{ArrowDown}{Escape}')
      expect(item('report')).not.toHaveAttribute('data-moving')
      expect(tree()).not.toHaveAttribute('data-moving')
      await waitFor(() => {
        expect(announced()).toBe('Move canceled')
      })
      await user.keyboard('{Control>}v{/Control}')
      expect(onItemMove).not.toHaveBeenCalled()
    })

    it('refuses a keyboard move into a descendant of a moved item, however deep', async () => {
      const onItemMove = vi.fn()
      const { user } = await render(
        <Movable rootProps={{ onItemMove, defaultExpanded: ['archive', 'y2024'] }} />,
      )

      await user.tab()
      await user.keyboard('{ArrowDown}')
      expect(item('archive')).toHaveFocus()
      await user.keyboard('{Control>}x{/Control}{ArrowDown}{ArrowDown}')
      expect(item('old')).toHaveFocus()
      await user.keyboard('{Control>}v{/Control}')
      expect(onItemMove).not.toHaveBeenCalled()
      await user.keyboard('{ArrowUp}{Control>}v{/Control}')
      expect(onItemMove).not.toHaveBeenCalled()
    })

    it('refuses a move onto a disabled target', async () => {
      const onItemMove = vi.fn()
      const { user } = await render(
        <Movable rootProps={{ onItemMove }} options={{ disabled: ['archive'] }} />,
      )

      await user.tab()
      await user.keyboard('{Control>}x{/Control}{ArrowDown}{Control>}v{/Control}')
      expect(onItemMove).not.toHaveBeenCalled()
    })

    it('asks canMove with the move details and does not move when it refuses', async () => {
      const onItemMove = vi.fn()
      const canMove = vi.fn(() => false)
      const { user } = await render(<Movable rootProps={{ onItemMove, canMove }} />)

      await user.tab()
      await user.keyboard('{Control>}x{/Control}{ArrowDown}{Control>}v{/Control}')
      expect(canMove).toHaveBeenCalled()
      expect(canMove.mock.calls.at(-1)![0]).toMatchObject({
        items: ['report'],
        target: 'archive',
        position: 'inside',
      })
      expect(onItemMove).not.toHaveBeenCalled()
    })

    it('does not start a move without allowMove', async () => {
      const onItemMove = vi.fn()
      const { user } = await render(<Files roots={MOVE_ROOTS} rootProps={{ onItemMove }} />)

      await user.tab()
      await user.keyboard('{Control>}x{/Control}')
      expect(item('report')).not.toHaveAttribute('data-moving')
      await user.keyboard('{ArrowDown}{Control>}v{/Control}')
      expect(onItemMove).not.toHaveBeenCalled()
    })

    it.skipIf(isJSDOM)(
      'with allowMove, dragging "Report.pdf" onto "Archive" calls onItemMove with { target: "archive", position: "inside" } and reason drop; dropping a parent into its own child does not',
      async () => {
        const onItemMove = vi.fn()
        await render(<Movable rootProps={{ onItemMove, defaultExpanded: ['archive'] }} />)

        await dragRow(content('report'), content('archive'), 'inside')
        expect(onItemMove).toHaveBeenCalledTimes(1)
        expect(onItemMove.mock.calls[0][0]).toMatchObject({
          items: ['report'],
          target: 'archive',
          position: 'inside',
        })
        expect(onItemMove.mock.calls[0][1].reason).toBe('drop')

        await dragRow(content('archive'), content('y2024'), 'inside')
        expect(onItemMove).toHaveBeenCalledTimes(1)
      },
    )

    it.skipIf(isJSDOM)(
      'takes the drop position from the block offset in the target row',
      async () => {
        const onItemMove = vi.fn()
        await render(<Movable rootProps={{ onItemMove }} />)

        await dragRow(content('report'), content('notes'), 'before')
        expect(onItemMove.mock.calls.at(-1)![0]).toMatchObject({
          target: 'notes',
          position: 'before',
        })
        await dragRow(content('report'), content('notes'), 'after')
        expect(onItemMove.mock.calls.at(-1)![0]).toMatchObject({
          target: 'notes',
          position: 'after',
        })
      },
    )

    it.skipIf(isJSDOM)(
      'marks the target item with data-drop-target while dragging over it',
      async () => {
        await render(<Movable />)

        const transfer = await startDrag(content('report'))
        await dragOver(content('archive'), 'inside', transfer)
        expect(item('archive')).toHaveAttribute('data-drop-target', 'inside')
        await dragOver(content('notes'), 'before', transfer)
        expect(item('notes')).toHaveAttribute('data-drop-target', 'before')
        expect(item('archive')).not.toHaveAttribute('data-drop-target')
        await dragOver(content('notes'), 'after', transfer)
        expect(item('notes')).toHaveAttribute('data-drop-target', 'after')
      },
    )

    it.skipIf(isJSDOM)('puts the item labels on the drag as text/plain', async () => {
      await render(<Movable />)

      const transfer = await startDrag(content('report'))
      expect(transfer.getData('text/plain')).toBe('Report.pdf')
    })

    it.skipIf(isJSDOM)('expands a closed parent hovered during a drag after 800 ms', async () => {
      await render(<Movable />)

      await dragOver(content('archive'), 'inside', await startDrag(content('report')))
      expect(item('archive')).toHaveAttribute('aria-expanded', 'false')
      await new Promise((resolve) => {
        setTimeout(resolve, 400)
      })
      expect(item('archive')).toHaveAttribute('aria-expanded', 'false')
      await waitFor(
        () => {
          expect(item('archive')).toHaveAttribute('aria-expanded', 'true')
        },
        { timeout: 1500 },
      )
    })
  })

  describe('announcements', () => {
    it("the status region is the tree's next sibling, not its child, and stays mounted", async () => {
      const { user } = await render(<Files />)

      expect(status()).toHaveAttribute('role', 'status')
      expect(status()).toHaveAttribute('aria-live', 'polite')
      expect(status()).toHaveAttribute('aria-atomic', 'true')
      expect(tree().querySelector('[role="status"]')).toBe(null)
      expect(screen.getAllByRole('status', { hidden: true })).toHaveLength(1)
      await settle()
      expect(announced()).toBe('')

      await user.tab()
      await user.keyboard('*')
      await waitFor(() => {
        expect(announced()).toBe('2 items expanded')
      })
      expect(status().parentElement).toBe(screen.getByTestId('container'))
    })

    it('expand, collapse and selection are silent by default', async () => {
      const { user } = await render(<Files rootProps={{ multiple: true }} />)

      await user.click(toggle('docs'))
      await user.click(content('readme'))
      await user.click(toggle('docs'))
      await settle()
      expect(announced()).toBe('')
    })

    it('changes the region text when the same text is announced twice', async () => {
      const { user } = await render(
        <Files
          roots={MOVE_ROOTS}
          rootProps={{ allowMove: true, labels: { cutOne: 'Busy', moveCanceled: 'Busy' } }}
        />,
      )

      await user.tab()
      await user.keyboard('{Control>}x{/Control}')
      await waitFor(() => {
        expect(announced()).toBe('Busy')
      })
      await settle()
      const records: MutationRecord[] = []
      const observer = new MutationObserver((list) => records.push(...list))
      observer.observe(status(), { subtree: true, childList: true, characterData: true })
      onTestFinished(() => observer.disconnect())

      await user.keyboard('{Escape}')
      await settle()
      records.push(...observer.takeRecords())
      expect(records.length).toBeGreaterThan(0)
      expect(announced()).toBe('Busy')
    })

    it('inside a modal Dialog, the status region is not aria-hidden', async () => {
      await render(
        <Dialog.Root defaultOpen modal>
          <Dialog.Portal>
            <Dialog.Popup>
              <Dialog.Title>Pick</Dialog.Title>
              <Files />
            </Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>,
      )

      await settle()
      expect(status().closest('[aria-hidden="true"]')).toBe(null)
      expect(status().closest('[inert]')).toBe(null)
    })
  })

  describe('prop: labels', () => {
    const labels = {
      loading: 'Fetching {name}',
      loaded: '{name}: {count} in',
      loadedOne: '{name}: one in',
      empty: '{name} has nothing',
      loadError: '{name} failed',
      expandedSiblings: '{count} opened',
      selectedAll: '{count} chosen',
      clearedAll: 'None chosen',
      cut: '{count} cut',
      cutOne: '{name} cut',
      moved: '{count} into {target}',
      movedOne: '{name} into {target}',
      moveCanceled: 'Stopped',
      expanded: 'Opened',
      collapsed: 'Closed',
      selected: 'Picked',
      deselected: 'Unpicked',
    }

    it('overrides the loading, loaded and loadError texts', async () => {
      const gate = deferred<string[]>()
      const load = vi.fn().mockRejectedValueOnce(new Error('x')).mockReturnValueOnce(gate.promise)
      const { user } = await render(<Lazy load={load} rootProps={{ labels }} />)

      await user.click(toggle('reports'))
      await settle()
      await waitFor(() => {
        expect(announced()).toBe('Reports failed')
      })
      await user.click(toggle('reports'))
      await waitFor(() => {
        expect(announced()).toBe('Fetching Reports')
      })
      await act(async () => {
        gate.resolve(['q3', 'q4'])
      })
      await settle()
      await waitFor(() => {
        expect(announced()).toBe('Reports: 2 in')
      })
    })

    it('overrides the loadedOne and empty texts', async () => {
      const first = await render(<Lazy load={async () => ['q3']} rootProps={{ labels }} />)
      await first.user.click(toggle('reports'))
      await settle()
      await waitFor(() => {
        expect(announced()).toBe('Reports: one in')
      })
      first.unmount()

      const second = await render(<Lazy load={async () => []} rootProps={{ labels }} />)
      await second.user.click(toggle('reports'))
      await settle()
      await waitFor(() => {
        expect(announced()).toBe('Reports has nothing')
      })
    })

    it('overrides the expandedSiblings, selectedAll and clearedAll texts', async () => {
      const { user } = await render(<Files rootProps={{ labels, multiple: true }} />)

      await user.tab()
      await user.keyboard('*')
      await waitFor(() => {
        expect(announced()).toBe('2 opened')
      })
      await user.keyboard('{Control>}a{/Control}')
      await waitFor(() => {
        expect(announced()).toBe('7 chosen')
      })
      await user.keyboard('{Control>}a{/Control}')
      await waitFor(() => {
        expect(announced()).toBe('None chosen')
      })
    })

    it('overrides the move texts for several items', async () => {
      const { user } = await render(
        <Files
          roots={MOVE_ROOTS}
          rootProps={{ labels, allowMove: true, multiple: true, defaultValue: ['report', 'notes'] }}
        />,
      )

      await user.tab()
      await user.keyboard('{Control>}x{/Control}')
      await waitFor(() => {
        expect(announced()).toBe('2 cut')
      })
      await user.keyboard('{ArrowDown}{Control>}v{/Control}')
      await waitFor(() => {
        expect(announced()).toBe('2 into Archive')
      })
    })

    it('overrides the one-item move texts and the cancel text', async () => {
      const { user } = await render(
        <Files roots={MOVE_ROOTS} rootProps={{ labels, allowMove: true }} />,
      )

      await user.tab()
      expect(item('report')).toHaveFocus()
      await user.keyboard('{Control>}x{/Control}')
      await waitFor(() => {
        expect(announced()).toBe('Report.pdf cut')
      })
      await user.keyboard('{Escape}')
      await waitFor(() => {
        expect(announced()).toBe('Stopped')
      })
      await user.keyboard('{Control>}x{/Control}{ArrowDown}{Control>}v{/Control}')
      await waitFor(() => {
        expect(announced()).toBe('Report.pdf into Archive')
      })
    })

    it('announces expand, collapse and selection when their texts are set', async () => {
      const { user } = await render(<Files rootProps={{ labels }} />)

      await user.click(toggle('docs'))
      await waitFor(() => {
        expect(announced()).toBe('Opened')
      })
      await user.click(toggle('docs'))
      await waitFor(() => {
        expect(announced()).toBe('Closed')
      })
      await user.click(content('readme'))
      await waitFor(() => {
        expect(announced()).toBe('Picked')
      })
    })
  })

  describe('links', () => {
    it('a leaf rendered as a link follows it on Enter and selects on Space', async () => {
      const onClick = vi.fn((event: Event) => event.preventDefault())
      const onValueChange = vi.fn()
      const { user } = await render(
        <Tree.Root aria-label="Site" onValueChange={onValueChange}>
          <Tree.Item
            value="home"
            render={<a href="#home" onClick={onClick} />}
            data-testid="item-home"
          >
            <Tree.ItemContent>Home</Tree.ItemContent>
          </Tree.Item>
        </Tree.Root>,
      )

      expect(item('home').tagName).toBe('A')
      expect(item('home')).toHaveAttribute('role', 'treeitem')
      await user.tab()
      expect(item('home')).toHaveFocus()
      await user.keyboard('{Enter}')
      expect(onClick).toHaveBeenCalledTimes(1)
      onValueChange.mockClear()
      await user.keyboard(' ')
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(onValueChange.mock.calls[0][0]).toBe('home')
    })
  })

  describe('Empty', () => {
    it('renders only while the tree has no items, and marks the root with data-empty', async () => {
      const { setProps } = await render(<Toggled roots={[]} />)

      expect(tree()).toHaveAttribute('data-empty')
      expect(screen.getByTestId('empty').textContent).toBe('No files')
      expect(screen.getByTestId('empty')).not.toHaveAttribute('role')

      await setProps({ roots: ['readme'] })
      expect(tree()).not.toHaveAttribute('data-empty')
      expect(screen.queryByTestId('empty')).toBe(null)

      await setProps({ roots: [] })
      expect(tree()).toHaveAttribute('data-empty')
      expect(screen.getByTestId('empty')).toBeInTheDocument()
    })
  })

  describe('forms', () => {
    it('submits the single value under the name', async () => {
      await render(
        <form data-testid="form">
          <Files rootProps={{ name: 'file', defaultValue: 'readme' }} />
        </form>,
      )

      expect(submitted(screen.getByTestId('form') as HTMLFormElement)).toEqual([['file', 'readme']])
    })

    it('name submits one entry per value', async () => {
      const { user } = await render(
        <form data-testid="form">
          <Files rootProps={{ name: 'file', multiple: true, defaultValue: ['readme'] }} />
        </form>,
      )

      await user.click(content('reports'))
      expect(submitted(screen.getByTestId('form') as HTMLFormElement)).toEqual([
        ['file', 'readme'],
        ['file', 'reports'],
      ])
    })

    it('with cascade, submits the values of cascadeValue', async () => {
      await render(
        <form data-testid="form">
          <Files
            rootProps={{
              ...DATA,
              name: 'file',
              multiple: true,
              cascade: true,
              cascadeValue: 'leaves',
              defaultValue: ['reports'],
            }}
          />
        </form>,
      )

      expect(
        submitted(screen.getByTestId('form') as HTMLFormElement)
          .map(([, value]) => value)
          .toSorted(),
      ).toEqual(['q3', 'q4'])
    })

    it('submits nothing without a name, and nothing when disabled', async () => {
      const first = await render(
        <form data-testid="form">
          <Files rootProps={{ defaultValue: 'readme' }} />
        </form>,
      )
      expect(submitted(screen.getByTestId('form') as HTMLFormElement)).toEqual([])
      first.unmount()

      await render(
        <form data-testid="form">
          <Files rootProps={{ name: 'file', defaultValue: 'readme', disabled: true }} />
        </form>,
      )
      expect(submitted(screen.getByTestId('form') as HTMLFormElement)).toEqual([])
    })

    it('serializes object values with itemToStringValue', async () => {
      await render(
        <form data-testid="form">
          <Tree.Root
            aria-label="Users"
            name="user"
            defaultValue={{ id: 2 }}
            isItemEqualToValue={(a: { id: number }, b: { id: number }) => a.id === b.id}
            itemToStringValue={(value: { id: number }) => String(value.id)}
          >
            <Tree.Item value={{ id: 1 }}>
              <Tree.ItemContent>One</Tree.ItemContent>
            </Tree.Item>
            <Tree.Item value={{ id: 2 }}>
              <Tree.ItemContent>Two</Tree.ItemContent>
            </Tree.Item>
          </Tree.Root>
        </form>,
      )

      expect(submitted(screen.getByTestId('form') as HTMLFormElement)).toEqual([['user', '2']])
    })

    it('a form reset restores defaultValue and leaves the expansion', async () => {
      const { user } = await render(
        <form data-testid="form">
          <Files rootProps={{ name: 'file', defaultValue: 'readme' }} />
          <button type="reset">Reset</button>
        </form>,
      )

      await user.click(content('reports'))
      expect(selected()).toEqual(['reports'])
      expect(item('reports')).toHaveAttribute('aria-expanded', 'true')
      await user.click(screen.getByRole('button', { name: 'Reset' }))
      await settle()
      expect(selected()).toEqual(['readme'])
      expect(item('reports')).toHaveAttribute('aria-expanded', 'true')
      expect(submitted(screen.getByTestId('form') as HTMLFormElement)).toEqual([['file', 'readme']])
    })

    it('keeps the value when an ancestor calls preventDefault()', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <form data-testid="form">
          <Files rootProps={{ name: 'file', defaultValue: 'readme', onValueChange }} />
          <button type="reset">Reset</button>
        </form>,
      )

      await user.click(content('reports'))
      expect(selected()).toEqual(['reports'])
      const reset = () => user.click(screen.getByRole('button', { name: 'Reset' }))
      expect(await cancelledReset(reset)).toBe(1)
      expect(selected()).toEqual(['reports'])
      expect(submitted(screen.getByTestId('form') as HTMLFormElement)).toEqual([
        ['file', 'reports'],
      ])
      expect(onValueChange).toHaveBeenCalledTimes(1)
    })
  })

  describe('Field and Form integration', () => {
    it('takes the Field name, and is described by Field.Description and Field.Error', async () => {
      await render(
        <Form errors={{ file: 'Not allowed' }} data-testid="form">
          <Field.Root name="file" data-testid="field">
            <Field.Label>Files</Field.Label>
            <Files rootProps={{ 'aria-label': undefined, defaultValue: 'readme' }} />
            <Field.Description data-testid="description">Pick one</Field.Description>
            <Field.Error data-testid="error" />
          </Field.Root>
        </Form>,
      )

      const describedBy = tree().getAttribute('aria-describedby')?.split(' ') ?? []
      expect(describedBy).toContain(screen.getByTestId('description').id)
      expect(describedBy).toContain(screen.getByTestId('error').id)
      expect(tree()).toHaveAttribute('aria-invalid', 'true')
      expect(screen.getByTestId('field')).toHaveAttribute('data-invalid')
      expect(screen.getByTestId('error').textContent).toBe('Not allowed')
      expect(submitted(screen.getByTestId('form') as HTMLFormElement)).toEqual([['file', 'readme']])
    })

    it('is disabled by a disabled Field', async () => {
      await render(
        <Field.Root disabled>
          <Files />
        </Field.Root>,
      )

      expect(tree()).toHaveAttribute('aria-disabled', 'true')
      expect(item('docs')).toHaveAttribute('tabindex', '-1')
    })

    it('shows the Field state: filled and dirty after a change, touched after focus leaves', async () => {
      const { user } = await render(
        <Field.Root name="file" data-testid="field">
          <Files />
        </Field.Root>,
      )

      const field = screen.getByTestId('field')
      expect(field).not.toHaveAttribute('data-filled')
      expect(field).not.toHaveAttribute('data-dirty')
      await user.click(content('readme'))
      expect(field).toHaveAttribute('data-filled')
      expect(field).toHaveAttribute('data-dirty')
      expect(field).toHaveAttribute('data-focused')
      await user.click(screen.getByRole('button', { name: 'After' }))
      expect(field).toHaveAttribute('data-touched')
      expect(field).not.toHaveAttribute('data-focused')
    })

    it('required with nothing selected blocks submit and focuses the tab stop item', async () => {
      const onFormSubmit = vi.fn()
      const { user } = await render(
        <Form onFormSubmit={onFormSubmit}>
          <Field.Root name="file" data-testid="field">
            <Files rootProps={{ required: true }} />
            <Field.Error match="valueMissing" data-testid="error">
              Pick a file
            </Field.Error>
          </Field.Root>
          <button type="submit">Submit</button>
        </Form>,
      )

      await user.click(screen.getByRole('button', { name: 'Submit' }))
      expect(onFormSubmit).not.toHaveBeenCalled()
      expect(screen.getByTestId('field')).toHaveAttribute('data-invalid')
      expect(screen.getByTestId('error')).toBeInTheDocument()
      await waitFor(() => {
        expect(item('docs')).toHaveFocus()
      })

      await user.click(content('readme'))
      await user.click(screen.getByRole('button', { name: 'Submit' }))
      expect(onFormSubmit).toHaveBeenCalledTimes(1)
      expect(screen.getByTestId('field')).not.toHaveAttribute('data-invalid')
      expect(screen.queryByTestId('error')).toBe(null)
    })

    it('hands the value to onFormSubmit', async () => {
      const onFormSubmit = vi.fn()
      const { user } = await render(
        <Form onFormSubmit={onFormSubmit}>
          <Field.Root name="file">
            <Files rootProps={{ multiple: true, defaultValue: ['readme'] }} />
          </Field.Root>
          <button type="submit">Submit</button>
        </Form>,
      )

      await user.click(screen.getByRole('button', { name: 'Submit' }))
      expect(onFormSubmit).toHaveBeenCalledTimes(1)
      expect(onFormSubmit.mock.calls[0][0]).toEqual({ file: ['readme'] })
    })
  })

  describe('development warnings', () => {
    it('warns when the tree has no accessible name', async () => {
      await expect(async () => {
        await render(
          <Tree.Root>
            <Tree.Item value="a">
              <Tree.ItemContent>A</Tree.ItemContent>
            </Tree.Item>
          </Tree.Root>,
        )
        await new Promise((resolve) => {
          setTimeout(resolve, 20)
        })
      }).toWarnDev('Tree')
    })

    it('warns when an item sits inside a wrapper element between the tree and its items', async () => {
      await expect(async () => {
        await render(
          <Tree.Root aria-label="Files">
            <Tree.Item value="a">
              <Tree.ItemContent>A</Tree.ItemContent>
            </Tree.Item>
          </Tree.Root>,
        )
        await new Promise((resolve) => {
          setTimeout(resolve, 20)
        })
      }).not.toWarnDev()

      await expect(async () => {
        await render(
          <Tree.Root aria-label="Wrapped">
            <div>
              <Tree.Item value="b">
                <Tree.ItemContent>B</Tree.ItemContent>
              </Tree.Item>
            </div>
          </Tree.Root>,
        )
        await new Promise((resolve) => {
          setTimeout(resolve, 20)
        })
      }).toWarnDev('Tree')
    })

    it('warns when virtualized is set without items', async () => {
      await expect(async () => {
        await render(
          <Tree.Root aria-label="Files" virtualized>
            <Tree.Item value="a" index={0}>
              <Tree.ItemContent>A</Tree.ItemContent>
            </Tree.Item>
          </Tree.Root>,
        )
        await new Promise((resolve) => {
          setTimeout(resolve, 20)
        })
      }).toWarnDev('items')
    })

    it('warns when a Group is rendered outside an Item', async () => {
      await expect(async () => {
        await render(
          <Tree.Root aria-label="Files">
            <Tree.Group>
              <Tree.Item value="a">
                <Tree.ItemContent>A</Tree.ItemContent>
              </Tree.Item>
            </Tree.Group>
          </Tree.Root>,
        )
        await new Promise((resolve) => {
          setTimeout(resolve, 20)
        })
      }).toWarnDev('Group')
    })

    it('warns when two items share a value', async () => {
      await expect(async () => {
        await render(
          <Tree.Root aria-label="Files">
            <Tree.Item value="a">
              <Tree.ItemContent>A</Tree.ItemContent>
            </Tree.Item>
            <Tree.Item value="a">
              <Tree.ItemContent>A again</Tree.ItemContent>
            </Tree.Item>
          </Tree.Root>,
        )
        await new Promise((resolve) => {
          setTimeout(resolve, 20)
        })
      }).toWarnDev('Tree')
    })
  })
})
