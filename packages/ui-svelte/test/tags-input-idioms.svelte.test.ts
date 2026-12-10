import { flushSync, mount, tick, unmount } from 'svelte'
import { afterEach, describe, expect, it, vi } from 'vitest'
import TagsInputAuditFixture from './fixtures/TagsInputAuditFixture.svelte'
import TagsInputEditOutsideFixture from './fixtures/TagsInputEditOutsideFixture.svelte'
import TagsInputOutsideFixture from './fixtures/TagsInputOutsideFixture.svelte'

const errors: unknown[][] = []
vi.spyOn(console, 'error').mockImplementation((...args) => void errors.push(args))
vi.spyOn(console, 'warn').mockImplementation((...args) => {
  if (!String(args[0]).includes('now-destroyed effect')) errors.push(args)
})
const apps: Record<string, any>[] = []
afterEach(() => {
  for (const app of apps.splice(0)) unmount(app)
  document.body.innerHTML = ''
  expect(errors.splice(0)).toEqual([])
})

class ActionsRef {
  current: { add(text: string): boolean } | null = null
}

async function settle() {
  await tick()
  await tick()
  await new Promise((resolve) => setTimeout(resolve, 20))
  await tick()
}

async function render(props: Record<string, any> = {}, fixture: any = TagsInputAuditFixture) {
  const container = document.createElement('div')
  document.body.append(container)
  const current = $state({ ...props })
  apps.push(mount(fixture, { target: container, props: current }))
  flushSync()
  await settle()
  const get = (id: string) => container.querySelector<HTMLElement>(`[data-testid="${id}"]`)
  return {
    container,
    get,
    root: () => get('root')!,
    list: () => get('list')!,
    input: () => get('input') as HTMLInputElement,
    clear: () => get('clear'),
    tag: (value: string) => get(`tag-${value}`),
    text: (value: string) => get(`text-${value}`),
    edit: (value: string) => get(`edit-${value}`) as HTMLInputElement | null,
    remove: (value: string) => get(`remove-${value}`)!,
    tags: () =>
      [...view_rows(container)].map((row) => row.getAttribute('data-testid')!.replace('tag-', '')),
    async update(next: Record<string, any>) {
      Object.assign(current, next)
      await settle()
    },
    async click(element: HTMLElement) {
      element.click()
      await settle()
    },
    async type(text: string) {
      const input = get('input') as HTMLInputElement
      input.focus()
      input.value = text
      input.dispatchEvent(new Event('input', { bubbles: true }))
      await settle()
    },
    async key(element: HTMLElement, key: string, init: KeyboardEventInit = {}) {
      element.focus()
      element.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, ...init }))
      await settle()
    },
  }
}

const view_rows = (container: HTMLElement) => container.querySelectorAll('[role="row"]')

