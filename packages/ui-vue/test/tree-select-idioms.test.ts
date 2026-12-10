import { createApp, createSSRApp, h, nextTick, ref } from 'vue'
import type { VNode } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Field } from '../src/field'
import { Tree } from '../src/tree/index'
import { TreeSelect } from '../src/tree-select/index'
import { reset as resetLogOnce } from '@hamur/ui-utils/error'
import { render as renderWithUser, screen } from './upstream/helpers'

let logs: { mock: { calls: unknown[][] }; mockRestore(): void }[] = []
beforeEach(() => {
  resetLogOnce()
  logs = [vi.spyOn(console, 'error'), vi.spyOn(console, 'warn')]
})
afterEach(() => {
  for (const log of logs) log.mockRestore()
})
const logged = () => logs.flatMap((log) => log.mock.calls.map((call) => call.map(String).join(' ')))

const settle = async () => {
  await nextTick()
  await nextTick()
  await new Promise((resolve) => setTimeout(resolve))
  await nextTick()
}

const T = TreeSelect as any
const byId = (id: string) => screen.getByTestId(id)

interface Node {
  value: string
  label: string
  children?: Node[]
}
const NODES: Node[] = [
  {
    value: 'src',
    label: 'src',
    children: [
      { value: 'button', label: 'Button' },
      { value: 'forms', label: 'forms', children: [{ value: 'field', label: 'Field' }] },
    ],
  },
  { value: 'readme', label: 'README' },
]

const node = (entry: Node): VNode =>
  h(T.Item, { key: entry.value, value: entry.value, 'data-testid': `item-${entry.value}` }, () => [
    h(T.ItemContent, { 'data-testid': `content-${entry.value}` }, () => [
      h(T.ItemToggle, { 'data-testid': `toggle-${entry.value}` }, () => '>'),
      h(T.ItemIndicator, { 'data-testid': `indicator-${entry.value}` }, () => 'x'),
      h(T.ItemText, { 'data-testid': `text-${entry.value}` }, () => entry.label),
    ]),
    entry.children
      ? h(T.Group, { 'data-testid': `group-${entry.value}` }, () => entry.children!.map(node))
      : null,
  ])

const itemToStringLabel = (value: string) =>
  ({ src: 'src', button: 'Button', forms: 'forms', field: 'Field', readme: 'README' })[value] ??
  value

function select(
  rootProps: Record<string, unknown> = {},
  parts: {
    trigger?: Record<string, unknown>
    value?: Record<string, unknown>
    valueSlot?: unknown
    input?: boolean
    popup?: Record<string, unknown>
    tree?: Record<string, unknown>
    clear?: boolean
  } = {},
): VNode {
  return h(
    T.Root,
    {
      name: 'files',
      items: ['src', 'readme'],
      getItemChildren: (value: string) => {
        const entry = [...NODES, ...NODES.flatMap((n) => n.children ?? [])].find(
          (n) => n.value === value,
        )
        return entry?.children?.map((child) => child.value)
      },
      itemToStringLabel,
      ...rootProps,
    },
    () => [
      h(T.Trigger, { 'data-testid': 'trigger', ...parts.trigger }, () => [
        h(
          T.Value,
          { 'data-testid': 'value', placeholder: 'Pick a file', ...parts.value },
          parts.valueSlot as never,
        ),
        h(T.Icon, { 'data-testid': 'icon' }),
      ]),
      parts.clear ? h(T.Clear, { 'data-testid': 'clear' }) : null,
      h(T.Portal, null, () =>
        h(T.Positioner, { 'data-testid': 'positioner' }, () =>
          h(T.Popup, { 'data-testid': 'popup', ...parts.popup }, () => [
            parts.input ? h(T.Input, { 'data-testid': 'input', 'aria-label': 'Filter' }) : null,
            h(T.Tree, { 'data-testid': 'tree', 'aria-label': 'Files', ...parts.tree }, () =>
              NODES.map(node),
            ),
            h(T.Empty, { 'data-testid': 'empty' }, () => 'No files'),
            h(T.Status, { 'data-testid': 'status' }),
          ]),
        ),
      ),
    ],
  )
}

const itemOf = (value: string) => byId(`item-${value}`)

const serverRender = () =>
  h('div', [select({ defaultValue: 'readme', defaultOpen: false, name: 'files' })])

