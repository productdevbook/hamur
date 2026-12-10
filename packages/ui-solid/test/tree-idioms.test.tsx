import { Errored, createSignal, flush } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { render } from '@solidjs/testing-library'
import { reset } from '@hamur/ui-utils/warn'
import { vi } from 'vitest'
import { Field } from '../src/field'
import { Tree } from '../src/tree'

const settle = async () => {
  flush()
  await Promise.resolve()
  await Promise.resolve()
  flush()
  await new Promise((resolve) => setTimeout(resolve, 10))
  flush()
}
const q = (container: Element, id: string) =>
  container.querySelector<HTMLElement>(`[data-testid="${id}"]`)!
const click = async (element: HTMLElement) => {
  element.click()
  await settle()
}
const key = async (element: Element, name: string, init: KeyboardEventInit = {}) => {
  element.dispatchEvent(
    new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, ...init }),
  )
  await settle()
}
const items = (container: Element) => [
  ...container.querySelectorAll<HTMLElement>('[role="treeitem"]'),
]
const ids = (container: Element) => items(container).map((item) => item.dataset.testid)

function leaf(value: string, props: Record<string, unknown> = {}) {
  return (
    <Tree.Item data-testid={`item-${value}`} value={value} {...props}>
      <Tree.ItemContent data-testid={`content-${value}`}>
        <Tree.ItemToggle data-testid={`toggle-${value}`}>+</Tree.ItemToggle>
        <Tree.ItemText data-testid={`text-${value}`}>{value}</Tree.ItemText>
        <Tree.ItemIndicator data-testid={`indicator-${value}`}>on</Tree.ItemIndicator>
      </Tree.ItemContent>
    </Tree.Item>
  )
}

function branch(
  value: string,
  children: () => JSX.Element,
  props: Record<string, unknown> = {},
  groupProps: Record<string, unknown> = {},
) {
  return (
    <Tree.Item data-testid={`item-${value}`} value={value} {...props}>
      <Tree.ItemContent data-testid={`content-${value}`}>
        <Tree.ItemToggle data-testid={`toggle-${value}`}>+</Tree.ItemToggle>
        <Tree.ItemText data-testid={`text-${value}`}>{value}</Tree.ItemText>
        <Tree.ItemIndicator data-testid={`indicator-${value}`}>on</Tree.ItemIndicator>
      </Tree.ItemContent>
      <Tree.Group data-testid={`group-${value}`} {...groupProps}>
        {children()}
      </Tree.Group>
    </Tree.Item>
  )
}

function tree(rootProps: Record<string, unknown> = {}, groupProps: Record<string, unknown> = {}) {
  return (
    <Tree.Root data-testid="root" aria-label="Files" {...rootProps}>
      {branch(
        'src',
        () => [leaf('a'), branch('lib', () => leaf('b'), {}, groupProps)],
        {},
        groupProps,
      )}
      {leaf('readme')}
      <Tree.Empty data-testid="empty">Nothing</Tree.Empty>
    </Tree.Root>
  )
}

const message = (node: () => JSX.Element) => {
  const { container, unmount } = render(() => (
    <Errored fallback={(error) => String((error() as Error).message)}>{node()}</Errored>
  ))
  flush()
  const text = container.textContent
  unmount()
  return text
}

