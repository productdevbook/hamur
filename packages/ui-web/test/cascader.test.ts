import { afterEach, describe, expect, it, vi } from 'vitest'
import '../src/cascader/index'

const isJSDOM = navigator.userAgent.includes('jsdom')

const tick = (ms = 20) => new Promise((resolve) => setTimeout(resolve, ms))

const Pointer = (globalThis.PointerEvent ?? MouseEvent) as typeof MouseEvent
const POINTER = { bubbles: true, cancelable: true, composed: true, button: 0, pointerType: 'mouse' }

/** A primary-button press: pointer and mouse down, focus, up, then the click. */
async function press(target: Element) {
  target.dispatchEvent(new Pointer('pointerdown', POINTER))
  target.dispatchEvent(new MouseEvent('mousedown', POINTER))
  target.closest<HTMLElement>('button, input, [tabindex]')?.focus()
  target.dispatchEvent(new Pointer('pointerup', POINTER))
  target.dispatchEvent(new MouseEvent('mouseup', POINTER))
  target.dispatchEvent(new MouseEvent('click', POINTER))
  await tick()
}

/** A key pressed on the focused element. */
async function pressKey(name: string, target: Element = document.activeElement!) {
  target.dispatchEvent(
    new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, composed: true }),
  )
  target.dispatchEvent(
    new KeyboardEvent('keyup', { key: name, bubbles: true, cancelable: true, composed: true }),
  )
  await tick()
}

afterEach(() => {
  document.body.innerHTML = ''
})

const CHILDREN: Record<string, string[]> = {
  asia: ['japan'],
  japan: ['tokyo', 'osaka'],
  europe: ['france'],
  france: ['paris'],
}
const NAMES: Record<string, string> = {
  asia: 'Asia',
  japan: 'Japan',
  tokyo: 'Tokyo',
  osaka: 'Osaka',
  europe: 'Europe',
  france: 'France',
  paris: 'Paris',
}

type Root = HTMLElement & {
  value: unknown
  items: string[]
  getItemChildren(value: string): string[] | undefined
  itemToStringLabel(value: string): string
  readonly validity: ValidityState
}

/** An inline Cascader named `place` in a form, its data and value set before it upgrades. */
function mount(value: unknown, { around = '$', required = false, columns = '' } = {}) {
  const template = document.createElement('template')
  template.innerHTML = `<form>${around.replace(
    '$',
    `<hamur-cascader name="place"${required ? ' required' : ''}>
      <hamur-cascader-columns aria-label="Place">${columns}</hamur-cascader-columns>
    </hamur-cascader>`,
  )}</form>`
  const root = template.content.querySelector('hamur-cascader') as unknown as Root
  root.items = ['asia', 'europe']
  root.getItemChildren = (item) => CHILDREN[item]
  root.itemToStringLabel = (item) => NAMES[item]
  if (value !== undefined) root.value = value
  const container = document.createElement('div')
  container.append(template.content)
  document.body.append(container)
  return { form: container.querySelector('form')!, root, container }
}

const submitted = (form: HTMLFormElement) => [...new FormData(form).entries()]
const treeitem = (name: string) =>
  [...document.querySelectorAll<HTMLElement>('[role="treeitem"]')].find(
    (element) => element.textContent?.replace('›', '').trim() === name,
  )!
const columnTexts = (container: ParentNode) =>
  [...container.querySelectorAll('hamur-cascader-column')].map((column) =>
    [...column.querySelectorAll('hamur-cascader-item-text')].map((text) => text.textContent),
  )

/** Resets the form with an ancestor that cancels the `reset`, and waits for the task after it. */
async function resetCancelled(form: HTMLFormElement) {
  const cancel = vi.fn((event: Event) => event.preventDefault())
  document.addEventListener('reset', cancel)
  try {
    form.reset()
    await tick()
    await tick()
  } finally {
    document.removeEventListener('reset', cancel)
  }
  expect(cancel).toHaveBeenCalledTimes(1)
}

