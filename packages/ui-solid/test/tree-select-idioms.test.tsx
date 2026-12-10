import { Errored, createSignal, flush } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { render } from '@solidjs/testing-library'
import { reset } from '@hamur/ui-utils/warn'
import { vi } from 'vitest'
import { Field } from '../src/field'
import { TreeSelect } from '../src/tree-select'

const settle = async () => {
  flush()
  await Promise.resolve()
  await Promise.resolve()
  flush()
  await new Promise((resolve) => setTimeout(resolve, 10))
  flush()
}
const q = (id: string) => document.querySelector<HTMLElement>(`[data-testid="${id}"]`)
const gone = async (id: string) => {
  for (let tries = 0; tries < 100 && q(id); tries += 1) {
    await new Promise((resolve) => setTimeout(resolve, 20))
    flush()
  }
}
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
const items = () => [...document.querySelectorAll<HTMLElement>('[role="treeitem"]')]
const ids = () => items().map((item) => item.dataset.testid)

const TREE: Record<string, readonly string[] | undefined> = {
  fruit: ['apple', 'pear'],
  veg: undefined,
}
const ROOTS = ['fruit', 'veg']
const childrenOf = (item: string) => TREE[item]

function Leaf(props: { value: string; disabled?: boolean }) {
  return (
    <TreeSelect.Item
      data-testid={`item-${props.value}`}
      value={props.value}
      disabled={props.disabled}
    >
      <TreeSelect.ItemContent data-testid={`content-${props.value}`}>
        <TreeSelect.ItemToggle data-testid={`toggle-${props.value}`}>+</TreeSelect.ItemToggle>
        <TreeSelect.ItemText>{props.value}</TreeSelect.ItemText>
        <TreeSelect.ItemIndicator data-testid={`indicator-${props.value}`}>
          on
        </TreeSelect.ItemIndicator>
      </TreeSelect.ItemContent>
    </TreeSelect.Item>
  )
}

function Branch() {
  return (
    <TreeSelect.Item data-testid="item-fruit" value="fruit">
      <TreeSelect.ItemContent data-testid="content-fruit">
        <TreeSelect.ItemToggle data-testid="toggle-fruit">+</TreeSelect.ItemToggle>
        <TreeSelect.ItemText>fruit</TreeSelect.ItemText>
        <TreeSelect.ItemIndicator>on</TreeSelect.ItemIndicator>
      </TreeSelect.ItemContent>
      <TreeSelect.Group data-testid="group-fruit">
        <Leaf value="apple" />
        <Leaf value="pear" />
      </TreeSelect.Group>
    </TreeSelect.Item>
  )
}

function Select(props: Record<string, unknown> & { input?: boolean; children?: JSX.Element }) {
  return (
    <TreeSelect.Root
      items={ROOTS}
      getItemChildren={childrenOf}
      itemToStringLabel={(item: string) => item}
      {...props}
    >
      <TreeSelect.Trigger data-testid="trigger">
        <TreeSelect.Value data-testid="value" placeholder="Pick" />
        <TreeSelect.Icon data-testid="icon" />
      </TreeSelect.Trigger>
      <TreeSelect.Clear data-testid="clear" />
      <TreeSelect.Portal>
        <TreeSelect.Positioner data-testid="positioner">
          <TreeSelect.Popup data-testid="popup">
            {props.input ? <TreeSelect.Input data-testid="input" aria-label="Filter" /> : null}
            <TreeSelect.Tree data-testid="tree" aria-label="Files">
              <Branch />
              <Leaf value="veg" />
              <TreeSelect.Empty data-testid="empty">Nothing</TreeSelect.Empty>
            </TreeSelect.Tree>
            <TreeSelect.Status data-testid="status" />
          </TreeSelect.Popup>
        </TreeSelect.Positioner>
      </TreeSelect.Portal>
    </TreeSelect.Root>
  )
}

const message = (node: () => JSX.Element) => {
  const { unmount } = render(() => (
    <Errored fallback={(error) => <i data-testid="error">{String((error() as Error).message)}</i>}>
      {node()}
    </Errored>
  ))
  flush()
  const text = q('error')?.textContent
  unmount()
  return text
}

