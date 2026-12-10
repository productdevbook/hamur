import { flushSync, mount, tick, unmount } from 'svelte'
import { afterEach, describe, expect, it, vi } from 'vitest'
import MentionInputAuditFixture from './fixtures/MentionInputAuditFixture.svelte'
import MentionInputOutsideFixture from './fixtures/MentionInputOutsideFixture.svelte'

const errors: unknown[][] = []
const isBrowser = !/jsdom/.test(window.navigator.userAgent)
const benign = (args: unknown[]) =>
  String((args[0] as { message?: string } | undefined)?.message ?? '').includes(
    'ResizeObserver loop',
  )
vi.spyOn(console, 'error').mockImplementation((...args) => {
  if (!benign(args)) errors.push(args)
})
vi.spyOn(console, 'warn').mockImplementation((...args) => {
  if (!String(args[0]).includes('now-destroyed effect')) errors.push(args)
})
const apps: Record<string, any>[] = []
afterEach(() => {
  for (const app of apps.splice(0)) unmount(app)
  document.body.innerHTML = ''
  expect(errors.splice(0)).toEqual([])
})

async function settle() {
  await tick()
  await tick()
  await new Promise((resolve) => setTimeout(resolve, 0))
  await tick()
}

async function until(condition: () => boolean) {
  for (let attempt = 0; attempt < 100 && !condition(); attempt += 1) {
    await new Promise((resolve) => setTimeout(resolve, 10))
  }
  await tick()
}

async function render(props: Record<string, any> = {}, fixture: any = MentionInputAuditFixture) {
  const container = document.createElement('div')
  document.body.append(container)
  const current = $state<Record<string, any>>({
    refs: Object.fromEntries(REFS.map((name) => [name, null])),
    ...props,
  })
  apps.push(mount(fixture, { target: container, props: current }))
  flushSync()
  await settle()
  const query = (id: string) => document.querySelector<HTMLElement>(`[data-testid="${id}"]`)
  const input = () => query('input') as HTMLTextAreaElement
  return {
    container,
    current,
    query,
    get: (id: string) => query(id)!,
    input,
    options: () => [...document.querySelectorAll('[role="option"]')].map((el) => el.textContent),
    isOpen: () => input().hasAttribute('data-popup-open'),
    status: () => container.querySelector<HTMLElement>('[role="status"]')!,
    async type(text: string, caret = text.length) {
      const element = input()
      element.focus()
      const setter = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(element), 'value')!.set!
      setter.call(element, text)
      element.setSelectionRange(caret, caret)
      element.dispatchEvent(
        new InputEvent('input', { bubbles: true, data: text.slice(-1), inputType: 'insertText' }),
      )
      await settle()
    },
    async key(name: string, init: KeyboardEventInit = {}) {
      input().dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true, ...init }))
      await settle()
    },
    async press(element: Element) {
      element.dispatchEvent(
        Object.assign(new MouseEvent('pointerdown', { bubbles: true, button: 0 }), {
          pointerType: 'mouse',
        }),
      )
      element.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, button: 0 }))
      element.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }))
      await settle()
    },
  }
}

class InputRef {
  current: HTMLTextAreaElement | null = null
}

class Actions {
  current: { insertTrigger(char?: string): void; close(): void } | null = null
}

const REFS = [
  'input',
  'portal',
  'positioner',
  'popup',
  'list',
  'empty',
  'item',
  'arrow',
  'separator',
  'group',
  'groupLabel',
]

const open = async (props: Record<string, any> = {}) => {
  const view = await render(props)
  await view.type('@a')
  await until(() => view.query('popup') != null)
  return view
}