describe('Cascader form association', () => {
  it('renders a column per level of the open path, with no hidden input, and submits the value', async () => {
    const { form, container } = mount('tokyo')
    await tick()
    expect(form.querySelector('input')).toBe(null)
    expect(columnTexts(container)).toEqual([['Asia', 'Europe'], ['Japan'], ['Tokyo', 'Osaka']])
    expect(treeitem('Tokyo').getAttribute('aria-selected')).toBe('true')
    expect(submitted(form)).toEqual([['place', 'tokyo']])
  })

  it('opens a parent on a click and chooses a leaf', async () => {
    const { form, container } = mount(undefined)
    await tick()
    expect(columnTexts(container)).toEqual([['Asia', 'Europe'], ['Japan']])
    await press(treeitem('Europe'))
    await tick()
    await press(treeitem('France'))
    await tick()
    expect(columnTexts(container)).toEqual([['Asia', 'Europe'], ['France'], ['Paris']])
    await press(treeitem('Paris'))
    await tick()
    expect(submitted(form)).toEqual([['place', 'paris']])
  })

  it('renders the columns and items of its templates', async () => {
    const { container } = mount('japan', {
      columns: `<template><hamur-cascader-column class="column"><template><hamur-cascader-item class="item"><b><hamur-cascader-item-text></hamur-cascader-item-text></b></hamur-cascader-item></template></hamur-cascader-column></template>`,
    })
    await tick()
    expect(container.querySelectorAll('.column').length).toBe(3)
    expect([...container.querySelectorAll('.item b')].map((bold) => bold.textContent)).toEqual([
      'Asia',
      'Europe',
      'Japan',
      'Tokyo',
      'Osaka',
    ])
  })

  it('puts the value back on reset', async () => {
    const { form } = mount('tokyo')
    await tick()
    await press(treeitem('Osaka'))
    await tick()
    expect(submitted(form)).toEqual([['place', 'osaka']])
    form.reset()
    await tick()
    expect(submitted(form)).toEqual([['place', 'tokyo']])
    expect(treeitem('Tokyo').getAttribute('aria-selected')).toBe('true')
  })

  it('keeps the value when an ancestor calls preventDefault() on the reset', async () => {
    const { form } = mount('tokyo')
    await tick()
    await press(treeitem('Osaka'))
    await tick()
    await resetCancelled(form)
    expect(submitted(form)).toEqual([['place', 'osaka']])
    expect(treeitem('Osaka').getAttribute('aria-selected')).toBe('true')
  })

  it('is invalid while required and empty', async () => {
    const { root } = mount(undefined, { required: true })
    await tick()
    expect(root.validity.valueMissing).toBe(true)
    root.value = 'paris'
    await tick()
    expect(root.validity.valid).toBe(true)
  })

  // jsdom never calls a form-associated element's `formDisabledCallback`.
  it.skipIf(isJSDOM)(
    'is not submitted inside a disabled fieldset, and submitted again once enabled',
    async () => {
      const { form } = mount('tokyo', { around: '<fieldset disabled>$</fieldset>' })
      await tick()
      expect(submitted(form)).toEqual([])
      form.querySelector('fieldset')!.disabled = false
      await tick()
      expect(submitted(form)).toEqual([['place', 'tokyo']])
    },
  )
})

type Detail = { value: unknown; details: { reason: string } }

/** The `detail`s of the `type` events the element fires from now on. */
function events(target: EventTarget, type: string) {
  const seen: Detail[] = []
  target.addEventListener(type, (event) => seen.push((event as CustomEvent<Detail>).detail))
  return seen
}

const focusedText = () => document.activeElement?.textContent?.replace('›', '').trim()
const expandedItems = () =>
  [...document.querySelectorAll('[role="treeitem"][aria-expanded="true"]')].map((element) =>
    element.textContent?.replace('›', '').trim(),
  )