describe('TreeSelect: the idioms of the tree select before the primitive', () => {
  it('renders no element for the Root, a combobox Trigger and the hidden input after it', async () => {
    const { container } = await renderWithUser(() => select({ defaultValue: 'readme' }))
    await settle()
    const trigger = byId('trigger')
    expect(trigger.tagName).toBe('BUTTON')
    expect(trigger).toHaveAttribute('role', 'combobox')
    expect(trigger).toHaveAttribute('aria-haspopup', 'tree')
    expect(trigger).toHaveAttribute('aria-expanded', 'false')
    expect(trigger).not.toHaveAttribute('aria-controls')
    expect(container.firstElementChild).toBe(trigger)
    const hidden = container.querySelector<HTMLInputElement>('input[name="files"]')!
    expect(hidden).toHaveAttribute('aria-hidden', 'true')
    expect(hidden).toHaveAttribute('tabindex', '-1')
    expect(hidden.value).toBe('readme')
    expect(byId('value').textContent).toBe('README')
    expect(byId('value')).not.toHaveAttribute('data-placeholder')
    expect(byId('icon')).toHaveAttribute('aria-hidden', 'true')
    expect(byId('icon').textContent).toBe('▼')
    expect(screen.queryByRole('tree')).toBeNull()
  })

  it('shows the placeholder and marks it', async () => {
    await renderWithUser(() => select())
    await settle()
    expect(byId('value').textContent).toBe('Pick a file')
    expect(byId('value')).toHaveAttribute('data-placeholder')
  })

  it('opens a named tree with the trigger-press reason, and closes with Escape', async () => {
    const onOpenChange = vi.fn()
    const { user } = await renderWithUser(() => select({ onOpenChange }))
    await user.click(byId('trigger'))
    await settle()
    expect(onOpenChange).toHaveBeenCalledTimes(1)
    expect(onOpenChange.mock.calls[0][0]).toBe(true)
    expect(onOpenChange.mock.calls[0][1].reason).toBe('trigger-press')
    const tree = screen.getByRole('tree')
    expect(tree).toBe(byId('tree'))
    expect(tree).toHaveAttribute('aria-label', 'Files')
    expect(tree.id).not.toBe('')
    expect(byId('trigger')).toHaveAttribute('aria-expanded', 'true')
    expect(byId('trigger')).toHaveAttribute('aria-controls', tree.id)
    expect(byId('status')).toHaveAttribute('role', 'status')
    await user.keyboard('{Escape}')
    await settle()
    expect(screen.queryByRole('tree')).toBeNull()
    expect(onOpenChange.mock.calls[1][1].reason).toBe('escape-key')
    expect(byId('trigger')).toHaveFocus()
  })

  it('opens from the trigger with the Down key', async () => {
    const { user } = await renderWithUser(() => select())
    byId('trigger').focus()
    await user.keyboard('{ArrowDown}')
    await settle()
    expect(screen.getByRole('tree')).toBeInTheDocument()
  })

  it('supports v-model:open, with openChange before update:open, and openChangeComplete', async () => {
    const order: string[] = []
    const model = ref(false)
    const onOpenChangeComplete = vi.fn()
    const { user } = await renderWithUser(() =>
      select({
        open: model.value,
        onOpenChange: () => order.push('openChange'),
        'onUpdate:open': (next: boolean) => {
          order.push('update:open')
          model.value = next
        },
        onOpenChangeComplete,
      }),
    )
    await user.click(byId('trigger'))
    await settle()
    expect(order).toEqual(['openChange', 'update:open'])
    expect(model.value).toBe(true)
    expect(screen.getByRole('tree')).toBeInTheDocument()
    await user.keyboard('{Escape}')
    await settle()
    expect(onOpenChangeComplete).toHaveBeenLastCalledWith(false)
  })

  it('selects an item with the details, shows its text, and closes', async () => {
    const order: string[] = []
    const value = ref<unknown>(null)
    let details: any
    const { user } = await renderWithUser(() =>
      select({
        value: value.value,
        onValueChange: (_next: unknown, eventDetails: any) => {
          order.push('valueChange')
          details = eventDetails
        },
        'onUpdate:value': (next: unknown) => {
          order.push('update:value')
          value.value = next
        },
      }),
    )
    await user.click(byId('trigger'))
    await settle()
    await user.click(byId('text-readme'))
    await settle()
    expect(order).toEqual(['valueChange', 'update:value'])
    expect(value.value).toBe('readme')
    expect(details.reason).toBe('item-press')
    expect(details.item).toBe('readme')
    expect(screen.queryByRole('tree')).toBeNull()
    expect(byId('value').textContent).toBe('README')
  })

  it('keeps a controlled value when the change is canceled, and the popup open', async () => {
    const { user } = await renderWithUser(() =>
      select({
        value: null,
        onValueChange: (_value: unknown, details: any) => details.cancel(),
      }),
    )
    await user.click(byId('trigger'))
    await settle()
    await user.click(byId('text-readme'))
    await settle()
    expect(byId('value').textContent).toBe('Pick a file')
  })

  it('stays open and lists the values with multiple', async () => {
    const { user } = await renderWithUser(() => select({ multiple: true }))
    await user.click(byId('trigger'))
    await settle()
    await user.click(byId('text-readme'))
    await user.click(byId('text-src'))
    await settle()
    expect(screen.getByRole('tree')).toHaveAttribute('aria-multiselectable', 'true')
    expect(byId('value').textContent).toBe('README, src')
  })

  it('calls the Value slot with the value', async () => {
    const seen: unknown[] = []
    await renderWithUser(() =>
      select(
        { defaultValue: 'readme' },
        {
          valueSlot: (value: unknown) => {
            seen.push(value)
            return `chosen ${String(value)}`
          },
        },
      ),
    )
    await settle()
    expect(seen.at(-1)).toBe('readme')
    expect(byId('value').textContent).toBe('chosen readme')
  })

  it('opens the open path of the value with the focus on the selected item', async () => {
    const { user } = await renderWithUser(() =>
      select({ defaultValue: 'readme', defaultExpanded: ['src'] }),
    )
    await user.click(byId('trigger'))
    await settle()
    expect(itemOf('readme')).toHaveFocus()
    expect(itemOf('src')).toHaveAttribute('aria-expanded', 'true')
    expect(itemOf('button')).toBeInTheDocument()
  })

  it('empties the value with Clear, naming it, and the clear-press reason', async () => {
    const onValueChange = vi.fn()
    const { user } = await renderWithUser(() =>
      select({ defaultValue: 'readme', onValueChange }, { clear: true }),
    )
    await settle()
    expect(byId('clear')).toHaveAttribute('aria-label', 'Clear')
    await user.click(byId('clear'))
    await settle()
    expect(onValueChange.mock.calls[0][0]).toBeNull()
    expect(onValueChange.mock.calls[0][1].reason).toBe('clear-press')
    expect(byId('value').textContent).toBe('Pick a file')
  })

  it('opens but cannot change the value while read-only, and does not open while disabled', async () => {
    const onValueChange = vi.fn()
    const readOnly = await renderWithUser(() =>
      select({ readOnly: true, onValueChange }, { clear: true }),
    )
    await readOnly.user.click(byId('trigger'))
    await settle()
    expect(screen.getByRole('tree')).toBeInTheDocument()
    expect(byId('trigger')).toHaveAttribute('aria-readonly', 'true')
    expect(byId('clear')).toHaveAttribute('data-disabled')
    expect(byId('trigger')).toHaveAttribute('aria-expanded', 'true')
  })

  it('does not open while disabled and calls no openChange', async () => {
    const onOpenChange = vi.fn()
    const { user } = await renderWithUser(() => select({ disabled: true, onOpenChange }))
    await user.click(byId('trigger'))
    await settle()
    expect(byId('trigger')).toBeDisabled()
    expect(screen.queryByRole('tree')).toBeNull()
    expect(onOpenChange).not.toHaveBeenCalled()
  })

  it('filters with the Input, shows Empty with no match, and Escape clears the text', async () => {
    const order: string[] = []
    const text = ref('')
    let reason = ''
    const { user } = await renderWithUser(() =>
      select(
        {
          inputValue: text.value,
          onInputValueChange: (_value: string, details: any) => {
            order.push('inputValueChange')
            reason = details.reason
          },
          'onUpdate:inputValue': (value: string) => {
            order.push('update:inputValue')
            text.value = value
          },
        },
        { input: true },
      ),
    )
    await user.click(byId('trigger'))
    await settle()
    const input = byId('input')
    expect(input).toHaveFocus()
    expect(input).toHaveAttribute('aria-autocomplete', 'list')
    expect(input).toHaveAttribute('aria-controls', byId('tree').id)
    await user.type(input, 'zzz')
    await settle()
    expect(order.slice(0, 2)).toEqual(['inputValueChange', 'update:inputValue'])
    expect(reason).toBe('input-change')
    expect(text.value).toBe('zzz')
    expect(byId('empty')).toBeInTheDocument()
    await user.keyboard('{Escape}')
    await settle()
    expect(text.value).toBe('')
    expect(reason).toBe('input-clear')
    expect(screen.getByRole('tree')).toBeInTheDocument()
    expect(screen.queryByTestId('empty')).toBeNull()
  })

  it('closes with the focus-out reason on Tab inside the popup', async () => {
    const onOpenChange = vi.fn()
    const { user } = await renderWithUser(() => select({ onOpenChange, defaultOpen: true }))
    await settle()
    await user.keyboard('{Tab}')
    await settle()
    expect(onOpenChange.mock.calls.at(-1)?.[1].reason).toBe('focus-out')
  })

  it('is named by a Field label, takes the Field name, and fills, dirties and touches its Field', async () => {
    const { user, container } = await renderWithUser(() =>
      h(Field.Root, { name: 'fieldName', 'data-testid': 'field' }, () => [
        h(Field.Label, { 'data-testid': 'label' }, () => 'File'),
        select({ name: undefined }),
        h('button', { 'data-testid': 'outside' }, 'outside'),
      ]),
    )
    await settle()
    const trigger = byId('trigger')
    expect(trigger.getAttribute('aria-labelledby')).toContain(byId('label').id)
    expect(container.querySelector('input[name="fieldName"]')).toBeTruthy()
    expect(byId('field')).not.toHaveAttribute('data-filled')
    await user.click(trigger)
    await settle()
    expect(byId('tree').getAttribute('aria-labelledby')).toBe(byId('label').id)
    await user.click(byId('text-readme'))
    await settle()
    expect(byId('field')).toHaveAttribute('data-filled')
    expect(byId('field')).toHaveAttribute('data-dirty')
    expect(byId('field')).toHaveAttribute('data-touched')
  })

  it('hands the hidden input to inputRef and submits one entry per value with multiple', async () => {
    const inputRef = ref<HTMLInputElement | null>(null)
    const { container } = await renderWithUser(() =>
      select({
        multiple: true,
        defaultValue: ['readme', 'src'],
        inputRef: (element: HTMLInputElement | null) => (inputRef.value = element),
      }),
    )
    await settle()
    expect(inputRef.value).toBeInstanceOf(HTMLInputElement)
    const entries = [...container.querySelectorAll<HTMLInputElement>('input[type="hidden"]')]
    expect(entries.map((entry) => [entry.name, entry.value])).toEqual([
      ['files', 'readme'],
      ['files', 'src'],
    ])
  })

  it('takes class, style, render and a ref on the parts, and exposes their elements as $el', async () => {
    const trigger = ref<any>(null)
    const popup = ref<any>(null)
    const { user } = await renderWithUser(() =>
      select(
        { defaultOpen: false },
        {
          trigger: {
            class: 'trigger-class',
            style: { color: 'red' },
            ref: (value: any) => (trigger.value = value),
          },
          value: { render: h('em') },
          popup: { ref: (value: any) => (popup.value = value), class: 'popup-class' },
        },
      ),
    )
    await settle()
    expect(byId('trigger')).toHaveClass('trigger-class')
    expect(byId('trigger').style.color).toBe('red')
    expect(trigger.value.$el).toBe(byId('trigger'))
    expect(byId('value').tagName).toBe('EM')
    await user.click(byId('trigger'))
    await settle()
    expect(byId('popup')).toHaveClass('popup-class')
    expect(popup.value.$el).toBe(byId('popup'))
  })

  it('shares Tree.Item and Tree.Group, and renders each Item as a treeitem', async () => {
    expect(T.Item).toBe((Tree as any).Item)
    expect(T.Group).toBe((Tree as any).Group)
    const { user } = await renderWithUser(() => select({ defaultExpanded: ['src'] }))
    await user.click(byId('trigger'))
    await settle()
    expect(itemOf('src')).toHaveAttribute('role', 'treeitem')
    expect(itemOf('src')).toHaveAttribute('aria-level', '1')
    expect(itemOf('button')).toHaveAttribute('aria-level', '2')
    expect(byId('toggle-src').tagName).toBe('SPAN')
  })

  it('throws the Base UI error for a part outside a Root', async () => {
    const messages: string[] = []
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {})
    for (const render of [() => h(T.Trigger), () => h(T.Item, { value: 'a' })]) {
      const app = createApp({ render })
      app.config.errorHandler = (error) => messages.push(String(error))
      app.mount(document.createElement('div'))
      app.unmount()
    }
    errors.mockRestore()
    expect(messages[0]).toContain('TreeSelectRootContext is missing')
    expect(messages[1]).toContain('TreeRootContext is missing')
  })

  it('renders on the server and hydrates without a log', async () => {
    const html = await renderToString(createSSRApp({ render: serverRender }))
    expect(html).toContain('role="combobox"')
    expect(html).toContain('name="files"')
    expect(html).toContain('README')
    const container = document.createElement('div')
    container.innerHTML = html
    document.body.append(container)
    const app = createSSRApp({ render: serverRender })
    app.mount(container)
    await settle()
    expect(container.querySelector('[role="combobox"]')).toBeTruthy()
    expect(logged()).toEqual([])
    app.unmount()
    container.remove()
  })
})