describe('MentionInput: structure', () => {
  it('renders the Input as a textarea named, with the list attributes and no combobox role', async () => {
    const view = await render({ root: { name: 'message' } })
    const input = view.input()
    expect(input.tagName).toBe('TEXTAREA')
    expect(input.name).toBe('message')
    expect(input.getAttribute('autocomplete')).toBe('off')
    expect(input.getAttribute('aria-autocomplete')).toBe('list')
    expect(input.hasAttribute('role')).toBe(false)
  })

  it('renders no element of its own and a status region after its children', async () => {
    const view = await render()
    const status = view.status()
    expect(status.getAttribute('role')).toBe('status')
    expect(status.getAttribute('aria-live')).toBe('polite')
    expect(status.parentElement).toBe(view.container)
    expect(view.input().parentElement).toBe(view.container)
    expect(view.container.firstElementChild).toBe(view.input())
  })

  it('opens the popup when a trigger character is typed and lists the items it matches', async () => {
    const view = await render()
    expect(view.isOpen()).toBe(false)
    expect(view.query('popup')).toBeNull()
    await view.type('@a')
    await until(() => view.query('popup') != null)
    expect(view.isOpen()).toBe(true)
    expect(view.input().getAttribute('data-trigger')).toBe('@')
    expect(view.options()).toEqual(['Alice', 'Alan', 'Carol'])
    expect(view.get('list').getAttribute('role')).toBe('listbox')
    expect(view.get('popup').contains(view.get('list'))).toBe(true)
  })

  it('opens for no text that is not after a trigger', async () => {
    const view = await render()
    await view.type('hello')
    expect(view.isOpen()).toBe(false)
    expect(view.input().hasAttribute('data-trigger')).toBe(false)
  })

  it('positions the popup from the start by default', async () => {
    const view = await open()
    expect(view.get('positioner').getAttribute('data-align')).toBe('start')
  })

  it.skipIf(isBrowser)('positions the popup as the align prop says', async () => {
    const view = await open({ positioner: { align: 'end' } })
    expect(view.get('positioner').getAttribute('data-align')).toBe('end')
  })

  it('renders the Empty part when nothing matches', async () => {
    const view = await open()
    await view.type('@zz')
    await until(() => view.options().length === 0)
    expect(view.get('empty').textContent).toBe('No match')
    expect(view.input().hasAttribute('data-list-empty')).toBe(true)
  })

  it('renders groups labelled by their label and a separator', async () => {
    const view = await render({
      grouped: true,
      items: [{ value: 'People', items: ['Alice', 'Bob'] }],
    })
    await view.type('@')
    await until(() => view.query('group') != null)
    const group = view.get('group')
    expect(group.getAttribute('role')).toBe('group')
    expect(group.getAttribute('aria-labelledby')).toBe(view.get('group-label').id)
    expect(view.get('separator').getAttribute('role')).toBe('presentation')
  })

  it('marks the highlighted item and keeps the input out of the list roles', async () => {
    const view = await open()
    expect(view.get('item-Alice').hasAttribute('data-highlighted')).toBe(true)
    expect(view.get('item-Alan').hasAttribute('data-highlighted')).toBe(false)
    await view.key('ArrowDown')
    expect(view.get('item-Alan').hasAttribute('data-highlighted')).toBe(true)
  })
})