describe('Tree idioms', () => {
  beforeEach(() => {
    reset()
  })

  it('renders a tree of treeitems with levels, and a closed parent without its group', async () => {
    const { container } = render(() => tree())
    await settle()
    const root = q(container, 'root')
    expect(root.tagName).toBe('DIV')
    expect(root.getAttribute('role')).toBe('tree')
    expect(root.getAttribute('aria-label')).toBe('Files')
    expect(root.getAttribute('data-orientation')).toBe('vertical')
    expect(root.hasAttribute('data-empty')).toBe(false)
    expect(ids(container)).toEqual(['item-src', 'item-readme'])
    const src = q(container, 'item-src')
    expect(src.getAttribute('role')).toBe('treeitem')
    expect(src.getAttribute('aria-level')).toBe('1')
    expect(src.getAttribute('aria-expanded')).toBe('false')
    expect(src.getAttribute('aria-labelledby')).toBe(q(container, 'content-src').id)
    expect(q(container, 'group-src')).toBeNull()
    expect(q(container, 'item-readme').hasAttribute('aria-expanded')).toBe(false)
    expect(q(container, 'item-readme').hasAttribute('data-leaf')).toBe(true)
    expect(q(container, 'empty')).toBeNull()
  })

  it('opens a parent with its toggle and reports the pointer reason', async () => {
    const onExpandedChange = vi.fn()
    const { container } = render(() => tree({ onExpandedChange }))
    await settle()
    await click(q(container, 'toggle-src'))
    expect(onExpandedChange).toHaveBeenCalledTimes(1)
    expect(onExpandedChange.mock.calls[0][0]).toEqual(['src'])
    expect(onExpandedChange.mock.calls[0][1].reason).toBe('pointer')
    const src = q(container, 'item-src')
    expect(src.getAttribute('aria-expanded')).toBe('true')
    expect(src.hasAttribute('data-expanded')).toBe(true)
    const group = q(container, 'group-src')
    expect(group.getAttribute('role')).toBe('group')
    expect(group.hasAttribute('data-open')).toBe(true)
    expect(ids(container)).toEqual(['item-src', 'item-a', 'item-lib', 'item-readme'])
    expect(q(container, 'item-a').getAttribute('aria-level')).toBe('2')
    expect(q(container, 'item-a').getAttribute('aria-posinset')).toBe('1')
    expect(q(container, 'item-a').getAttribute('aria-setsize')).toBe('2')
    await click(q(container, 'toggle-src'))
    expect(onExpandedChange.mock.calls[1][0]).toEqual([])
    expect(src.getAttribute('aria-expanded')).toBe('false')
  })

  it('opens and closes with ArrowRight and ArrowLeft and walks the visible items', async () => {
    const { container } = render(() => tree())
    await settle()
    const src = q(container, 'item-src')
    src.focus()
    await settle()
    await key(src, 'ArrowRight')
    expect(src.getAttribute('aria-expanded')).toBe('true')
    await key(src, 'ArrowRight')
    expect(document.activeElement).toBe(q(container, 'item-a'))
    await key(q(container, 'item-a'), 'ArrowDown')
    expect(document.activeElement).toBe(q(container, 'item-lib'))
    await key(q(container, 'item-lib'), 'ArrowLeft')
    expect(document.activeElement).toBe(src)
    await key(src, 'ArrowLeft')
    expect(src.getAttribute('aria-expanded')).toBe('false')
    await key(src, 'End')
    expect(document.activeElement).toBe(q(container, 'item-readme'))
  })

  it('keeps one tab stop and moves it with the focus', async () => {
    const { container } = render(() => tree({ defaultExpanded: ['src'] }))
    await settle()
    const stop = () => items(container).map((item) => item.getAttribute('tabindex'))
    expect(stop()).toEqual(['0', '-1', '-1', '-1'])
    const a = q(container, 'item-a')
    a.focus()
    await settle()
    expect(stop()).toEqual(['-1', '0', '-1', '-1'])
    expect(a.hasAttribute('data-highlighted')).toBe(true)
  })

  it('starts open from defaultExpanded and follows a controlled expanded', async () => {
    const [expanded, setExpanded] = createSignal<string[]>(['src'])
    const { container } = render(() =>
      tree({
        get expanded() {
          return expanded()
        },
      }),
    )
    await settle()
    expect(ids(container)).toEqual(['item-src', 'item-a', 'item-lib', 'item-readme'])
    await click(q(container, 'toggle-src'))
    expect(q(container, 'item-src').getAttribute('aria-expanded')).toBe('true')
    setExpanded(['src', 'lib'])
    await settle()
    expect(ids(container)).toEqual(['item-src', 'item-a', 'item-lib', 'item-b', 'item-readme'])
    setExpanded([])
    await settle()
    expect(ids(container)).toEqual(['item-src', 'item-readme'])
  })

  it('keeps a closed group mounted with keepMounted and hides it', async () => {
    const { container } = render(() => tree({}, { keepMounted: true }))
    await settle()
    const group = q(container, 'group-src')
    expect(group).not.toBeNull()
    expect(group.hasAttribute('hidden')).toBe(true)
    expect(group.hasAttribute('data-closed')).toBe(true)
    await click(q(container, 'toggle-src'))
    expect(group.hasAttribute('hidden')).toBe(false)
    expect(group.hasAttribute('data-open')).toBe(true)
  })

  it('selects an item on a press and follows a controlled value', async () => {
    const onValueChange = vi.fn()
    const { container } = render(() => tree({ selectable: true, onValueChange }))
    await settle()
    expect(q(container, 'item-readme').getAttribute('aria-selected')).toBe('false')
    await click(q(container, 'content-readme'))
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(onValueChange.mock.calls[0][0]).toBe('readme')
    expect(onValueChange.mock.calls[0][1].reason).toBe('pointer')
    expect(q(container, 'item-readme').getAttribute('aria-selected')).toBe('true')
    expect(q(container, 'item-readme').hasAttribute('data-selected')).toBe(true)
    expect(q(container, 'indicator-readme').getAttribute('aria-hidden')).toBe('true')
    expect(q(container, 'indicator-src')).toBeNull()
  })

  it('checks the descendants with cascade and shows the indeterminate state', async () => {
    const onValueChange = vi.fn()
    const { container } = render(() =>
      tree({
        selectable: true,
        multiple: true,
        cascade: true,
        defaultExpanded: ['src', 'lib'],
        onValueChange,
      }),
    )
    await settle()
    const root = q(container, 'root')
    expect(root.getAttribute('aria-multiselectable')).toBe('true')
    expect(root.hasAttribute('data-cascade')).toBe(true)
    expect(q(container, 'item-src').getAttribute('aria-checked')).toBe('false')
    await click(q(container, 'content-b'))
    expect(q(container, 'item-b').getAttribute('aria-checked')).toBe('true')
    expect(q(container, 'item-lib').getAttribute('aria-checked')).toBe('true')
    expect(q(container, 'item-src').getAttribute('aria-checked')).toBe('mixed')
    expect(q(container, 'item-src').hasAttribute('data-indeterminate')).toBe(true)
    expect(onValueChange.mock.calls[0][1].reason).toBe('pointer')
  })

  it('does not select or open a disabled item, and takes every item out while the tree is disabled', async () => {
    const onValueChange = vi.fn()
    const onExpandedChange = vi.fn()
    const first = render(() => tree({ selectable: true, onValueChange, onExpandedChange }))
    await settle()
    first.unmount()
    const { container } = render(() => (
      <Tree.Root aria-label="Files" selectable data-testid="root" onValueChange={onValueChange}>
        {leaf('x', { disabled: true })}
        {leaf('y')}
      </Tree.Root>
    ))
    await settle()
    const x = q(container, 'item-x')
    expect(x.getAttribute('aria-disabled')).toBe('true')
    expect(x.hasAttribute('data-disabled')).toBe(true)
    await click(q(container, 'content-x'))
    expect(onValueChange).not.toHaveBeenCalled()
    const disabled = render(() => tree({ disabled: true, selectable: true, onValueChange }))
    await settle()
    expect(q(disabled.container, 'root').getAttribute('aria-disabled')).toBe('true')
    expect(q(disabled.container, 'root').hasAttribute('data-disabled')).toBe(true)
    expect(items(disabled.container).map((item) => item.getAttribute('tabindex'))).toEqual([
      '-1',
      '-1',
    ])
    await click(q(disabled.container, 'content-readme'))
    expect(onValueChange).not.toHaveBeenCalled()
  })

  it('loads the children of an item when it opens and shows the loading state', async () => {
    let resolve!: (children: string[]) => void
    const loadChildren = vi.fn(
      () =>
        new Promise<string[]>((done) => {
          resolve = done
        }),
    )
    const { container } = render(() => (
      <Tree.Root data-testid="root" aria-label="Files" loadChildren={loadChildren}>
        <Tree.Item data-testid="item-remote" value="remote" expandable>
          <Tree.ItemContent>
            <Tree.ItemToggle data-testid="toggle-remote">+</Tree.ItemToggle>
            <Tree.ItemText>remote</Tree.ItemText>
          </Tree.ItemContent>
        </Tree.Item>
      </Tree.Root>
    ))
    await settle()
    await click(q(container, 'toggle-remote'))
    expect(loadChildren).toHaveBeenCalledTimes(1)
    expect(q(container, 'item-remote').hasAttribute('data-loading')).toBe(true)
    expect(q(container, 'item-remote').getAttribute('aria-busy')).toBe('true')
    resolve([])
    await settle()
    expect(q(container, 'item-remote').hasAttribute('data-loading')).toBe(false)
  })

  it('submits the selected values as hidden inputs named by name or the Field', async () => {
    const { container } = render(() => (
      <Field.Root name="path">
        {tree({
          selectable: true,
          multiple: true,
          defaultValue: ['readme', 'a'],
          defaultExpanded: ['src', 'lib'],
        })}
      </Field.Root>
    ))
    await settle()
    const hidden = [...container.querySelectorAll<HTMLInputElement>('input[name="path"]')]
      .filter((input) => input.type === 'hidden')
      .map((input) => input.value)
    expect(hidden).toHaveLength(2)
    expect(hidden).toEqual(expect.arrayContaining(['a', 'readme']))
    expect(q(container, 'root').hasAttribute('data-dirty')).toBe(false)
    await click(q(container, 'content-b'))
    expect(q(container, 'root').hasAttribute('data-dirty')).toBe(true)
  })

  it('renders the Empty part while there are no items and a live status region after the Root', async () => {
    const { container } = render(() => (
      <Tree.Root data-testid="root" aria-label="Files">
        <Tree.Empty data-testid="empty">Nothing</Tree.Empty>
      </Tree.Root>
    ))
    await settle()
    expect(q(container, 'root').hasAttribute('data-empty')).toBe(true)
    expect(q(container, 'empty').textContent).toBe('Nothing')
    const status = container.querySelector<HTMLElement>('[role="status"]')!
    expect(status.getAttribute('aria-live')).toBe('polite')
    expect(status.previousElementSibling).toBe(q(container, 'root'))
  })

  it('gives className, style, children and render a function of the part state', async () => {
    const { container } = render(() => (
      <Tree.Root
        data-testid="root"
        aria-label="Files"
        selectable
        className={(state: { multiple: boolean }) => `root-${state.multiple}`}
        style={(state: { empty: boolean }) => ({ outline: state.empty ? 'none' : '1px solid' })}
      >
        <Tree.Item
          data-testid="item"
          value="a"
          className={(state: { selected: boolean }) => `item-${state.selected}`}
          render={(props: Record<string, unknown>, state: { selected: boolean }) => (
            <section {...props} data-rendered={String(state.selected)} />
          )}
        >
          <Tree.ItemContent>
            <Tree.ItemText>
              {(state: object) => `item ${Object.keys(state).length >= 0}`}
            </Tree.ItemText>
          </Tree.ItemContent>
        </Tree.Item>
      </Tree.Root>
    ))
    await settle()
    expect(q(container, 'root').className).toBe('root-false')
    expect(q(container, 'root').style.outlineStyle).toBe('solid')
    const item = q(container, 'item')
    expect(item.tagName).toBe('SECTION')
    expect(item.getAttribute('role')).toBe('treeitem')
    expect(item.className).toBe('item-false')
    expect(item.getAttribute('data-rendered')).toBe('false')
    await click(item)
    expect(item.className).toBe('item-true')
  })

  it('merges the author attributes and handlers, and calls refs with the elements', async () => {
    const onClick = vi.fn()
    const onKeyDown = vi.fn()
    let root: HTMLElement | undefined
    let item: HTMLElement | undefined
    const { container } = render(() => (
      <Tree.Root
        data-testid="root"
        aria-label="Files"
        ref={(element: HTMLElement) => (root = element)}
        onKeyDown={onKeyDown}
        data-extra="x"
      >
        <Tree.Item
          value="a"
          id="my-item"
          ref={(element: HTMLElement) => (item = element)}
          onClick={onClick}
          aria-describedby="hint"
        >
          <Tree.ItemContent>
            <Tree.ItemText>a</Tree.ItemText>
          </Tree.ItemContent>
        </Tree.Item>
      </Tree.Root>
    ))
    await settle()
    expect(root).toBe(q(container, 'root'))
    expect(root?.getAttribute('data-extra')).toBe('x')
    expect(item?.id).toBe('my-item')
    expect(item?.getAttribute('aria-describedby')).toBe('hint')
    await click(item!)
    expect(onClick).toHaveBeenCalledTimes(1)
    item!.focus()
    await key(item!, 'ArrowDown')
    expect(onKeyDown).toHaveBeenCalledTimes(1)
  })

  it('moves an item with the keyboard through onItemMove', async () => {
    const onItemMove = vi.fn()
    const { container } = render(() => tree({ allowMove: true, onItemMove }))
    await settle()
    const src = q(container, 'item-src')
    src.focus()
    await settle()
    await key(src, 'x', { ctrlKey: true })
    expect(q(container, 'root').hasAttribute('data-moving')).toBe(true)
    await key(src, 'ArrowDown')
    await key(q(container, 'item-readme'), 'v', { ctrlKey: true })
    expect(onItemMove).toHaveBeenCalledTimes(1)
    expect(onItemMove.mock.calls[0][1].reason).toBe('keyboard')
  })

  it('warns when a Group is placed outside an Item and when the Root has no accessible name', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    render(() => (
      <Tree.Root>
        <Tree.Group />
      </Tree.Root>
    ))
    await settle()
    const warnings = warnSpy.mock.calls.map((call) => String(call[0]))
    warnSpy.mockRestore()
    expect(
      warnings.filter((text) => text.includes('must be placed inside a <Tree.Item>')),
    ).toHaveLength(1)
    expect(warnings.filter((text) => text.includes('no accessible name'))).toHaveLength(1)
  })

  it('warns when an Item is wrapped and when two items share a value', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    render(() => (
      <Tree.Root aria-label="Files">
        <div>{leaf('a')}</div>
        {leaf('b')}
        {leaf('b', { 'data-testid': 'dupe' })}
      </Tree.Root>
    ))
    await settle()
    const warnings = warnSpy.mock.calls.map((call) => String(call[0]))
    warnSpy.mockRestore()
    expect(warnings.some((text) => text.includes('is not a direct child'))).toBe(true)
    expect(warnings.some((text) => text.includes('have the same `value`'))).toBe(true)
  })

  it('warns for cascade without multiple and virtualized without items', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    render(() => <Tree.Root aria-label="Files" cascade virtualized />)
    await settle()
    const warnings = warnSpy.mock.calls.map((call) => String(call[0]))
    warnSpy.mockRestore()
    expect(
      warnings.some((text) => text.includes('cascade> has no effect without `multiple`')),
    ).toBe(true)
    expect(warnings.some((text) => text.includes('virtualized> needs `items`'))).toBe(true)
  })

  it('throws outside a Root, naming the parts that need one', () => {
    for (const part of [() => <Tree.Item value="a" />, () => <Tree.Empty />]) {
      expect(message(part)).toBe(
        'Base UI: TreeRootContext is missing. Tree parts must be placed within <Tree.Root>.',
      )
    }
  })

  it('throws for an item part outside an Item', () => {
    expect(
      message(() => (
        <Tree.Root aria-label="Files">
          <Tree.ItemContent />
        </Tree.Root>
      )),
    ).toBe(
      'Base UI: TreeItemContext is missing. Tree item parts must be placed within <Tree.Item>.',
    )
  })
})
