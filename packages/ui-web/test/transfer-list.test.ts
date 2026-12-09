import { afterEach, describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'
import '../src/transfer-list/index'

const tick = () => new Promise((resolve) => setTimeout(resolve))

afterEach(() => {
  document.body.innerHTML = ''
})

const ITEMS = ['alpha', 'beta', 'gamma']

const side = (name: 'source' | 'target', label: string) =>
  `<hamur-transfer-list-${name}><hamur-transfer-list-label>${label}</hamur-transfer-list-label><hamur-transfer-list-filter><input aria-label="Filter ${label}"></hamur-transfer-list-filter><hamur-transfer-list-list><template><hamur-transfer-list-item><hamur-transfer-list-item-text></hamur-transfer-list-item-text></hamur-transfer-list-item></template></hamur-transfer-list-list></hamur-transfer-list-${name}>`

/** A TransferList named `chosen` in a form, its items and value set before it upgrades. */
function mount(value: string[], { around = '$' } = {}) {
  const template = document.createElement('template')
  template.innerHTML = `<form>${around.replace(
    '$',
    `<hamur-transfer-list name="chosen">${side('source', 'Available')}<hamur-transfer-list-action action="moveAllToTarget"><button>Move all</button></hamur-transfer-list-action><hamur-transfer-list-action action="moveToTarget"><button>Add</button></hamur-transfer-list-action><hamur-transfer-list-action action="moveToSource"><button>Remove</button></hamur-transfer-list-action>${side('target', 'Chosen')}</hamur-transfer-list>`,
  )}</form>`
  const root = template.content.querySelector('hamur-transfer-list') as HTMLElement & {
    items: unknown
    value: unknown
  }
  root.items = ITEMS
  root.value = value
  const container = document.createElement('div')
  container.append(template.content)
  document.body.append(container)
  return container
}

const shown = (container: ParentNode, name: 'source' | 'target') =>
  [...container.querySelectorAll(`hamur-transfer-list-${name} hamur-transfer-list-item`)].map(
    (item) => item.textContent,
  )
const action = (container: ParentNode, name: string) =>
  container.querySelector<HTMLButtonElement>(`hamur-transfer-list-action[action="${name}"] button`)!
const moveAll = (container: ParentNode) => action(container, 'moveAllToTarget')
const option = (container: ParentNode, name: 'source' | 'target', text: string) =>
  [
    ...container.querySelectorAll<HTMLElement>(
      `hamur-transfer-list-${name} hamur-transfer-list-item`,
    ),
  ].find((item) => item.textContent === text)!
const submitted = (form: HTMLFormElement) => [...new FormData(form).entries()]

describe('TransferList form association', () => {
  it('has no hidden input and submits one entry per chosen item', async () => {
    const container = mount(['beta'])
    await tick()
    const form = container.querySelector('form')!
    expect(container.querySelector('input:not([aria-label^="Filter"])')).toBe(null)
    expect(shown(container, 'source')).toEqual(['alpha', 'gamma'])
    expect(shown(container, 'target')).toEqual(['beta'])
    expect(submitted(form)).toEqual([['chosen', 'beta']])
  })

  it('submits every item after Move all', async () => {
    const container = mount(['beta'])
    await tick()
    const form = container.querySelector('form')!
    moveAll(container).click()
    await tick()
    expect(shown(container, 'source')).toEqual([])
    expect(submitted(form).map(([name]) => name)).toEqual(['chosen', 'chosen', 'chosen'])
    expect(
      submitted(form)
        .map(([, value]) => value)
        .sort(),
    ).toEqual(ITEMS)
  })

  it('goes back to its first value on reset', async () => {
    const container = mount(['beta'])
    await tick()
    const form = container.querySelector('form')!
    moveAll(container).click()
    await tick()
    expect(shown(container, 'source')).toEqual([])
    form.reset()
    await tick()
    expect(shown(container, 'source')).toEqual(['alpha', 'gamma'])
    expect(submitted(form)).toEqual([['chosen', 'beta']])
  })

  it('is not submitted inside a disabled fieldset, and is again once enabled', async () => {
    const container = mount(['beta'], { around: '<fieldset disabled>$</fieldset>' })
    await tick()
    const form = container.querySelector('form')!
    const fieldset = container.querySelector('fieldset')!
    expect(submitted(form)).toEqual([])
    expect(container.querySelector('hamur-transfer-list')).toHaveAttribute('data-disabled')
    fieldset.disabled = false
    await tick()
    expect(submitted(form)).toEqual([['chosen', 'beta']])
  })
})

describe('TransferList selection and moves', () => {
  it('selects the options a click and a Ctrl+click press, and moves them with Add', async () => {
    const container = mount([])
    await tick()
    const form = container.querySelector('form')!
    expect(
      container.querySelector('hamur-transfer-list-source hamur-transfer-list-list'),
    ).toHaveAttribute('aria-multiselectable', 'true')
    await userEvent.click(option(container, 'source', 'alpha'))
    await userEvent.keyboard('{Control>}')
    await userEvent.click(option(container, 'source', 'gamma'))
    await userEvent.keyboard('{/Control}')
    expect(option(container, 'source', 'alpha')).toHaveAttribute('aria-selected', 'true')
    expect(option(container, 'source', 'beta')).toHaveAttribute('aria-selected', 'false')
    expect(option(container, 'source', 'gamma')).toHaveAttribute('aria-selected', 'true')
    action(container, 'moveToTarget').click()
    await tick()
    expect(shown(container, 'source')).toEqual(['beta'])
    expect(shown(container, 'target')).toEqual(['alpha', 'gamma'])
    expect(submitted(form)).toEqual([
      ['chosen', 'alpha'],
      ['chosen', 'gamma'],
    ])
  })

  it('moves the focused option to the other list with Enter, and back with Delete', async () => {
    const container = mount(['gamma'])
    await tick()
    const changes: unknown[] = []
    container
      .querySelector('hamur-transfer-list')!
      .addEventListener('valuechange', (event) => changes.push((event as CustomEvent).detail.value))
    option(container, 'source', 'beta').focus()
    await userEvent.keyboard('{Enter}')
    await tick()
    expect(shown(container, 'target')).toEqual(['gamma', 'beta'])
    option(container, 'target', 'gamma').focus()
    await userEvent.keyboard('{Delete}')
    await tick()
    expect(shown(container, 'source')).toEqual(['alpha', 'gamma'])
    expect(shown(container, 'target')).toEqual(['beta'])
    expect(changes).toEqual([['gamma', 'beta'], ['beta']])
  })

  it('clears its Filter with Escape and shows every option again', async () => {
    const container = mount([])
    await tick()
    const filter = container.querySelector<HTMLInputElement>(
      'input[aria-label="Filter Available"]',
    )!
    await userEvent.type(filter, 'ta')
    await tick()
    expect(shown(container, 'source')).toEqual(['beta'])
    await userEvent.keyboard('{Escape}')
    await tick()
    expect(filter.value).toBe('')
    expect(shown(container, 'source')).toEqual(ITEMS)
  })

  it("shows only the options that match its side's Filter", async () => {
    const container = mount([])
    await tick()
    await userEvent.type(
      container.querySelector<HTMLInputElement>('input[aria-label="Filter Available"]')!,
      'ta',
    )
    await tick()
    expect(shown(container, 'source')).toEqual(['beta'])
    moveAll(container).click()
    await tick()
    expect(shown(container, 'target')).toEqual(['beta'])
  })
})