describe('TagsInput: structure', () => {
  it('renders the Root and the List as divs, the Input as a text input and a status region', async () => {
    const view = await render()
    expect(view.root().tagName).toBe('DIV')
    expect(view.root().hasAttribute('role')).toBe(false)
    expect(view.list().tagName).toBe('DIV')
    expect(view.list().getAttribute('role')).toBe('grid')
    expect(view.list().getAttribute('aria-label')).toBe('Topics')
    expect(view.input().tagName).toBe('INPUT')
    expect(view.input().type).toBe('text')
    expect(view.input().autocomplete).toBe('off')
    expect(view.root().nextElementSibling!.getAttribute('aria-live')).toBe('polite')
  })

  it('renders each tag as a row with a cell, a text and a Remove named by the text', async () => {
    const view = await render()
    expect(view.tag('react')!.getAttribute('role')).toBe('row')
    expect(view.get('content-react')!.getAttribute('role')).toBe('gridcell')
    expect(view.text('react')!.tagName).toBe('SPAN')
    expect(view.text('react')!.textContent).toBe('react')
    expect(view.tag('react')!.getAttribute('aria-labelledby')).toBe(view.text('react')!.id)
    expect(view.remove('react').tagName).toBe('BUTTON')
    expect(view.remove('react').getAttribute('aria-labelledby')).toBe(
      `${view.remove('react').id} ${view.text('react')!.id}`,
    )
    expect(view.tag('react')!.getAttribute('tabindex')).toBe('0')
    expect(view.tag('vue')!.getAttribute('tabindex')).toBe('-1')
  })

  it('describes the Input by a count that follows it', async () => {
    const view = await render()
    const count = view.input().nextElementSibling as HTMLElement
    expect(count.tagName).toBe('SPAN')
    expect(count.textContent).toBe('2 tags')
    expect(view.input().getAttribute('aria-describedby')).toBe(count.id)
  })

  it('names the count by the labels', async () => {
    const view = await render({ initial: ['a'], root: { labels: { countOne: 'Just one' } } })
    expect((view.input().nextElementSibling as HTMLElement).textContent).toBe('Just one')
  })

  it('renders the List as a group while there are no tags', async () => {
    const view = await render({ initial: [] })
    expect(view.list().getAttribute('role')).toBe('group')
    expect(view.root().hasAttribute('data-empty')).toBe(true)
    expect((view.input().nextElementSibling as HTMLElement).textContent).toBe('No tags')
  })

  it('writes the state attributes of the Root', async () => {
    const view = await render({ root: { disabled: true, readOnly: true, required: true } })
    expect(view.root().hasAttribute('data-disabled')).toBe(true)
    expect(view.root().hasAttribute('data-readonly')).toBe(true)
    expect(view.root().hasAttribute('data-required')).toBe(true)
    expect(view.input().disabled).toBe(true)
    expect(view.input().readOnly).toBe(true)
    expect(view.input().getAttribute('aria-required')).toBe('true')
    expect(view.tag('react')!.hasAttribute('tabindex')).toBe(false)
  })

  it('marks the Root full at max', async () => {
    const view = await render({ root: { max: 2 } })
    expect(view.root().hasAttribute('data-full')).toBe(true)
  })

  it('renders the hidden inputs under the name, one per tag, and the validation input', async () => {
    const view = await render({ root: { name: 'topics' } })
    const named = [...view.root().querySelectorAll<HTMLInputElement>('input[type="hidden"]')]
    expect(named.map((node) => [node.name, node.value])).toEqual([
      ['topics', 'react'],
      ['topics', 'vue'],
    ])
    const validation = view.root().querySelector<HTMLInputElement>('input[aria-hidden="true"]')!
    expect(validation.tabIndex).toBe(-1)
    expect(validation.required).toBe(false)
  })

  it('requires the validation input only while the value is empty', async () => {
    const view = await render({ initial: [], root: { required: true } })
    expect(view.root().querySelector<HTMLInputElement>('input[aria-hidden="true"]')!.required).toBe(
      true,
    )
    await view.type('a,')
    expect(view.root().querySelector<HTMLInputElement>('input[aria-hidden="true"]')!.required).toBe(
      false,
    )
  })

  it('points the Field label at the Input and names the List by it', async () => {
    const view = await render({ withField: true })
    const label = view.get('label')!
    expect(view.input().id).not.toBe('')
    expect(label.getAttribute('for')).toBe(view.input().id)
    expect(view.input().getAttribute('aria-labelledby')).toBe(label.id)
    expect(view.list().getAttribute('aria-labelledby')).toBe(label.id)
    expect(view.input().getAttribute('aria-describedby')).toContain(view.get('description')!.id)
  })
})