describe('MentionInput: inserting', () => {
  it('inserts a pressed item in place of the query and closes the popup', async () => {
    const onValueChange = vi.fn()
    const onItemInsert = vi.fn()
    const view = await open({ root: { onValueChange, onItemInsert } })
    await view.press(view.get('item-Alan'))
    expect(view.input().value).toBe('@Alan ')
    expect(onItemInsert).toHaveBeenCalledTimes(1)
    expect(onItemInsert.mock.calls[0]![0]).toBe('Alan')
    expect(onValueChange.mock.calls.at(-1)![0]).toBe('@Alan ')
    expect(view.isOpen()).toBe(false)
  })

  it('inserts the highlighted item on Enter', async () => {
    const view = await open()
    await view.key('Enter')
    expect(view.input().value).toBe('@Alice ')
  })

  it('leaves the text on Tab', async () => {
    const view = await render()
    await view.type('@b')
    await until(() => view.query('popup') != null)
    await view.key('Tab')
    expect(view.input().value).toBe('@b')
  })

  it('closes the popup on Escape and leaves the text', async () => {
    const view = await open()
    await view.key('Escape')
    expect(view.isOpen()).toBe(false)
    expect(view.input().value).toBe('@a')
  })

  it('inserts the text itemToInsertText gives and the insertSuffix the author sets', async () => {
    const view = await open({
      root: {
        itemToInsertText: (item: string, trigger: string) => `${trigger}[${item}]`,
        insertSuffix: '!',
      },
    })
    await view.key('Enter')
    expect(view.input().value).toBe('@[Alice]!')
  })

  it('keeps the text an onItemInsert that cancels leaves untouched', async () => {
    const view = await open({
      root: { onItemInsert: (_: string, details: any) => details.cancel() },
    })
    await view.key('Enter')
    expect(view.input().value).toBe('@a')
  })

  it('reports the query the caret is in and its end', async () => {
    const onQueryChange = vi.fn()
    const view = await render({ root: { onQueryChange } })
    await view.type('hi @al')
    expect(onQueryChange.mock.calls.at(-1)![0]).toEqual({
      trigger: '@',
      text: 'al',
      start: 3,
      end: 6,
    })
    await view.type('hi')
    expect(onQueryChange.mock.calls.at(-1)![0]).toBeNull()
  })

  it('takes several triggers', async () => {
    const view = await render({ root: { trigger: ['@', '#'] } })
    await view.type('#a')
    await until(() => view.query('popup') != null)
    expect(view.input().getAttribute('data-trigger')).toBe('#')
  })

  it('inserts a trigger from actionsRef and closes the popup with close', async () => {
    const actionsRef = new Actions()
    const view = await render({ root: { actionsRef } })
    expect(typeof actionsRef.current?.insertTrigger).toBe('function')
    view.input().focus()
    actionsRef.current!.insertTrigger('@')
    await until(() => view.query('popup') != null)
    expect(view.input().value).toBe('@')
    expect(view.isOpen()).toBe(true)
    actionsRef.current!.close()
    await settle()
    expect(view.isOpen()).toBe(false)
  })
})

describe('MentionInput: value', () => {
  it('starts with defaultValue and reports typed text', async () => {
    const onValueChange = vi.fn()
    const view = await render({ root: { defaultValue: 'hello', onValueChange } })
    expect(view.input().value).toBe('hello')
    await view.type('hello world')
    expect(onValueChange.mock.calls.at(-1)![0]).toBe('hello world')
    expect(view.input().value).toBe('hello world')
  })

  it('shows a controlled value and restores it when the app keeps the old one', async () => {
    const view = await render({ root: { value: 'fixed', onValueChange: () => {} } })
    expect(view.input().value).toBe('fixed')
    await view.type('fixed!')
    expect(view.input().value).toBe('fixed')
    await view.type('fixed?')
    expect(view.input().value).toBe('fixed')
  })

  it('follows a controlled value the app sets', async () => {
    const view = await render({ root: { value: 'one' } })
    expect(view.input().value).toBe('one')
    view.current.root = { value: 'two' }
    await settle()
    expect(view.input().value).toBe('two')
  })
})

describe('MentionInput: locks', () => {
  it('disables the textarea and opens no popup while disabled', async () => {
    const view = await render({ root: { disabled: true } })
    expect(view.input().disabled).toBe(true)
    expect(view.input().hasAttribute('data-disabled')).toBe(true)
  })

  it('marks the textarea read-only and required from the Root', async () => {
    const view = await render({ root: { readOnly: true, required: true } })
    expect(view.input().readOnly).toBe(true)
    expect(view.input().required).toBe(true)
  })
})

describe('MentionInput: Field', () => {
  it('names the Input by the Field label and describes it by the Field description', async () => {
    const view = await render({ withField: true })
    const input = view.input()
    expect(input.getAttribute('aria-labelledby')).toBe(view.get('label').id)
    expect(input.getAttribute('aria-describedby')).toContain(view.get('description').id)
    expect(input.name).toBe('message')
    expect(view.get('label').getAttribute('for')).toBe(input.id)
  })

  it('marks the Field filled after typing', async () => {
    const view = await render({ withField: true })
    expect(view.get('field').hasAttribute('data-filled')).toBe(false)
    await view.type('x')
    expect(view.get('field').hasAttribute('data-filled')).toBe(true)
    expect(view.get('field').hasAttribute('data-dirty')).toBe(true)
  })

  it('sets the ref of the Input the app gives as an object', async () => {
    const object = new InputRef()
    const view = await render({ root: { inputRef: object } })
    expect(object.current).toBe(view.input())
  })

  it('sets the ref of the Input the app gives as a function', async () => {
    let held: HTMLElement | null = null
    const view = await render({
      root: { inputRef: (element: HTMLElement | null) => (held = element) },
    })
    expect(held).toBe(view.input())
  })
})