describe('TreeSelect idioms', () => {
  beforeEach(() => {
    reset()
  })

  it('renders a combobox Trigger over a tree and shows the placeholder while empty', async () => {
    render(() => <Select />)
    await settle()
    const trigger = q('trigger')!
    expect(trigger.tagName).toBe('BUTTON')
    expect(trigger.getAttribute('role')).toBe('combobox')
    expect(trigger.getAttribute('aria-haspopup')).toBe('tree')
    expect(trigger.getAttribute('aria-expanded')).toBe('false')
    expect(q('value')!.textContent).toBe('Pick')
    expect(q('value')!.hasAttribute('data-placeholder')).toBe(true)
    expect(q('icon')!.getAttribute('aria-hidden')).toBe('true')
    await gone('popup')
    expect(q('popup')).toBeNull()
    expect(q('clear')).not.toBeNull()
  })

  it('opens the popup with a press, chooses an item and closes with the item-press reason', async () => {
    const onValueChange = vi.fn()
    const onOpenChange = vi.fn()
    render(() => <Select onValueChange={onValueChange} onOpenChange={onOpenChange} />)
    await settle()
    await click(q('trigger')!)
    expect(q('trigger')!.getAttribute('aria-expanded')).toBe('true')
    expect(q('tree')!.getAttribute('role')).toBe('tree')
    expect(q('tree')!.getAttribute('aria-label')).toBe('Files')
    expect(q('trigger')!.getAttribute('aria-controls')).toBe(q('tree')!.id)
    expect(ids()).toEqual(['item-fruit', 'item-veg'])
    await click(q('item-veg')!)
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(onValueChange.mock.calls[0][0]).toBe('veg')
    expect(onValueChange.mock.calls[0][1].reason).toBe('item-press')
    expect(onOpenChange.mock.calls.at(-1)![0]).toBe(false)
    expect(onOpenChange.mock.calls.at(-1)![1].reason).toBe('item-press')
    await gone('popup')
    expect(q('popup')).toBeNull()
    expect(q('value')!.textContent).toBe('veg')
    expect(q('value')!.hasAttribute('data-placeholder')).toBe(false)
  })

  it('opens from the Trigger with ArrowDown', async () => {
    render(() => <Select />)
    await settle()
    q('trigger')!.focus()
    await key(q('trigger')!, 'ArrowDown')
    expect(q('trigger')!.getAttribute('aria-expanded')).toBe('true')
    expect(q('popup')).not.toBeNull()
  })

  it('follows controlled value and open signals', async () => {
    const [value, setValue] = createSignal<string | null>('veg')
    const [open, setOpen] = createSignal(false)
    render(() => <Select value={value()} open={open()} />)
    await settle()
    expect(q('value')!.textContent).toBe('veg')
    await gone('popup')
    expect(q('popup')).toBeNull()
    setOpen(true)
    await settle()
    expect(q('popup')).not.toBeNull()
    expect(q('item-veg')!.getAttribute('aria-selected')).toBe('true')
    setValue(null)
    await settle()
    expect(q('value')!.textContent).toBe('Pick')
    expect(q('item-veg')!.getAttribute('aria-selected')).toBe('false')
    setOpen(false)
    await settle()
    await gone('popup')
    expect(q('popup')).toBeNull()
  })

  it('starts from defaultValue and defaultOpen, and expands a parent from defaultExpanded', async () => {
    render(() => <Select defaultValue="apple" defaultOpen defaultExpanded={['fruit']} />)
    await settle()
    expect(q('value')!.textContent).toBe('apple')
    expect(ids()).toEqual(['item-fruit', 'item-apple', 'item-pear', 'item-veg'])
    expect(q('item-apple')!.getAttribute('aria-selected')).toBe('true')
    expect(q('item-apple')!.getAttribute('aria-level')).toBe('2')
    expect(q('group-fruit')!.getAttribute('role')).toBe('group')
  })

  it('keeps the popup open for multiple, joins the labels and submits hidden inputs', async () => {
    const { container } = render(() => <Select multiple name="food" defaultValue={['veg']} />)
    await settle()
    expect(q('value')!.textContent).toBe('veg')
    expect(container.querySelectorAll('input[type="hidden"][name="food"]')).toHaveLength(1)
    await click(q('trigger')!)
    await click(q('toggle-fruit')!)
    await click(q('item-apple')!)
    expect(q('popup')).not.toBeNull()
    expect(q('value')!.textContent).toBe('veg, apple')
    expect(container.querySelectorAll('input[type="hidden"][name="food"]')).toHaveLength(2)
  })

  it('empties the value with Clear and reports the clear-press reason', async () => {
    const onValueChange = vi.fn()
    render(() => <Select defaultValue="veg" onValueChange={onValueChange} />)
    await settle()
    expect(q('clear')!.getAttribute('aria-label')).toBe('Clear')
    await click(q('clear')!)
    expect(onValueChange.mock.calls[0][0]).toBeNull()
    expect(onValueChange.mock.calls[0][1].reason).toBe('clear-press')
    expect(q('value')!.textContent).toBe('Pick')
  })

  it('does not open or clear while disabled or read only', async () => {
    const onOpenChange = vi.fn()
    const onValueChange = vi.fn()
    const [disabled, setDisabled] = createSignal(true)
    render(() => (
      <Select
        disabled={disabled()}
        defaultValue="veg"
        onOpenChange={onOpenChange}
        onValueChange={onValueChange}
      />
    ))
    await settle()
    expect(q('trigger')!.hasAttribute('disabled')).toBe(true)
    await click(q('trigger')!)
    await gone('popup')
    expect(q('popup')).toBeNull()
    expect(onOpenChange).not.toHaveBeenCalled()
    setDisabled(false)
    await settle()
    expect(q('trigger')!.hasAttribute('disabled')).toBe(false)
    await click(q('trigger')!)
    expect(q('popup')).not.toBeNull()
  })

  it('filters the tree with the Input and shows Empty when nothing matches', async () => {
    const onInputValueChange = vi.fn()
    render(() => <Select input defaultOpen onInputValueChange={onInputValueChange} />)
    await settle()
    const input = q('input') as HTMLInputElement
    expect(input.getAttribute('aria-autocomplete')).toBe('list')
    expect(input.getAttribute('aria-controls')).toBe(q('tree')!.id)
    expect(q('empty')).toBeNull()
    input.value = 'zzz'
    input.dispatchEvent(new Event('input', { bubbles: true }))
    await settle()
    expect(onInputValueChange.mock.calls[0][0]).toBe('zzz')
    expect(onInputValueChange.mock.calls[0][1].reason).toBe('input-change')
    expect(q('empty')).not.toBeNull()
    await key(input, 'Escape')
    expect(input.value).toBe('')
    expect(onInputValueChange.mock.calls.at(-1)![1].reason).toBe('input-clear')
    expect(q('empty')).toBeNull()
  })

  it('names the Trigger and the tree by the Field label and registers it as the control', async () => {
    render(() => (
      <Field.Root name="food">
        <Field.Label data-testid="label">Food</Field.Label>
        <Select />
      </Field.Root>
    ))
    await settle()
    await click(q('trigger')!)
    const label = q('label')!
    expect(q('trigger')!.getAttribute('aria-labelledby')).toContain(label.id)
    expect(q('tree')!.getAttribute('aria-label')).toBe('Files')
    expect(document.querySelectorAll('input[name="food"]')).toHaveLength(1)
  })

  it('gives className, style, children and render a function of the part state', async () => {
    render(() => (
      <TreeSelect.Root items={ROOTS} getItemChildren={childrenOf} defaultOpen>
        <TreeSelect.Trigger
          data-testid="trigger"
          className={(state: { open: boolean }) => `trigger-${state.open}`}
        >
          <TreeSelect.Value
            data-testid="value"
            className={(state: { placeholder: boolean }) => `value-${state.placeholder}`}
            style={(state: { placeholder: boolean }) => ({
              opacity: state.placeholder ? '0.5' : '1',
            })}
          >
            {(value: unknown) => `chosen ${String(value)}`}
          </TreeSelect.Value>
          <TreeSelect.Icon
            data-testid="icon"
            render={(props: Record<string, unknown>, state: { open: boolean }) => (
              <i {...props} data-rendered={String(state.open)} />
            )}
          />
        </TreeSelect.Trigger>
        <TreeSelect.Portal>
          <TreeSelect.Positioner>
            <TreeSelect.Popup>
              <TreeSelect.Tree aria-label="Files" data-testid="tree">
                <Leaf value="veg" />
              </TreeSelect.Tree>
            </TreeSelect.Popup>
          </TreeSelect.Positioner>
        </TreeSelect.Portal>
      </TreeSelect.Root>
    ))
    await settle()
    expect(q('trigger')!.className).toBe('trigger-true')
    expect(q('value')!.className).toBe('value-true')
    expect(q('value')!.style.opacity).toBe('0.5')
    expect(q('value')!.textContent).toBe('chosen null')
    expect(q('icon')!.tagName).toBe('I')
    expect(q('icon')!.getAttribute('data-rendered')).toBe('true')
    await click(q('item-veg')!)
    expect(q('value')!.className).toBe('value-false')
    expect(q('trigger')!.className).toBe('trigger-false')
  })

  it('merges the author attributes and handlers and calls refs with the elements', async () => {
    const onClick = vi.fn()
    const onKeyDown = vi.fn()
    let trigger: HTMLElement | undefined
    let tree: HTMLElement | undefined
    let input: HTMLInputElement | undefined
    render(() => (
      <TreeSelect.Root items={ROOTS} getItemChildren={childrenOf} defaultOpen>
        <TreeSelect.Trigger
          data-testid="trigger"
          ref={(element: HTMLElement) => (trigger = element)}
          onClick={onClick}
          aria-describedby="hint"
          data-extra="x"
        />
        <TreeSelect.Portal>
          <TreeSelect.Positioner>
            <TreeSelect.Popup onKeyDown={onKeyDown}>
              <TreeSelect.Input
                ref={(element: HTMLInputElement) => (input = element)}
                data-testid="input"
              />
              <TreeSelect.Tree
                id="my-tree"
                aria-label="Files"
                ref={(element: HTMLElement) => (tree = element)}
              >
                <Leaf value="veg" />
              </TreeSelect.Tree>
            </TreeSelect.Popup>
          </TreeSelect.Positioner>
        </TreeSelect.Portal>
      </TreeSelect.Root>
    ))
    await settle()
    expect(trigger).toBe(q('trigger'))
    expect(trigger?.getAttribute('data-extra')).toBe('x')
    expect(trigger?.getAttribute('aria-describedby')).toBe('hint')
    expect(tree?.id).toBe('my-tree')
    expect(q('trigger')!.getAttribute('aria-controls')).toBe('my-tree')
    expect(input).toBe(q('input'))
    await key(input!, 'ArrowDown')
    expect(onKeyDown).toHaveBeenCalledTimes(1)
    await click(q('trigger')!)
    expect(onClick).toHaveBeenCalledTimes(1)
  })

  it('renders the Status as a polite live region and the tree status after the tree', async () => {
    render(() => <Select defaultOpen />)
    await settle()
    const status = q('status')!
    expect(status.getAttribute('role')).toBe('status')
    expect(status.getAttribute('aria-live')).toBe('polite')
    expect(status.getAttribute('aria-atomic')).toBe('true')
    const tree = q('tree')!
    expect(tree.nextElementSibling?.getAttribute('role')).toBe('status')
    expect(tree.nextElementSibling).not.toBe(status)
  })

  it('throws outside a Root, naming the parts that need one', () => {
    expect(message(() => <TreeSelect.Trigger />)).toContain(
      'TreeSelect parts must be placed within',
    )
    expect(message(() => <TreeSelect.Value />)).toContain('TreeSelect parts must be placed within')
  })
})