describe('TagsInput: adding and removing', () => {
  it('adds a tag when a delimiter ends the text, with the added tags in the details', async () => {
    const onValueChange = vi.fn()
    const view = await render({ root: { onValueChange } })
    await view.type('svelte,')
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(onValueChange.mock.calls[0][0]).toEqual(['react', 'vue', 'svelte'])
    expect(onValueChange.mock.calls[0][1].reason).toBe('input-change')
    expect(onValueChange.mock.calls[0][1].added).toEqual(['svelte'])
    expect(view.tags()).toEqual(['react', 'vue', 'svelte'])
    expect(view.input().value).toBe('')
  })

  it('adds the text on Enter and clears the Input', async () => {
    const onValueChange = vi.fn()
    const view = await render({ root: { onValueChange } })
    await view.type('solid')
    expect(view.input().value).toBe('solid')
    await view.key(view.input(), 'Enter')
    expect(onValueChange.mock.calls[0][0]).toEqual(['react', 'vue', 'solid'])
    expect(onValueChange.mock.calls[0][1].reason).toBe('keyboard')
    expect(view.input().value).toBe('')
  })

  it('adds the text left in the Input on blur by default', async () => {
    const onValueChange = vi.fn()
    const view = await render({ root: { onValueChange } })
    await view.type('angular')
    view.input().dispatchEvent(new FocusEvent('focusout', { bubbles: true }))
    view.input().blur()
    await settle()
    expect(onValueChange.mock.calls[0][1].reason).toBe('input-blur')
    expect(view.tags()).toEqual(['react', 'vue', 'angular'])
  })

  it('refuses a duplicate, reports it and marks the Input until the text changes', async () => {
    const onTagReject = vi.fn()
    const view = await render({ root: { onTagReject } })
    await view.type('vue')
    await view.key(view.input(), 'Enter')
    expect(view.tags()).toEqual(['react', 'vue'])
    expect(onTagReject).toHaveBeenCalledTimes(1)
    expect(onTagReject.mock.calls[0][0][0].text).toBe('vue')
    expect(onTagReject.mock.calls[0][0][0].errors).toEqual(['duplicate'])
    expect(view.input().hasAttribute('data-rejected')).toBe(true)
    expect(view.input().getAttribute('aria-invalid')).toBe('true')
    await view.type('vu')
    expect(view.input().hasAttribute('data-rejected')).toBe(false)
  })

  it('accepts a duplicate with allowDuplicates', async () => {
    const view = await render({ root: { allowDuplicates: true }, initial: ['a'] })
    await view.type('a,')
    expect(view.get('input')!.getAttribute('aria-invalid')).toBeNull()
  })

  it('refuses what validateTag refuses and entries past max', async () => {
    const onTagReject = vi.fn()
    const view = await render({
      root: { validateTag: (text: string) => text.length > 1, max: 3, onTagReject },
    })
    await view.type('x')
    await view.key(view.input(), 'Enter')
    expect(view.tags()).toEqual(['react', 'vue'])
    expect(onTagReject).toHaveBeenCalledTimes(1)
    await view.type('ok')
    await view.key(view.input(), 'Enter')
    await view.type('more')
    await view.key(view.input(), 'Enter')
    expect(view.tags()).toEqual(['react', 'vue', 'ok'])
    expect(onTagReject).toHaveBeenCalledTimes(2)
  })

  it('removes a tag with its Remove and reports the removed tag', async () => {
    const onValueChange = vi.fn()
    const view = await render({ root: { onValueChange } })
    await view.click(view.remove('react'))
    expect(onValueChange.mock.calls[0][0]).toEqual(['vue'])
    expect(onValueChange.mock.calls[0][1].reason).toBe('chip-remove-press')
    expect(onValueChange.mock.calls[0][1].removed).toEqual(['react'])
    expect(view.tags()).toEqual(['vue'])
  })

  it('removes a tag with Delete and Backspace on the tag', async () => {
    const onValueChange = vi.fn()
    const view = await render({ root: { onValueChange } })
    await view.key(view.tag('vue')!, 'Backspace')
    expect(onValueChange.mock.calls[0][1].reason).toBe('keyboard')
    expect(view.tags()).toEqual(['react'])
  })

  it('removes nothing for a disabled tag', async () => {
    const onValueChange = vi.fn()
    const view = await render({ root: { onValueChange }, tag: { disabled: true } })
    await view.click(view.remove('react'))
    await view.key(view.tag('react')!, 'Delete')
    expect(onValueChange).not.toHaveBeenCalled()
    expect(view.tag('react')!.getAttribute('aria-disabled')).toBe('true')
  })

  it('clears every tag and the text with Clear, and renders it only then', async () => {
    const onValueChange = vi.fn()
    const view = await render({ root: { onValueChange } })
    expect(view.clear()!.tagName).toBe('BUTTON')
    expect(view.clear()!.hasAttribute('data-visible')).toBe(true)
    await view.click(view.clear()!)
    expect(onValueChange.mock.calls[0][0]).toEqual([])
    expect(onValueChange.mock.calls[0][1].reason).toBe('clear-press')
    expect(view.tags()).toEqual([])
    expect(view.clear()).toBeNull()
  })

  it('keeps Clear mounted with keepMounted', async () => {
    const view = await render({ initial: [], clear: { keepMounted: true } })
    expect(view.clear()).not.toBeNull()
    expect(view.clear()!.hasAttribute('data-visible')).toBe(false)
  })

  it('keeps the tags a canceled change would add out of the value', async () => {
    const view = await render({
      root: { onValueChange: (_: string[], details: { cancel(): void }) => details.cancel() },
    })
    await view.type('nope,')
    expect(view.tags()).toEqual(['react', 'vue'])
  })

  it('follows a controlled inputValue and reports its changes', async () => {
    const onInputValueChange = vi.fn()
    const view = await render({ root: { inputValue: 'fixed', onInputValueChange } })
    expect(view.input().value).toBe('fixed')
    await view.type('fixed2')
    expect(onInputValueChange).toHaveBeenCalledTimes(1)
    expect(onInputValueChange.mock.calls[0][0]).toBe('fixed2')
    expect(onInputValueChange.mock.calls[0][1].reason).toBe('input-change')
    expect(view.input().value).toBe('fixed')
    await view.update({ root: { inputValue: 'next', onInputValueChange } })
    expect(view.input().value).toBe('next')
  })

  it('starts with defaultInputValue', async () => {
    const view = await render({ root: { defaultInputValue: 'seed' } })
    expect(view.input().value).toBe('seed')
  })

  it('works uncontrolled with defaultValue', async () => {
    const view = await render({ controlled: false })
    await view.type('a,')
    expect(view.tags()).toEqual(['react', 'vue', 'a'])
  })

  it('sets actionsRef.current with add, and resets it when the Root unmounts', async () => {
    const actionsRef = new ActionsRef()
    const view = await render({ root: { actionsRef } })
    expect(actionsRef.current!.add('picked')).toBe(true)
    await settle()
    expect(view.tags()).toEqual(['react', 'vue', 'picked'])
    unmount(apps.pop()!)
    expect(actionsRef.current).toBeNull()
  })
})

