import { flushSync, mount, tick, unmount } from 'svelte'
import { afterEach, describe, expect, it, vi } from 'vitest'
import TagGroupAuditFixture from './fixtures/TagGroupAuditFixture.svelte'
import TagGroupOutsideFixture from './fixtures/TagGroupOutsideFixture.svelte'
import TagGroupTextOutsideFixture from './fixtures/TagGroupTextOutsideFixture.svelte'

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

async function settle() {
  await tick()
  await tick()
  await new Promise((resolve) => setTimeout(resolve, 20))
  await tick()
}

async function render(props: Record<string, any> = {}, fixture: any = TagGroupAuditFixture) {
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
    tag: (value: string) => get(`tag-${value}`)!,
    text: (value: string) => get(`text-${value}`)!,
    remove: (value: string) => get(`remove-${value}`)!,
    status: () => container.querySelector<HTMLElement>('[aria-live]'),
    async update(next: Record<string, any>) {
      Object.assign(current, next)
      await settle()
    },
    async click(element: HTMLElement) {
      element.click()
      await settle()
    },
    async key(element: HTMLElement, key: string, init: KeyboardEventInit = {}) {
      element.focus()
      element.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, ...init }))
      await settle()
    },
  }
}

describe('TagGroup: development warnings', () => {
  it('warns when a TagRemove is rendered and the Root has no onRemove', async () => {
    await render()
    const messages = errors.splice(0).map((entry) => String(entry[0]))
    expect(messages.some((message) => message.includes('has no `onRemove`'))).toBe(true)
  })
})

describe('TagGroup: structure', () => {
  it('renders a grid of rows with one cell each, named by their text', async () => {
    const view = await render()
    expect(view.root().tagName).toBe('DIV')
    expect(view.root().getAttribute('role')).toBe('grid')
    expect(view.root().getAttribute('aria-label')).toBe('Filters')
    expect(view.tag('open').tagName).toBe('DIV')
    expect(view.tag('open').getAttribute('role')).toBe('row')
    expect(view.get('content-open')!.getAttribute('role')).toBe('gridcell')
    expect(view.text('open').tagName).toBe('SPAN')
    expect(view.text('open').textContent).toBe('open')
    expect(view.text('open').id).not.toBe('')
    expect(view.tag('open').getAttribute('aria-labelledby')).toBe(view.text('open').id)
    expect(view.remove('open').tagName).toBe('BUTTON')
    expect(view.remove('open').getAttribute('aria-labelledby')).toBe(
      `${view.remove('open').id} ${view.text('open').id}`,
    )
  })

  it('renders the Empty part only while there are no tags, and the Root as a group', async () => {
    const view = await render()
    expect(view.get('empty')).toBeNull()
    expect(view.root().hasAttribute('data-empty')).toBe(false)
    await view.update({ items: [] })
    expect(view.get('empty')!.textContent).toBe('No tags')
    expect(view.root().hasAttribute('data-empty')).toBe(true)
    expect(view.root().getAttribute('role')).toBe('group')
  })

  it('renders a status region as the next sibling of the Root', async () => {
    const view = await render()
    const status = view.root().nextElementSibling as HTMLElement
    expect(status.tagName).toBe('DIV')
    expect(status.getAttribute('aria-live')).toBe('polite')
  })

  it('keeps one tab stop on the first tag and none while the group is disabled', async () => {
    const view = await render()
    expect(view.tag('open').getAttribute('tabindex')).toBe('0')
    expect(view.tag('bug').getAttribute('tabindex')).toBe('-1')
    await view.update({ root: { disabled: true } })
    expect(view.root().hasAttribute('data-disabled')).toBe(true)
    expect(view.root().getAttribute('aria-disabled')).toBe('true')
    expect(view.tag('open').hasAttribute('tabindex')).toBe(false)
  })

  it('writes the state attributes of the Root and the tags', async () => {
    const view = await render({
      root: { selectable: true, multiple: true, defaultValue: ['bug'] },
      tag: {},
    })
    expect(view.root().hasAttribute('data-selectable')).toBe(true)
    expect(view.root().hasAttribute('data-multiple')).toBe(true)
    expect(view.root().getAttribute('aria-multiselectable')).toBe('true')
    expect(view.tag('bug').getAttribute('aria-selected')).toBe('true')
    expect(view.tag('open').getAttribute('aria-selected')).toBe('false')
    expect(view.tag('bug').hasAttribute('data-removable')).toBe(true)
  })

  it('marks a disabled tag and a tag that cannot be removed', async () => {
    const view = await render({ tag: { disabled: true, removable: false } })
    expect(view.tag('open').getAttribute('aria-disabled')).toBe('true')
    expect(view.tag('open').hasAttribute('data-disabled')).toBe(true)
    expect(view.tag('open').hasAttribute('data-removable')).toBe(false)
  })

  it('renders the value as the text without children, and the label as the tag name', async () => {
    const view = await render({ tag: { label: 'Named' } })
    expect(view.text('open').textContent).toBe('open')
    expect(view.tag('open').getAttribute('aria-labelledby')).toBe(view.text('open').id)
  })
})

