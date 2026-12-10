import { afterEach, describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'
import '../src/segment-group/index'

const tick = () => new Promise((resolve) => setTimeout(resolve))

afterEach(() => {
  document.body.innerHTML = ''
})

const VALUES = ['day', 'week', 'month']

/** A SegmentGroup named `view` in a form, its value and its Items' values set before they upgrade. */
function mount(value: string | undefined, { around = '$' } = {}) {
  const template = document.createElement('template')
  template.innerHTML = `<form>${around.replace(
    '$',
    `<hamur-segment-group name="view" aria-label="View">${VALUES.map(
      (item) => `<hamur-segment-group-item data-value="${item}">${item}</hamur-segment-group-item>`,
    ).join('')}</hamur-segment-group>`,
  )}</form>`
  const group = template.content.querySelector('hamur-segment-group') as HTMLElement & {
    value: unknown
  }
  if (value !== undefined) group.value = value
  for (const item of template.content.querySelectorAll<HTMLElement & { value: unknown }>(
    'hamur-segment-group-item',
  ))
    item.value = item.dataset.value
  const container = document.createElement('div')
  container.append(template.content)
  document.body.append(container)
  return container
}

const items = (container: ParentNode) => [
  ...container.querySelectorAll<HTMLElement>('hamur-segment-group-item'),
]
const submitted = (form: HTMLFormElement) => [...new FormData(form).entries()]

describe('SegmentGroup form association', () => {
  it('has no hidden input and submits the checked Item under the name', async () => {
    const container = mount('week')
    await tick()
    const form = container.querySelector('form')!
    expect(container.querySelector('input')).toBe(null)
    expect(items(container).map((item) => item.getAttribute('aria-checked'))).toEqual([
      'false',
      'true',
      'false',
    ])
    expect(submitted(form)).toEqual([['view', 'week']])
    items(container)[2].click()
    await tick()
    expect(submitted(form)).toEqual([['view', 'month']])
  })

  it('submits nothing while no Item is checked', async () => {
    const container = mount(undefined)
    await tick()
    expect(submitted(container.querySelector('form')!)).toEqual([])
  })

  it('goes back to its first value on reset', async () => {
    const container = mount('week')
    await tick()
    const form = container.querySelector('form')!
    items(container)[0].click()
    await tick()
    expect(submitted(form)).toEqual([['view', 'day']])
    form.reset()
    await tick()
    expect(submitted(form)).toEqual([['view', 'week']])
    expect(items(container)[1].getAttribute('aria-checked')).toBe('true')
  })

  it('is disabled and not submitted inside a disabled fieldset, and enabled again', async () => {
    const container = mount('week', { around: '<fieldset disabled>$</fieldset>' })
    await tick()
    const form = container.querySelector('form')!
    const fieldset = container.querySelector('fieldset')!
    expect(submitted(form)).toEqual([])
    expect(items(container)[1]).toHaveAttribute('data-disabled')
    items(container)[2].click()
    await tick()
    expect(items(container)[2].getAttribute('aria-checked')).toBe('false')
    fieldset.disabled = false
    await tick()
    expect(items(container)[1]).not.toHaveAttribute('data-disabled')
    expect(submitted(form)).toEqual([['view', 'week']])
  })

  it('moves and checks with the arrow keys, the checked Item the one tab stop', async () => {
    const container = mount('week')
    await tick()
    const form = container.querySelector('form')!
    expect(items(container).map((item) => item.tabIndex)).toEqual([-1, 0, -1])
    items(container)[1].focus()
    await userEvent.keyboard('{ArrowRight}')
    await tick()
    expect(document.activeElement).toBe(items(container)[2])
    expect(submitted(form)).toEqual([['view', 'month']])
    expect(items(container).map((item) => item.tabIndex)).toEqual([-1, -1, 0])
  })
})
