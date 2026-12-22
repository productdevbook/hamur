import { afterEach, describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'
import '../src/tree/index'

const tick = () => new Promise((resolve) => setTimeout(resolve))

afterEach(() => {
  document.body.innerHTML = ''
})

const item = (value: string, children = '') =>
  `<hamur-tree-item value="${value}"><hamur-tree-item-content><hamur-tree-item-text>${value}</hamur-tree-item-text></hamur-tree-item-content>${children}</hamur-tree-item>`

/** A Tree named `file` in a form: Docs holds Intro and Api, then Readme; its value set before it upgrades. */
function mount(
  value: unknown,
  { around = '$', multiple = false, required = false, expanded = ['docs'] } = {},
) {
  const template = document.createElement('template')
  template.innerHTML = `<form>${around.replace(
    '$',
    `<hamur-tree name="file" aria-label="Files"${multiple ? ' multiple' : ''}${required ? ' required' : ''}>${item(
      'docs',
      `<hamur-tree-group>${item('intro')}${item('api')}</hamur-tree-group>`,
    )}${item('readme')}</hamur-tree>`,
  )}</form>`
  const tree = template.content.querySelector('hamur-tree') as HTMLElement & {
    value: unknown
    expanded: string[]
    readonly validity: ValidityState
  }
  if (value !== undefined) tree.value = value
  tree.expanded = expanded
  const container = document.createElement('div')
  container.append(template.content)
  document.body.append(container)
  return { form: container.querySelector('form')!, tree, container }
}

const itemOf = (container: ParentNode, value: string) =>
  container.querySelector<HTMLElement>(`hamur-tree-item[value="${value}"]`)!
const contentOf = (container: ParentNode, value: string) =>
  itemOf(container, value).querySelector<HTMLElement>('hamur-tree-item-content')!
const submitted = (form: HTMLFormElement) => [...new FormData(form).entries()]

describe('Tree form association', () => {
  it('has no hidden input and submits the selected item under the name', async () => {
    const { form, container } = mount('readme')
    await tick()
    expect(container.querySelector('input')).toBe(null)
    expect(submitted(form)).toEqual([['file', 'readme']])
    await userEvent.click(contentOf(container, 'intro'))
    await tick()
    expect(itemOf(container, 'intro').getAttribute('aria-selected')).toBe('true')
    expect(submitted(form)).toEqual([['file', 'intro']])
  })

  it('submits one entry per selected item when multiple', async () => {
    const { form } = mount(['intro', 'readme'], { multiple: true })
    await tick()
    expect(submitted(form)).toEqual([
      ['file', 'intro'],
      ['file', 'readme'],
    ])
  })

  it('puts the value back on reset and keeps the expansion the user made', async () => {
    const { form, tree, container } = mount('readme', { expanded: [] })
    await tick()
    await userEvent.click(contentOf(container, 'docs'))
    await tick()
    expect(tree.expanded).toEqual(['docs'])
    await userEvent.click(contentOf(container, 'api'))
    await tick()
    expect(submitted(form)).toEqual([['file', 'api']])
    form.reset()
    await tick()
    expect(submitted(form)).toEqual([['file', 'readme']])
    expect(itemOf(container, 'readme').getAttribute('aria-selected')).toBe('true')
    expect(tree.expanded).toEqual(['docs'])
    expect(itemOf(container, 'docs').getAttribute('aria-expanded')).toBe('true')
  })

  it('is invalid while required and empty, and valid once an item is selected', async () => {
    const { tree, container } = mount(undefined, { required: true })
    await tick()
    expect(tree.validity.valueMissing).toBe(true)
    await userEvent.click(contentOf(container, 'readme'))
    await tick()
    expect(tree.validity.valid).toBe(true)
  })

  it('is disabled and not submitted inside a disabled fieldset, and enabled again', async () => {
    const { form, container } = mount('readme', { around: '<fieldset disabled>$</fieldset>' })
    await tick()
    const fieldset = container.querySelector('fieldset')!
    expect(submitted(form)).toEqual([])
    expect(itemOf(container, 'readme')).toHaveAttribute('aria-disabled', 'true')
    await userEvent.click(contentOf(container, 'intro'))
    await tick()
    expect(itemOf(container, 'intro').getAttribute('aria-selected')).toBe('false')
    fieldset.disabled = false
    await tick()
    expect(submitted(form)).toEqual([['file', 'readme']])
  })

  it('moves focus to the parent when a collapse takes the focused item out', async () => {
    const { tree, container } = mount('readme')
    await tick()
    itemOf(container, 'api').focus()
    expect(document.activeElement).toBe(itemOf(container, 'api'))
    tree.expanded = []
    await tick()
    expect(itemOf(container, 'docs').getAttribute('aria-expanded')).toBe('false')
    expect(document.activeElement).toBe(itemOf(container, 'docs'))
  })
})

/** A folder or file made in code, as a page that renders its tree from data makes it. */
function made(value: string, ...children: HTMLElement[]) {
  const item = document.createElement('hamur-tree-item')
  item.setAttribute('value', value)
  const content = document.createElement('hamur-tree-item-content')
  content.append(document.createElement('hamur-tree-item-toggle'), value)
  item.append(content)
  if (children.length) {
    const group = document.createElement('hamur-tree-group')
    group.append(...children)
    item.append(group)
  }
  return item
}

/** src holds pages, which holds index: inserted into a Tree that is already in the document. */
function nested(expanded: string[]) {
  const tree = document.createElement('hamur-tree') as HTMLElement & { expanded: string[] }
  tree.setAttribute('aria-label', 'Files')
  const changes: string[][] = []
  tree.addEventListener('expandedchange', (event) =>
    changes.push((event as CustomEvent<{ value: string[] }>).detail.value),
  )
  document.body.append(tree)
  tree.expanded = expanded
  tree.append(made('src', made('pages', made('index'))))
  return { tree, changes }
}

const toggleOf = (container: ParentNode, value: string) =>
  contentOf(container, value).querySelector('hamur-tree-item-toggle')!

describe('Tree folders inside folders', () => {
  it('shows a closed folder inside a folder as a branch and opens each', async () => {
    const { tree, changes } = nested([])
    await tick()
    expect(itemOf(tree, 'src').getAttribute('aria-expanded')).toBe('false')
    expect(toggleOf(tree, 'src').hasAttribute('hidden')).toBe(false)
    await userEvent.click(contentOf(tree, 'src'))
    await tick()
    expect(itemOf(tree, 'pages').getAttribute('aria-expanded')).toBe('false')
    expect(toggleOf(tree, 'pages').hasAttribute('hidden')).toBe(false)
    await userEvent.click(contentOf(tree, 'pages'))
    await tick()
    expect(itemOf(tree, 'pages').getAttribute('aria-expanded')).toBe('true')
    expect(itemOf(tree, 'index')).not.toBe(null)
    expect(changes).toEqual([['src'], ['src', 'pages']])
  })

  it('opens every level of folders that are already expanded when they are inserted', async () => {
    const { tree } = nested(['src', 'pages'])
    await tick()
    for (const folder of ['src', 'pages']) {
      expect(itemOf(tree, folder).getAttribute('aria-expanded')).toBe('true')
      expect(toggleOf(tree, folder).hasAttribute('hidden')).toBe(false)
    }
    expect(itemOf(tree, 'index')).not.toBe(null)
  })
})