describe('TagGroup: selection and removal', () => {
  it('selects a tag on a press and reports the value with the pointer reason', async () => {
    const onValueChange = vi.fn()
    const view = await render({ root: { selectable: true, onValueChange } })
    await view.click(view.tag('bug'))
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(onValueChange.mock.calls[0][0]).toBe('bug')
    expect(onValueChange.mock.calls[0][1].reason).toBe('pointer')
    expect(view.tag('bug').getAttribute('aria-selected')).toBe('true')
  })

  it('selects several tags with multiple and reports the array', async () => {
    const onValueChange = vi.fn()
    const view = await render({ root: { selectable: true, multiple: true, onValueChange } })
    await view.click(view.tag('open'))
    await view.click(view.tag('docs'))
    expect(onValueChange.mock.calls.at(-1)![0]).toEqual(['open', 'docs'])
  })

  it('keeps a controlled value until the app changes it', async () => {
    const onValueChange = vi.fn()
    const view = await render({ root: { selectable: true, value: 'open', onValueChange } })
    await view.click(view.tag('bug'))
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(view.tag('open').getAttribute('aria-selected')).toBe('true')
    expect(view.tag('bug').getAttribute('aria-selected')).toBe('false')
    await view.update({ root: { selectable: true, value: 'bug', onValueChange } })
    expect(view.tag('bug').getAttribute('aria-selected')).toBe('true')
  })

  it('does not select a disabled tag', async () => {
    const onValueChange = vi.fn()
    const view = await render({
      root: { selectable: true, onValueChange },
      tag: { disabled: true },
    })
    await view.click(view.tag('bug'))
    expect(onValueChange).not.toHaveBeenCalled()
  })

  it('calls onRemove with the values and the press reason for a TagRemove', async () => {
    const onRemove = vi.fn()
    const view = await render({ root: { onRemove } })
    await view.click(view.remove('bug'))
    expect(onRemove).toHaveBeenCalledTimes(1)
    expect(onRemove.mock.calls[0][0]).toEqual(['bug'])
    expect(onRemove.mock.calls[0][1].reason).toBe('chip-remove-press')
  })

  it('calls onRemove with the keyboard reason for Delete on a tag', async () => {
    const onRemove = vi.fn()
    const view = await render({ root: { onRemove } })
    await view.key(view.tag('docs'), 'Delete')
    expect(onRemove).toHaveBeenCalledTimes(1)
    expect(onRemove.mock.calls[0][0]).toEqual(['docs'])
    expect(onRemove.mock.calls[0][1].reason).toBe('keyboard')
  })

  it('removes nothing for a tag that is not removable', async () => {
    const onRemove = vi.fn()
    const view = await render({ root: { onRemove }, tag: { removable: false } })
    await view.key(view.tag('docs'), 'Delete')
    await view.click(view.remove('docs'))
    expect(onRemove).not.toHaveBeenCalled()
    expect(view.remove('docs').getAttribute('aria-disabled')).toBe('true')
  })

  it('moves focus between the tags with the arrow keys and wraps with loopFocus', async () => {
    const view = await render({ root: { loopFocus: true } })
    await view.key(view.tag('open'), 'ArrowRight')
    expect(document.activeElement).toBe(view.tag('bug'))
    expect(view.tag('bug').getAttribute('tabindex')).toBe('0')
    await view.key(view.tag('docs'), 'ArrowRight')
    expect(document.activeElement).toBe(view.tag('open'))
  })
})