describe('TagsInput: editing', () => {
  it('edits a tag in place on a double click and saves it with Enter', async () => {
    const onValueChange = vi.fn()
    const view = await render({ editable: true, root: { onValueChange } })
    expect(view.edit('react')).toBeNull()
    view.tag('react')!.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }))
    await settle()
    const edit = view.edit('react')!
    expect(edit.tagName).toBe('INPUT')
    expect(edit.value).toBe('react')
    expect(edit.getAttribute('aria-label')).toBe('Edit react')
    expect(view.text('react')).toBeNull()
    expect(view.tag('react')!.hasAttribute('data-editing')).toBe(true)
    edit.value = 'preact'
    await view.key(edit, 'Enter')
    expect(onValueChange.mock.calls[0][0]).toEqual(['preact', 'vue'])
    expect(view.tags()).toEqual(['preact', 'vue'])
    expect(view.text('preact')!.textContent).toBe('preact')
  })

  it('cancels an edit with Escape', async () => {
    const onValueChange = vi.fn()
    const view = await render({ editable: true, root: { onValueChange } })
    view.tag('react')!.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }))
    await settle()
    const edit = view.edit('react')!
    edit.value = 'changed'
    await view.key(edit, 'Escape')
    expect(onValueChange).not.toHaveBeenCalled()
    expect(view.edit('react')).toBeNull()
    expect(view.text('react')!.textContent).toBe('react')
  })

  it('does not edit a tag of a Root that is not editable', async () => {
    const view = await render()
    view.tag('react')!.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }))
    await settle()
    expect(view.edit('react')).toBeNull()
  })
})