describe('Cascader keyboard', () => {
  it('moves through a column with Down, Up, Home and End, and opens the column of the highlighted parent', async () => {
    const { container } = mount(undefined)
    await tick()
    treeitem('Asia').focus()
    await tick()
    await pressKey('ArrowDown')
    expect(focusedText()).toBe('Europe')
    expect(columnTexts(container)).toEqual([['Asia', 'Europe'], ['France']])
    await pressKey('Home')
    expect(focusedText()).toBe('Asia')
    expect(columnTexts(container)).toEqual([['Asia', 'Europe'], ['Japan']])
    await pressKey('End')
    expect(focusedText()).toBe('Europe')
    await pressKey('ArrowUp')
    expect(focusedText()).toBe('Asia')
  })

  it('enters a parent with Right, goes back out with Left, and chooses a leaf with Enter', async () => {
    const { form, root, container } = mount(undefined)
    const changes = events(root, 'valuechange')
    await tick()
    treeitem('Asia').focus()
    await tick()
    await pressKey('ArrowRight')
    expect(focusedText()).toBe('Japan')
    await pressKey('ArrowRight')
    expect(focusedText()).toBe('Tokyo')
    expect(columnTexts(container)).toEqual([['Asia', 'Europe'], ['Japan'], ['Tokyo', 'Osaka']])
    await pressKey('ArrowRight')
    expect(focusedText()).toBe('Tokyo')
    await pressKey('ArrowLeft')
    expect(focusedText()).toBe('Japan')
    await pressKey('ArrowLeft')
    expect(focusedText()).toBe('Asia')
    await pressKey('ArrowLeft')
    expect(focusedText()).toBe('Asia')
    expect(changes).toEqual([])
    await pressKey('ArrowRight')
    await pressKey('ArrowRight')
    await pressKey('ArrowDown')
    await pressKey('Enter')
    expect(changes.map((change) => [change.value, change.details.reason])).toEqual([
      ['osaka', 'item-press'],
    ])
    expect(submitted(form)).toEqual([['place', 'osaka']])
    expect(treeitem('Osaka').getAttribute('aria-selected')).toBe('true')
  })

  it('enters with Left and goes out with Right in a right-to-left document', async () => {
    mount(undefined, { around: '<div dir="rtl">$</div>' })
    await tick()
    treeitem('Asia').focus()
    await tick()
    await pressKey('ArrowRight')
    expect(focusedText()).toBe('Asia')
    await pressKey('ArrowLeft')
    expect(focusedText()).toBe('Japan')
    await pressKey('ArrowLeft')
    expect(focusedText()).toBe('Tokyo')
    await pressKey('ArrowRight')
    expect(focusedText()).toBe('Japan')
  })
})

describe('Cascader open path and controlled state', () => {
  it('marks the parents on the path of the value as expanded, each owning the next column', async () => {
    mount('paris')
    await tick()
    expect(expandedItems()).toEqual(['Europe', 'France'])
    const owned = treeitem('Europe').getAttribute('aria-owns')!
    expect(document.getElementById(owned)?.textContent).toContain('France')
    expect(treeitem('Paris').getAttribute('tabindex')).toBe('0')
  })

  it('shows the path of a value the app sets, and reports the value the user chooses', async () => {
    const { root, container, form } = mount('tokyo')
    const changes = events(root, 'valuechange')
    await tick()
    root.value = 'paris'
    await tick()
    expect(columnTexts(container)).toEqual([['Asia', 'Europe'], ['France'], ['Paris']])
    expect(treeitem('Paris').getAttribute('aria-selected')).toBe('true')
    expect(submitted(form)).toEqual([['place', 'paris']])
    expect(changes).toEqual([])
    await press(treeitem('Asia'))
    await press(treeitem('Japan'))
    expect(changes).toEqual([])
    await press(treeitem('Tokyo'))
    expect(changes.map((change) => change.value)).toEqual(['tokyo'])
    expect(submitted(form)).toEqual([['place', 'tokyo']])
  })

  it('opens the path of a highlight the app sets, and reports the highlight the keys move', async () => {
    const { root, container } = mount(undefined)
    const highlights = events(root, 'highlightchange')
    await tick()
    ;(root as unknown as Record<string, unknown>).highlightedValue = 'france'
    await tick()
    expect(columnTexts(container)).toEqual([['Asia', 'Europe'], ['France'], ['Paris']])
    expect(treeitem('France').getAttribute('tabindex')).toBe('0')
    expect(treeitem('France').getAttribute('data-highlighted')).toBe('')
    treeitem('France').focus()
    await tick()
    await pressKey('ArrowRight')
    expect(highlights.map((change) => change.value).at(-1)).toBe('paris')
  })
})