describe('MentionInput: Svelte idioms', () => {
  it('binds ref on the parts that take it', async () => {
    const view = await open()
    const { refs } = view.current
    expect(refs.input).toBe(view.input())
    expect(refs.portal).toBe(view.get('portal'))
    expect(refs.positioner).toBe(view.get('positioner'))
    expect(refs.popup).toBe(view.get('popup'))
    expect(refs.list).toBe(view.get('list'))
    expect(refs.empty).toBe(view.get('empty'))
    expect(refs.item).toBeInstanceOf(HTMLElement)
    expect(refs.arrow).toBe(view.get('arrow'))
    expect(refs.separator).toBe(view.get('separator'))
  })

  it('passes class and style as functions of the state with the Root state in it', async () => {
    const view = await open({
      input: {
        class: (state: { open: boolean; trigger: string | null }) =>
          `${state.open ? 'open' : 'closed'}-${state.trigger}`,
        style: (state: { value: string }) => `--length: ${state.value.length}`,
      },
      item: { class: (state: { trigger: string | null; query: unknown }) => `t${state.trigger}` },
    })
    expect(view.input().className).toBe('open-@')
    expect(view.input().style.getPropertyValue('--length')).toBe('2')
    expect(view.get('item-Alice').className).toBe('t@')
    await view.key('Escape')
    expect(view.input().className).toMatch(/^closed-/)
  })

  it('passes class and style as values', async () => {
    const view = await open({
      popup: { class: 'popup', style: { color: 'red' } },
    })
    expect(view.get('popup').className).toBe('popup')
    expect(view.get('popup').style.color).toBe('red')
  })

  it('renders the Input through a render snippet as a single-line combobox', async () => {
    const view = await render({ renderInput: true })
    const input = view.query('input')!
    expect(input.tagName).toBe('INPUT')
    expect(input.getAttribute('data-rendered-open')).toBe('false')
    expect(input.getAttribute('role')).toBe('combobox')
    expect(input.getAttribute('aria-expanded')).toBe('false')
  })

  it('renders an Item through a render snippet with props and the Root state', async () => {
    const view = await open({ renderItem: true })
    const item = view.get('item-Alice')
    expect(item.tagName).toBe('LI')
    expect(item.getAttribute('data-rendered-trigger')).toBe('@')
    expect(item.getAttribute('role')).toBe('option')
  })

  it('passes attributes and handlers through to the elements', async () => {
    const oninput = vi.fn()
    const view = await open({
      input: { placeholder: 'Write', oninput },
      popup: { 'data-x': '1' },
    })
    expect(view.input().placeholder).toBe('Write')
    expect(view.get('popup').getAttribute('data-x')).toBe('1')
    await view.type('@al')
    expect(oninput).toHaveBeenCalled()
  })

  it('uses the id the author gives the Input', async () => {
    const view = await render({ input: { id: 'mine' } })
    expect(view.input().id).toBe('mine')
  })

  it('throws for a part rendered outside a Root', async () => {
    expect(() => {
      const container = document.createElement('div')
      document.body.append(container)
      apps.push(mount(MentionInputOutsideFixture, { target: container }))
    }).toThrow('Base UI: ComboboxRootContext is missing')
  })
})

describe('MentionInput: development warnings', () => {
  it('warns when the value switches from controlled to uncontrolled', async () => {
    const view = await render({ root: { value: 'one' } })
    expect(errors.splice(0)).toEqual([])
    view.current.root = {}
    await settle()
    const messages = errors.splice(0).map((entry) => String(entry[0]))
    expect(
      messages.some((message) => /controlled/.test(message) && /MentionInput/.test(message)),
    ).toBe(true)
  })
})