describe('TagsInput: Svelte idioms', () => {
  it('binds ref on the parts that take it', async () => {
    const refs: Record<string, any> = {}
    const view = await render({
      initial: ['a'],
      record: (name: string, value: unknown) => (refs[name] = value),
    })
    expect(refs.refs.root).toBe(view.root())
    expect(refs.refs.list).toBe(view.list())
    expect(refs.refs.tag).toBe(view.tag('a'))
    expect(refs.refs.content).toBe(view.get('content-a'))
    expect(refs.refs.text).toBe(view.text('a'))
    expect(refs.refs.remove).toBe(view.remove('a'))
    expect(refs.refs.input).toBe(view.input())
    expect(refs.refs.clear).toBe(view.clear())
  })

  it('passes class and style as values and as functions of the state', async () => {
    const view = await render({
      root: {
        class: (state: { empty: boolean }) => (state.empty ? 'none' : 'some'),
        style: (state: { full: boolean }) => `--full: ${state.full}`,
      },
      input: { class: 'field', style: { color: 'red' } },
    })
    expect(view.root().className).toBe('some')
    expect(view.root().style.getPropertyValue('--full')).toBe('false')
    expect(view.input().className).toBe('field')
    expect(view.input().style.color).toBe('red')
    await view.click(view.clear()!)
    expect(view.root().className).toBe('none')
  })

  it('renders the Root and a Tag through render snippets with props and state', async () => {
    const view = await render({ renderRoot: true, renderTag: true })
    expect(view.root().tagName).toBe('SECTION')
    expect(view.root().getAttribute('data-rendered-empty')).toBe('false')
    expect(view.tag('react')!.tagName).toBe('ARTICLE')
    expect(view.tag('react')!.getAttribute('data-rendered-editing')).toBe('false')
    expect(view.tag('react')!.getAttribute('role')).toBe('row')
    expect(view.text('react')!.textContent).toBe('react')
  })

  it('passes attributes and handlers through to the elements', async () => {
    const oninput = vi.fn()
    const onclick = vi.fn()
    const view = await render({
      root: { id: 'topics', 'data-x': '1' },
      input: { placeholder: 'Add', oninput },
      tag: { title: 't', onclick },
    })
    expect(view.root().id).toBe('topics')
    expect(view.root().getAttribute('data-x')).toBe('1')
    expect(view.input().placeholder).toBe('Add')
    expect(view.tag('react')!.title).toBe('t')
    await view.type('x')
    expect(oninput).toHaveBeenCalledTimes(1)
    await view.click(view.tag('react')!)
    expect(onclick).toHaveBeenCalledTimes(1)
  })

  it('uses the id the author gives the Input and the aria-describedby it sets', async () => {
    const view = await render({ input: { id: 'mine', 'aria-describedby': 'other' } })
    expect(view.input().id).toBe('mine')
    expect(view.input().getAttribute('aria-describedby')).toBe('other')
  })

  it('runs an attachment on a Tag', async () => {
    const attached: HTMLElement[] = []
    const view = await render({
      initial: ['a'],
      attachTag: (node: HTMLElement) => void attached.push(node),
    })
    expect(attached).toEqual([view.tag('a')])
  })

  it('throws for a part rendered outside a Root', async () => {
    expect(() => {
      const container = document.createElement('div')
      document.body.append(container)
      apps.push(mount(TagsInputOutsideFixture, { target: container }))
    }).toThrow('Base UI: TagsInputRootContext is missing')
  })

  it('warns for a TagEditInput and a TagText outside a Tag', async () => {
    const view = await render({}, TagsInputEditOutsideFixture)
    expect(view.get('edit')).toBeNull()
    expect(view.get('text')!.textContent).toBe('loose')
    const messages = errors.splice(0).map((entry) => String(entry[0]))
    expect(messages.some((message) => message.includes('TagEditInput'))).toBe(true)
    expect(messages.some((message) => message.includes('TagText'))).toBe(true)
  })
})