/** A Cascader in a popup, with a search Input when `input` is set. */
function mountPopup({ value, input = false }: { value?: unknown; input?: boolean } = {}) {
  const template = document.createElement('template')
  template.innerHTML = `<form><hamur-cascader name="place">
      <hamur-cascader-trigger><button type="button"><hamur-cascader-value placeholder="Choose a city"></hamur-cascader-value></button></hamur-cascader-trigger>
      <hamur-cascader-portal><hamur-cascader-positioner><hamur-cascader-popup>
        ${input ? '<hamur-cascader-input><input aria-label="Search" /></hamur-cascader-input>' : ''}
        <hamur-cascader-columns aria-label="Place"></hamur-cascader-columns>
      </hamur-cascader-popup></hamur-cascader-positioner></hamur-cascader-portal>
    </hamur-cascader></form><button type="button" id="outside">Outside</button>`
  const root = template.content.querySelector('hamur-cascader') as unknown as Root
  root.items = ['asia', 'europe']
  root.getItemChildren = (item) => CHILDREN[item]
  root.itemToStringLabel = (item) => NAMES[item]
  if (value !== undefined) root.value = value
  const container = document.createElement('div')
  container.append(template.content)
  document.body.append(container)
  const button = container.querySelector('button')!
  return {
    root,
    button,
    opens: events(root, 'openchange'),
    valueText: () => container.querySelector('hamur-cascader-value')!.textContent,
  }
}

const reasons = (seen: Detail[]) => seen.map((change) => [change.value, change.details.reason])
const searchInput = () => document.querySelector<HTMLInputElement>('hamur-cascader-input input')!

describe('Cascader popup', () => {
  it('opens on a press with reason trigger-press, on the selected item', async () => {
    const { button, opens } = mountPopup({ value: 'paris' })
    await tick()
    await press(button)
    await tick()
    expect(reasons(opens)).toEqual([[true, 'trigger-press']])
    expect(button.getAttribute('aria-expanded')).toBe('true')
    expect(focusedText()).toBe('Paris')
    expect(columnTexts(document)).toEqual([['Asia', 'Europe'], ['France'], ['Paris']])
  })

  it('opens on ArrowDown with reason list-navigation, on the first item', async () => {
    const { button, opens } = mountPopup()
    await tick()
    button.focus()
    await pressKey('ArrowDown')
    await tick()
    expect(reasons(opens)).toEqual([[true, 'list-navigation']])
    expect(focusedText()).toBe('Asia')
  })

  it('closes with reason escape-key and focuses the Trigger', async () => {
    const { button, opens } = mountPopup()
    await tick()
    await press(button)
    await tick()
    await pressKey('ArrowRight')
    expect(focusedText()).toBe('Japan')
    await pressKey('Escape')
    await tick()
    expect(reasons(opens)).toEqual([
      [true, 'trigger-press'],
      [false, 'escape-key'],
    ])
    expect(button.getAttribute('aria-expanded')).toBe('false')
    expect(document.activeElement).toBe(button)
  })

  it('closes with reason outside-press and chooses nothing', async () => {
    const { root, button, opens, valueText } = mountPopup()
    const changes = events(root, 'valuechange')
    await tick()
    await press(button)
    await tick()
    await press(document.querySelector('#outside')!)
    await tick()
    expect(reasons(opens)).toEqual([
      [true, 'trigger-press'],
      [false, 'outside-press'],
    ])
    expect(changes).toEqual([])
    expect(valueText()).toBe('Choose a city')
  })

  it('closes with reason item-press when a leaf is chosen, and shows its path', async () => {
    const { root, button, opens, valueText } = mountPopup()
    const changes = events(root, 'valuechange')
    await tick()
    await press(button)
    await tick()
    await press(treeitem('Europe'))
    expect(reasons(opens)).toEqual([[true, 'trigger-press']])
    await press(treeitem('France'))
    await press(treeitem('Paris'))
    await tick()
    expect(reasons(changes)).toEqual([['paris', 'item-press']])
    expect(reasons(opens)).toEqual([
      [true, 'trigger-press'],
      [false, 'item-press'],
    ])
    expect(valueText()).toBe('Europe / France / Paris')
  })
})