describe('TagGroup: Svelte idioms', () => {
  it('binds ref on every part', async () => {
    const refs: Record<string, any> = {}
    const view = await render({
      root: { onRemove: () => {} },
      showEmpty: true,
      items: ['open'],
      record: (name: string, value: unknown) => (refs[name] = value),
    })
    expect(refs.refs.root).toBe(view.root())
    expect(refs.refs.tag).toBe(view.tag('open'))
    expect(refs.refs.content).toBe(view.get('content-open'))
    expect(refs.refs.text).toBe(view.text('open'))
    expect(refs.refs.remove).toBe(view.remove('open'))
    expect(refs.refs.empty).toBeNull()
    await view.update({ items: [] })
    expect(refs.refs.empty).toBe(view.get('empty'))
  })

  it('passes class and style as values and as functions of the state', async () => {
    const view = await render({
      root: {
        onRemove: () => {},
        selectable: true,
        class: (state: { selectable: boolean }) => (state.selectable ? 'pick' : 'plain'),
        style: (state: { empty: boolean }) => `--empty: ${state.empty}`,
      },
      tag: {
        class: (state: { selected: boolean }) => (state.selected ? 'on' : 'off'),
        style: { color: 'red' },
      },
    })
    expect(view.root().className).toBe('pick')
    expect(view.root().style.getPropertyValue('--empty')).toBe('false')
    expect(view.tag('bug').className).toBe('off')
    expect(view.tag('bug').style.color).toBe('red')
    await view.click(view.tag('bug'))
    expect(view.tag('bug').className).toBe('on')
  })

  it('renders the Root and a Tag through render snippets with props and state', async () => {
    const view = await render({
      root: { onRemove: () => {}, selectable: true, defaultValue: 'open' },
      renderRoot: true,
      renderTag: true,
    })
    expect(view.root().tagName).toBe('SECTION')
    expect(view.root().getAttribute('data-rendered-empty')).toBe('false')
    expect(view.root().getAttribute('role')).toBe('grid')
    expect(view.tag('open').tagName).toBe('ARTICLE')
    expect(view.tag('open').getAttribute('data-rendered-selected')).toBe('true')
    expect(view.tag('open').getAttribute('role')).toBe('row')
    expect(view.text('open').textContent).toBe('open')
  })

  it('passes attributes and handlers through to the elements', async () => {
    const onclick = vi.fn()
    const view = await render({
      root: { id: 'group', 'data-x': '1', onRemove: () => {} },
      tag: { title: 't', onclick },
    })
    expect(view.root().id).toBe('group')
    expect(view.root().getAttribute('data-x')).toBe('1')
    expect(view.tag('open').title).toBe('t')
    await view.click(view.tag('open'))
    expect(onclick).toHaveBeenCalledTimes(1)
  })

  it('uses the id the author gives a Tag', async () => {
    const view = await render({ tag: { id: 'mine' }, items: ['open'] })
    expect(view.tag('open').id).toBe('mine')
  })

  it('runs an attachment on a Tag', async () => {
    const attached: HTMLElement[] = []
    const view = await render({
      items: ['open'],
      attachTag: (node: HTMLElement) => void attached.push(node),
    })
    expect(attached).toEqual([view.tag('open')])
  })

  it('keeps the tags mounted in a new order when the items move', async () => {
    const view = await render({ items: ['open', 'bug', 'docs'] })
    const before = view.tag('bug')
    await view.update({ items: ['docs', 'bug', 'open'] })
    expect(view.tag('bug')).toBe(before)
    const rows = [...view.root().querySelectorAll('[role="row"]')]
    expect(rows.map((row) => row.getAttribute('data-testid'))).toEqual([
      'tag-docs',
      'tag-bug',
      'tag-open',
    ])
  })

  it('throws for a part rendered outside a Root', async () => {
    expect(() => {
      const container = document.createElement('div')
      document.body.append(container)
      apps.push(mount(TagGroupOutsideFixture, { target: container }))
    }).toThrow('Base UI: TagGroupRootContext is missing')
  })

  it('warns for a TagText and a TagContent outside a Tag', async () => {
    const view = await render({}, TagGroupTextOutsideFixture)
    expect(view.get('text')!.textContent).toBe('loose')
    const messages = errors.splice(0).map((entry) => String(entry[0]))
    expect(messages.some((message) => message.includes('TagText'))).toBe(true)
    expect(messages.some((message) => message.includes('TagContent'))).toBe(true)
  })
})
