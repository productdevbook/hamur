import { afterEach, describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'
import '../src/tree-select/index'

const tick = () => new Promise((resolve) => setTimeout(resolve, 20))

afterEach(() => {
  document.body.innerHTML = ''
})

const item = (value: string, children = '') =>
  `<hamur-tree-select-item value="${value}"><hamur-tree-select-item-content><hamur-tree-select-item-text>${value}</hamur-tree-select-item-text></hamur-tree-select-item-content>${children}</hamur-tree-select-item>`

/** A TreeSelect named `file` in a form, its value set before it upgrades. */
function mount(value: unknown, { around = '$', required = false } = {}) {
  const template = document.createElement('template')
  template.innerHTML = `<form>${around.replace(
    '$',
    `<hamur-tree-select name="file"${required ? ' required' : ''}>
      <hamur-tree-select-trigger><button type="button"><hamur-tree-select-value placeholder="Pick a file"></hamur-tree-select-value></button></hamur-tree-select-trigger>
      <hamur-tree-select-portal><hamur-tree-select-positioner><hamur-tree-select-popup>
        <hamur-tree-select-tree aria-label="Files">${item(
          'docs',
          `<hamur-tree-select-group>${item('intro')}</hamur-tree-select-group>`,
        )}${item('readme')}</hamur-tree-select-tree>
      </hamur-tree-select-popup></hamur-tree-select-positioner></hamur-tree-select-portal>
    </hamur-tree-select>`,
  )}</form>`
  const root = template.content.querySelector('hamur-tree-select') as unknown as HTMLElement & {
    value: unknown
    readonly validity: ValidityState
  }
  if (value !== undefined) root.value = value
  const container = document.createElement('div')
  container.append(template.content)
  document.body.append(container)
  return {
    form: container.querySelector('form')!,
    root,
    button: container.querySelector('button')!,
    valueText: () => container.querySelector('hamur-tree-select-value')!.textContent,
  }
}

const submitted = (form: HTMLFormElement) => [...new FormData(form).entries()]
const content = (value: string) =>
  document.querySelector<HTMLElement>(
    `hamur-tree-select-item[value="${value}"] > hamur-tree-select-item-content`,
  )!

describe('TreeSelect form association', () => {
  it('has no hidden input and submits the chosen item under the name', async () => {
    const { form, button, valueText } = mount('readme')
    await tick()
    expect(form.querySelector('input')).toBe(null)
    expect(submitted(form)).toEqual([['file', 'readme']])
    expect(valueText()).toBe('readme')
    await userEvent.click(button)
    await tick()
    await userEvent.click(content('docs'))
    await tick()
    expect(submitted(form)).toEqual([['file', 'docs']])
    expect(valueText()).toBe('docs')
  })

  it('puts the value back on reset', async () => {
    const { form, button, valueText } = mount('readme')
    await tick()
    await userEvent.click(button)
    await tick()
    await userEvent.click(content('docs'))
    await tick()
    expect(submitted(form)).toEqual([['file', 'docs']])
    form.reset()
    await tick()
    expect(submitted(form)).toEqual([['file', 'readme']])
    expect(valueText()).toBe('readme')
  })

  it('is invalid while required and empty', async () => {
    const { root, valueText } = mount(undefined, { required: true })
    await tick()
    expect(valueText()).toBe('Pick a file')
    expect(root.validity.valueMissing).toBe(true)
    root.value = 'readme'
    await tick()
    expect(root.validity.valid).toBe(true)
  })

  it('is not submitted inside a disabled fieldset, and submitted again once enabled', async () => {
    const { form } = mount('readme', { around: '<fieldset disabled>$</fieldset>' })
    await tick()
    expect(submitted(form)).toEqual([])
    form.querySelector('fieldset')!.disabled = false
    await tick()
    expect(submitted(form)).toEqual([['file', 'readme']])
  })
})