const type = async (text: string) => {
  const input = searchInput()
  input.value = text
  input.dispatchEvent(new Event('input', { bubbles: true, composed: true }))
  await tick()
}
const active = () =>
  document
    .getElementById(searchInput().getAttribute('aria-activedescendant') ?? '')
    ?.querySelector('hamur-cascader-item-text')?.textContent

describe('Cascader search', () => {
  it('shows one results column of the matching leaves by their paths, moved through with the keys', async () => {
    const { root } = mountPopup({ input: true })
    const queries = events(root, 'inputvaluechange')
    await tick()
    await press(document.querySelector('hamur-cascader-trigger button')!)
    searchInput().focus()
    await type('japan')
    expect(reasons(queries)).toEqual([['japan', 'input-change']])
    const columns = document.querySelectorAll('hamur-cascader-column')
    expect(columns).toHaveLength(1)
    expect(columns[0].hasAttribute('data-results')).toBe(true)
    expect(columnTexts(document)).toEqual([['Asia / Japan / Tokyo', 'Asia / Japan / Osaka']])
    expect(document.querySelector('hamur-cascader-columns')!.hasAttribute('data-filtering')).toBe(
      true,
    )
    await pressKey('End')
    expect(active()).toBe('Asia / Japan / Osaka')
    await pressKey('Home')
    expect(active()).toBe('Asia / Japan / Tokyo')
  })

  it('chooses the highlighted result with Enter, closes and clears the query', async () => {
    const { root, opens, valueText } = mountPopup({ input: true })
    const changes = events(root, 'valuechange')
    const queries = events(root, 'inputvaluechange')
    await tick()
    await press(document.querySelector('hamur-cascader-trigger button')!)
    searchInput().focus()
    await type('japan')
    await pressKey('End')
    await pressKey('Enter')
    await tick()
    expect(reasons(changes)).toEqual([['osaka', 'item-press']])
    expect(reasons(opens).at(-1)).toEqual([false, 'item-press'])
    expect(valueText()).toBe('Asia / Japan / Osaka')
    expect(queries.map((query) => query.value).at(-1)).toBe('')
  })
})

describe('Cascader search Escape', () => {
  it('clears the query with reason input-clear on the first Escape and closes on the second', async () => {
    const { root, opens } = mountPopup({ input: true })
    const queries = events(root, 'inputvaluechange')
    await tick()
    await press(document.querySelector('hamur-cascader-trigger button')!)
    searchInput().focus()
    await type('japan')
    await pressKey('Escape')
    await tick()
    expect(reasons(queries)).toEqual([
      ['japan', 'input-change'],
      ['', 'input-clear'],
    ])
    expect(reasons(opens)).toEqual([[true, 'trigger-press']])
    expect(searchInput().value).toBe('')
    await pressKey('Escape', searchInput())
    await tick()
    expect(reasons(opens)).toEqual([
      [true, 'trigger-press'],
      [false, 'escape-key'],
    ])
  })
})
