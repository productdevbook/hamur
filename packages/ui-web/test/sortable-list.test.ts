import { afterEach, describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'
import '../src/sortable-list/index'

const tick = () => new Promise((resolve) => setTimeout(resolve))

afterEach(() => {
  document.body.innerHTML = ''
})

const VALUES = ['alpha', 'beta', 'gamma']

/** A SortableList named `order` in a form, its value set before it upgrades. */
function mount(value: string[], { around = '$' } = {}) {
  const template = document.createElement('template')
  template.innerHTML = `<form>${around.replace(
    '$',
    `<hamur-sortable-list name="order" aria-label="Order"><hamur-sortable-list-list>${VALUES.map(
      (item) =>
        `<hamur-sortable-list-item value="${item}"><hamur-sortable-list-handle><button>Grab</button></hamur-sortable-list-handle>${item}<hamur-sortable-list-move-button to="next"><button>Down</button></hamur-sortable-list-move-button></hamur-sortable-list-item>`,
    ).join('')}</hamur-sortable-list-list></hamur-sortable-list>`,
  )}</form>`
  const root = template.content.querySelector('hamur-sortable-list') as HTMLElement & {
    value: unknown
  }
  root.value = value
  const container = document.createElement('div')
  container.append(template.content)
  document.body.append(container)
  return container
}

const order = (container: ParentNode) =>
  [...container.querySelectorAll('hamur-sortable-list-item')].map((item) =>
    item.getAttribute('value'),
  )
const down = (container: ParentNode, value: string) =>
  container.querySelector<HTMLButtonElement>(
    `hamur-sortable-list-item[value="${value}"] hamur-sortable-list-move-button button`,
  )!
const handle = (container: ParentNode, value: string) =>
  container.querySelector<HTMLButtonElement>(
    `hamur-sortable-list-item[value="${value}"] hamur-sortable-list-handle button`,
  )!
const submitted = (form: HTMLFormElement) => [...new FormData(form).entries()]

describe('SortableList form association', () => {
  it('has no hidden input and submits one entry per item in the order of its value', async () => {
    const container = mount(['gamma', 'alpha', 'beta'])
    await tick()
    const form = container.querySelector('form')!
    expect(container.querySelector('input')).toBe(null)
    expect(order(container)).toEqual(['gamma', 'alpha', 'beta'])
    expect(submitted(form)).toEqual([
      ['order', 'gamma'],
      ['order', 'alpha'],
      ['order', 'beta'],
    ])
  })

  it('submits and shows the new order after a move', async () => {
    const container = mount(VALUES)
    await tick()
    const form = container.querySelector('form')!
    down(container, 'alpha').click()
    await tick()
    expect(order(container)).toEqual(['beta', 'alpha', 'gamma'])
    expect(submitted(form)).toEqual([
      ['order', 'beta'],
      ['order', 'alpha'],
      ['order', 'gamma'],
    ])
  })

  it('goes back to its first order on reset', async () => {
    const container = mount(VALUES)
    await tick()
    const form = container.querySelector('form')!
    down(container, 'beta').click()
    await tick()
    expect(order(container)).toEqual(['alpha', 'gamma', 'beta'])
    form.reset()
    await tick()
    expect(order(container)).toEqual(VALUES)
    expect(submitted(form)).toEqual(VALUES.map((item) => ['order', item]))
  })

  it('is not submitted inside a disabled fieldset, and is again once enabled', async () => {
    const container = mount(VALUES, { around: '<fieldset disabled>$</fieldset>' })
    await tick()
    const form = container.querySelector('form')!
    const fieldset = container.querySelector('fieldset')!
    expect(submitted(form)).toEqual([])
    expect(container.querySelector('hamur-sortable-list')).toHaveAttribute('data-disabled')
    fieldset.disabled = false
    await tick()
    expect(submitted(form)).toEqual(VALUES.map((item) => ['order', item]))
  })
})

describe('SortableList keyboard', () => {
  it('grabs an item with Enter on its Handle, moves it with the arrows and drops it with Enter', async () => {
    const container = mount(VALUES)
    await tick()
    const changes: unknown[] = []
    container
      .querySelector('hamur-sortable-list')!
      .addEventListener('valuechange', (event) => changes.push((event as CustomEvent).detail.value))
    handle(container, 'alpha').focus()
    await userEvent.keyboard('{Enter}')
    expect(handle(container, 'alpha')).toHaveAttribute('aria-pressed', 'true')
    await userEvent.keyboard('{ArrowDown}{ArrowDown}')
    await userEvent.keyboard('{Enter}')
    await tick()
    expect(order(container)).toEqual(['beta', 'gamma', 'alpha'])
    expect(changes).toEqual([['beta', 'gamma', 'alpha']])
    expect(handle(container, 'alpha')).toHaveAttribute('aria-pressed', 'false')
    expect(document.activeElement).toBe(handle(container, 'alpha'))
  })

  it('puts the item back where it was on Escape', async () => {
    const container = mount(VALUES)
    await tick()
    handle(container, 'alpha').focus()
    await userEvent.keyboard('{Enter}{ArrowDown}{Escape}')
    await tick()
    expect(order(container)).toEqual(VALUES)
    expect(handle(container, 'alpha')).toHaveAttribute('aria-pressed', 'false')
  })

  it('moves the focused item one place with Alt+ArrowDown and Alt+ArrowUp', async () => {
    const container = mount(VALUES)
    await tick()
    handle(container, 'beta').focus()
    await userEvent.keyboard('{Alt>}{ArrowDown}{/Alt}')
    await tick()
    expect(order(container)).toEqual(['alpha', 'gamma', 'beta'])
    await userEvent.keyboard('{Alt>}{ArrowUp}{ArrowUp}{/Alt}')
    await tick()
    expect(order(container)).toEqual(['beta', 'alpha', 'gamma'])
  })

  it('disables the MoveButton that has no place to go', async () => {
    const container = mount(VALUES)
    await tick()
    expect(down(container, 'gamma')).toHaveAttribute('aria-disabled', 'true')
    expect(down(container, 'alpha')).not.toHaveAttribute('aria-disabled')
  })
})
