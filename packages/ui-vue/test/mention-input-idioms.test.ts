import { createApp, createSSRApp, h, nextTick, ref } from 'vue'
import type { VNode } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Field } from '../src/field'
import { MentionInput } from '../src/mention-input'

const cleanups: (() => void)[] = []
let logs: { mock: { calls: unknown[][] }; mockClear(): void; mockRestore(): void }[] = []
beforeEach(() => {
  logs = [vi.spyOn(console, 'error'), vi.spyOn(console, 'warn')]
})
afterEach(() => {
  for (const cleanup of cleanups.splice(0)) cleanup()
  const logged = logs
    .flatMap((log) => log.mock.calls)
    .filter((call) => !String(call[0]).includes('ResizeObserver loop'))
  for (const log of logs) log.mockRestore()
  expect(logged).toEqual([])
})

function mount(render: () => VNode | VNode[]) {
  const container = document.createElement('div')
  document.body.append(container)
  const app = createApp({ render })
  app.mount(container)
  cleanups.push(() => {
    app.unmount()
    container.remove()
  })
  return container
}

const settle = async () => {
  for (let index = 0; index < 4; index += 1) {
    await nextTick()
    await new Promise((resolve) => setTimeout(resolve, 5))
  }
}
const byId = (id: string) => document.querySelector(`[data-testid="${id}"]`) as HTMLElement
const logged = () => logs.flatMap((log) => log.mock.calls).join(' ')
const clearLogs = () => {
  for (const log of logs) log.mockClear()
}
const NAMES = ['Alice', 'Bob', 'Carol']

const type = (input: HTMLTextAreaElement | HTMLInputElement, text: string) => {
  input.focus()
  input.value = text
  input.setSelectionRange(text.length, text.length)
  input.dispatchEvent(new Event('input', { bubbles: true }))
}
const key = (element: Element, name: string) => {
  const event = new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true })
  element.dispatchEvent(event)
  return event
}

const popup = () =>
  h(MentionInput.Portal, null, () =>
    h(MentionInput.Positioner, { 'data-testid': 'positioner' }, () =>
      h(MentionInput.Popup, { 'data-testid': 'popup' }, () => [
        h(MentionInput.Empty, { 'data-testid': 'empty' }, () => 'No people'),
        h(MentionInput.List, { 'data-testid': 'list' }, (item: string) =>
          h(
            MentionInput.Item,
            { key: item, value: item, 'data-testid': `item-${item}` },
            () => item,
          ),
        ),
      ]),
    ),
  )

const mention = (
  rootProps: Record<string, unknown> = {},
  inputProps: Record<string, unknown> = {},
) =>
  h(MentionInput.Root, { items: NAMES, ...rootProps }, () => [
    h(MentionInput.Input, { 'aria-label': 'Comment', 'data-testid': 'input', ...inputProps }),
    popup(),
  ])

describe('MentionInput: the idioms of the Mention Input before the primitive', () => {
  it('renders no element for the Root, a textarea, and the status region after the children', async () => {
    const container = mount(() =>
      h('div', { 'data-testid': 'host' }, [mention({ name: 'comment' })]),
    )
    await settle()
    const host = byId('host')
    const input = byId('input') as HTMLTextAreaElement
    expect(input.tagName).toBe('TEXTAREA')
    expect(input.parentElement).toBe(host)
    expect(input.getAttribute('autocomplete')).toBe('off')
    expect(input.name).toBe('comment')
    expect(input.hasAttribute('role')).toBe(false)
    expect(input.getAttribute('aria-autocomplete')).toBe('list')
    const status = host.querySelector('[role="status"]') as HTMLElement
    expect(status.getAttribute('aria-live')).toBe('polite')
    expect(status.parentElement).toBe(host)
    expect(
      container.querySelector('input[type="hidden"], input[aria-hidden="true"]'),
    ).not.toBeNull()
  })

  it('renders an input with role combobox when render is an input element', async () => {
    mount(() =>
      mention(
        {},
        {
          render: h('input'),
        },
      ),
    )
    await settle()
    const input = byId('input')
    expect(input.tagName).toBe('INPUT')
    expect(input.getAttribute('role')).toBe('combobox')
    expect(input.getAttribute('aria-expanded')).toBe('false')
  })

  it('opens the popup after the trigger, filters by the query and sets data-trigger', async () => {
    const queryChange = vi.fn()
    const openChange = vi.fn()
    mount(() => mention({ onQueryChange: queryChange, onOpenChange: openChange }))
    await settle()
    const input = byId('input') as HTMLTextAreaElement
    type(input, 'Hi @al')
    await settle()
    expect(byId('popup')).not.toBeNull()
    expect(byId('item-Alice')).not.toBeNull()
    expect(byId('item-Bob')).toBeNull()
    expect(input.getAttribute('data-trigger')).toBe('@')
    expect(queryChange.mock.calls.at(-1)![0]).toMatchObject({ trigger: '@', text: 'al' })
    expect(openChange.mock.calls[0][0]).toBe(true)
    expect(byId('positioner').getAttribute('data-align')).toBe('start')
    expect(input.getAttribute('aria-controls')).toBe(byId('list').id)
  })

  it('inserts the highlighted item on Enter: valueChange, itemInsert, update:value, the caret after it', async () => {
    const valueChange = vi.fn()
    const itemInsert = vi.fn()
    const model = vi.fn()
    mount(() =>
      mention({
        onValueChange: valueChange,
        onItemInsert: itemInsert,
        'onUpdate:value': model,
      }),
    )
    await settle()
    const input = byId('input') as HTMLTextAreaElement
    type(input, 'Hi @al')
    await settle()
    const enter = key(input, 'Enter')
    expect(enter.defaultPrevented).toBe(true)
    await settle()
    expect(itemInsert).toHaveBeenCalledTimes(1)
    expect(itemInsert.mock.calls[0][0]).toBe('Alice')
    expect(valueChange.mock.calls.at(-1)![0]).toBe('Hi @Alice ')
    expect(model.mock.calls.at(-1)).toEqual(['Hi @Alice '])
    expect(input.value).toBe('Hi @Alice ')
    expect(input.selectionStart).toBe('Hi @Alice '.length)
    expect(byId('popup')).toBeNull()
  })

  it('inserts a pressed item, and cancels the insertion with eventDetails.cancel()', async () => {
    const container = mount(() =>
      mention({ onItemInsert: (_: string, details: { cancel(): void }) => details.cancel() }),
    )
    await settle()
    const input = byId('input') as HTMLTextAreaElement
    type(input, '@b')
    await settle()
    byId('item-Bob').dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
    await settle()
    expect(input.value).toBe('@b')
    expect(container).toBeTruthy()
  })

  it('follows a v-model:value the parent writes and keeps a controlled value it holds', async () => {
    const text = ref('start')
    mount(() =>
      mention({ value: text.value, 'onUpdate:value': (next: string) => (text.value = next) }),
    )
    await settle()
    const input = byId('input') as HTMLTextAreaElement
    expect(input.value).toBe('start')
    type(input, 'typed')
    await settle()
    expect(text.value).toBe('typed')
    text.value = 'from parent'
    await settle()
    expect(input.value).toBe('from parent')

    mount(() => mention({ value: 'kept', onValueChange: () => {} }, { 'data-testid': 'held' }))
    await settle()
    const held = byId('held') as HTMLTextAreaElement
    type(held, 'changed')
    await settle()
    expect(held.value).toBe('kept')
  })

  it('uses defaultValue as the first text and as the reset value', async () => {
    mount(() => h('form', { 'data-testid': 'form' }, [mention({ defaultValue: 'seed' })]))
    await settle()
    const input = byId('input') as HTMLTextAreaElement
    expect(input.value).toBe('seed')
    type(input, 'edited')
    await settle()
    ;(byId('form') as HTMLFormElement).reset()
    await settle()
    expect(input.value).toBe('seed')
  })

  it('takes a list of triggers and itemToInsertText', async () => {
    const valueChange = vi.fn()
    mount(() =>
      mention({
        trigger: ['@', '#'],
        itemToInsertText: (item: string, trigger: string) => `${trigger}[${item}]`,
        onValueChange: valueChange,
      }),
    )
    await settle()
    const input = byId('input') as HTMLTextAreaElement
    type(input, 'see #bo')
    await settle()
    expect(input.getAttribute('data-trigger')).toBe('#')
    key(input, 'Enter')
    await settle()
    expect(valueChange.mock.calls.at(-1)![0]).toBe('see #[Bob] ')
  })

  it('closes on Escape and does not reopen for the same query', async () => {
    const openChange = vi.fn()
    mount(() => mention({ onOpenChange: openChange }))
    await settle()
    const input = byId('input') as HTMLTextAreaElement
    type(input, '@a')
    await settle()
    key(input, 'Escape')
    await settle()
    expect(byId('popup')).toBeNull()
    expect(openChange.mock.calls.at(-1)![0]).toBe(false)
    expect(openChange.mock.calls.at(-1)![1].reason).toBe('escape-key')
    type(input, '@al')
    await settle()
    expect(byId('popup')).toBeNull()
  })

  it('moves the highlight with the arrow keys', async () => {
    const highlighted = vi.fn()
    mount(() => mention({ onItemHighlighted: highlighted, items: ['Ann', 'Anna', 'Annie'] }))
    await settle()
    const input = byId('input') as HTMLTextAreaElement
    type(input, '@an')
    await settle()
    expect(byId('item-Ann').hasAttribute('data-highlighted')).toBe(true)
    key(input, 'ArrowDown')
    await settle()
    expect(byId('item-Anna').hasAttribute('data-highlighted')).toBe(true)
    expect(highlighted.mock.calls.at(-1)![0]).toBe('Anna')
  })

  it('shows Empty with no match and gives the Root state to className functions', async () => {
    const container = mount(() =>
      h(MentionInput.Root, { items: NAMES }, () => [
        h(MentionInput.Input, { 'aria-label': 'Comment', 'data-testid': 'input' }),
        h(MentionInput.Portal, null, () =>
          h(MentionInput.Positioner, null, () =>
            h(
              MentionInput.Popup,
              {
                'data-testid': 'popup',
                className: (state: { trigger: string | null; open: boolean }) =>
                  `trigger-${state.trigger} open-${state.open}`,
              },
              () => [
                h(MentionInput.Empty, { 'data-testid': 'empty' }, () => 'No people'),
                h(MentionInput.List, null, (item: string) =>
                  h(MentionInput.Item, { key: item, value: item }, () => item),
                ),
              ],
            ),
          ),
        ),
      ]),
    )
    await settle()
    const input = byId('input') as HTMLTextAreaElement
    type(input, '@zz')
    await settle()
    expect(byId('empty').textContent).toContain('No people')
    expect(byId('popup').className).toContain('trigger-@')
    expect(byId('popup').className).toContain('open-true')
    expect(container).toBeTruthy()
  })

  it('exposes the Input element as $el and gives it to inputRef', async () => {
    const inputRef = ref<{ $el: Element } | null>(null)
    const object = { current: null as HTMLTextAreaElement | HTMLInputElement | null }
    const fn = vi.fn()
    mount(() =>
      h('div', [
        h(MentionInput.Root, { items: NAMES, inputRef: object }, () =>
          h(MentionInput.Input, { ref: inputRef, 'aria-label': 'a', 'data-testid': 'input' }),
        ),
        h(MentionInput.Root, { items: NAMES, inputRef: fn }, () =>
          h(MentionInput.Input, { 'aria-label': 'b', 'data-testid': 'other' }),
        ),
      ]),
    )
    await settle()
    expect(inputRef.value!.$el).toBe(byId('input'))
    expect(object.current).toBe(byId('input'))
    expect(fn).toHaveBeenCalledWith(byId('other'))
  })

  it('gives imperative actions through actionsRef, insertTrigger among them', async () => {
    const actionsRef = {
      current: null as null | { insertTrigger(trigger?: string): void; close(): void },
    }
    mount(() => mention({ actionsRef }))
    await settle()
    expect(actionsRef.current).not.toBeNull()
    const input = byId('input') as HTMLTextAreaElement
    input.focus()
    actionsRef.current!.insertTrigger('@')
    await settle()
    expect(input.value).toBe('@')
    expect(byId('popup')).not.toBeNull()
    actionsRef.current!.close()
    await settle()
    expect(byId('popup')).toBeNull()
  })

  it('names the Input with the Field label and marks the Field state', async () => {
    mount(() =>
      h(Field.Root, { name: 'comment' }, () => [
        h(Field.Label, { 'data-testid': 'label' }, () => 'Comment'),
        h(MentionInput.Root, { items: NAMES, required: true }, () => [
          h(MentionInput.Input, { 'data-testid': 'input' }),
        ]),
        h(Field.Description, { 'data-testid': 'description' }, () => 'Mention people'),
      ]),
    )
    await settle()
    const input = byId('input') as HTMLTextAreaElement
    expect(input.getAttribute('aria-labelledby')).toBe(byId('label').id)
    expect(byId('label').getAttribute('for')).toBe(input.id)
    expect(input.getAttribute('aria-describedby')).toContain(byId('description').id)
    expect(input.required).toBe(true)
    expect(input.name).toBe('comment')
    type(input, 'hello')
    await settle()
    expect(input.hasAttribute('data-filled')).toBe(true)
    expect(input.hasAttribute('data-dirty')).toBe(true)
  })

  it('locks the Input while disabled or read-only', async () => {
    mount(() =>
      h('div', [mention({ disabled: true }), mention({ readOnly: true }, { 'data-testid': 'ro' })]),
    )
    await settle()
    expect((byId('input') as HTMLTextAreaElement).disabled).toBe(true)
    const readOnly = byId('ro') as HTMLTextAreaElement
    expect(readOnly.readOnly).toBe(true)
    type(readOnly, '@a')
    await settle()
    expect(byId('item-Alice')).toBeNull()
  })

  it('passes class and attributes through the Input', async () => {
    mount(() => mention({}, { class: 'field', placeholder: 'Write', rows: 3 }))
    await settle()
    const input = byId('input') as HTMLTextAreaElement
    expect(input.classList.contains('field')).toBe(true)
    expect(input.getAttribute('placeholder')).toBe('Write')
    expect(input.rows).toBe(3)
  })

  it('renders a keyed item list from a function child and an item template', async () => {
    mount(() =>
      h(MentionInput.Root, { items: NAMES }, () => [
        h(MentionInput.Input, { 'aria-label': 'Comment', 'data-testid': 'input' }),
        h(MentionInput.Portal, null, () =>
          h(MentionInput.Positioner, null, () =>
            h(MentionInput.Popup, null, () =>
              h(
                MentionInput.List,
                { 'data-testid': 'list' },
                {
                  item: (item: string) =>
                    h(
                      MentionInput.Item,
                      { key: item, value: item, 'data-testid': `item-${item}` },
                      () => item,
                    ),
                },
              ),
            ),
          ),
        ),
      ]),
    )
    await settle()
    type(byId('input') as HTMLTextAreaElement, '@')
    await settle()
    expect(byId('list').querySelectorAll('[role="option"]')).toHaveLength(3)
  })

  it('warns once mounted for a Root with no Input', async () => {
    mount(() => h(MentionInput.Root, { items: NAMES }, () => h('div')))
    await settle()
    expect(logged()).toContain('MentionInput.Input')
    clearLogs()
  })

  it('throws for a part outside a Root', async () => {
    const errors: unknown[] = []
    const container = document.createElement('div')
    document.body.append(container)
    const app = createApp({ render: () => h(MentionInput.Input) })
    app.config.errorHandler = (error) => void errors.push(error)
    app.mount(container)
    cleanups.push(() => (app.unmount(), container.remove()))
    expect(String(errors[0])).toContain('MentionInputRootContext is missing')
    clearLogs()
  })

  it('renders on the server and hydrates without a log', async () => {
    const valueChange = vi.fn()
    const render = () =>
      h(
        MentionInput.Root,
        { items: NAMES, defaultValue: 'Hi @al', name: 'comment', onValueChange: valueChange },
        () => [h(MentionInput.Input, { 'aria-label': 'Comment', 'data-testid': 'input' }), popup()],
      )
    const html = await renderToString(createSSRApp({ render }))
    expect(html).toContain('<textarea')
    expect(html).toContain('role="status"')
    const container = document.createElement('div')
    container.innerHTML = html
    document.body.append(container)
    const app = createSSRApp({ render })
    app.mount(container)
    cleanups.push(() => (app.unmount(), container.remove()))
    await settle()
    const input = byId('input') as HTMLTextAreaElement
    expect(input.value).toBe('Hi @al')
    type(input, 'Hi @bo')
    await settle()
    expect(byId('item-Bob')).not.toBeNull()
  })
})
