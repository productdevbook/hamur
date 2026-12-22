import { afterEach, describe, expect, it, vi } from 'vitest'
import * as kernel from '@hamur/ui-core/primitive/index'
import { defineConformancePrimitive } from '@hamur/ui-behavior-tests/primitive'
import { defineParts } from '../src/internals/primitive'
import { renderAttributes } from '../src/server'
import { TAGS } from './primitive/conformance'

const { defineOptions, definePrimitive, opt, watchInstances } = kernel
const tick = () => new Promise((resolve) => setTimeout(resolve))

let sequence = 0
/** A fresh prefix per test: a name is defined once per page. */
const prefix = () => `t${(sequence += 1)}`

type Any = HTMLElement & Record<string, any>

afterEach(() => {
  document.body.innerHTML = ''
  vi.restoreAllMocks()
})

/** The conformance primitive's elements, defined under a fresh prefix, and its kept instances. */
function conformance(tags: Record<string, string> = TAGS, log?: string[]) {
  const primitive = defineConformancePrimitive(kernel, new Map(), log)
  const p = prefix()
  defineParts(primitive, tags as typeof TAGS, { prefix: p })
  const kept: kernel.AnyInstance[] = []
  const destroyed: kernel.AnyInstance[] = []
  watchInstances({
    kept: (instance) => instance.primitive === primitive && kept.push(instance),
    destroyed: (instance) => instance.primitive === primitive && destroyed.push(instance),
  })
  const tag = (part?: string) => `${p}-conformance${part ? `-${part}` : ''}`
  return { primitive, tag, kept, destroyed }
}

function mount(html: string) {
  const container = document.createElement('div')
  container.innerHTML = html
  document.body.append(container)
  return container
}

describe('options', () => {
  it('reflects string, number, boolean and enum options as kebab-case attributes', async () => {
    const primitive = definePrimitive({
      name: 'options',
      options: defineOptions({
        loopFocus: opt.boolean({ default: true }),
        stepCount: opt.number({ default: 1 }),
        labelText: opt.string(),
        orientation: opt.enum(['horizontal', 'vertical'], { default: 'horizontal' }),
        items: opt.value<string[]>(),
        anchor: opt.element(),
      }),
      slots: (slot) => ({
        root: slot({
          attrs: {
            'data-loop': (_, o) => String(o.loopFocus),
            'data-step': (_, o) => String(o.stepCount),
            'data-label': (_, o) => o.labelText,
            'data-orientation': (_, o) => o.orientation,
            'data-items': (_, o) => o.items?.join(','),
            'data-anchor': (_, o) => o.anchor?.id,
          },
        }),
      }),
    })
    const p = prefix()
    const { Root } = defineParts(primitive, { root: 'div' }, { prefix: p })
    expect((Root as unknown as { observedAttributes: string[] }).observedAttributes).toEqual([
      'loop-focus',
      'step-count',
      'label-text',
      'orientation',
    ])
    const container = mount(`<${p}-options step-count="3" label-text="Hi"></${p}-options>`)
    const root = container.firstElementChild as Any
    expect(root.stepCount).toBe(3)
    expect(root.loopFocus).toBe(true)
    expect(root.getAttribute('data-step')).toBe('3')
    expect(root.getAttribute('data-label')).toBe('Hi')

    root.loopFocus = false
    root.orientation = 'vertical'
    root.items = ['a', 'b']
    root.anchor = container
    container.id = 'anchor'
    expect(root.getAttribute('loop-focus')).toBe('false')
    expect(root.getAttribute('orientation')).toBe('vertical')
    expect(root.hasAttribute('items')).toBe(false)
    expect(root.items).toEqual(['a', 'b'])
    await tick()
    expect(root.getAttribute('data-loop')).toBe('false')
    expect(root.getAttribute('data-orientation')).toBe('vertical')
    expect(root.getAttribute('data-items')).toBe('a,b')
    expect(root.getAttribute('data-anchor')).toBe('anchor')

    root.setAttribute('step-count', '5')
    root.removeAttribute('label-text')
    await tick()
    expect(root.getAttribute('data-step')).toBe('5')
    expect(root.hasAttribute('data-label')).toBe(false)
  })

  it("takes a controlled key's attribute as its default and its property as the current value", async () => {
    const { tag } = conformance()
    const container = mount(`<${tag()} checked></${tag()}>`)
    const root = container.firstElementChild as Any
    expect(root.getAttribute('aria-checked')).toBe('true')
    expect(root.checked).toBe(true)
    const onChange = vi.fn()
    root.addEventListener('checkedchange', onChange)
    root.checked = false
    expect(root.checked).toBe(false)
    await tick()
    expect(root.getAttribute('aria-checked')).toBe('false')
    expect(root.hasAttribute('checked')).toBe(true)
    expect(onChange).not.toHaveBeenCalled()
  })

  it('dispatches `<key>change` synchronously, not bubbling and composed, before the write', async () => {
    const { tag } = conformance()
    const container = mount(`<${tag()}></${tag()}>`)
    const root = container.firstElementChild as Any
    const seen: unknown[] = []
    const onBubble = vi.fn()
    container.addEventListener('checkedchange', onBubble)
    root.addEventListener('checkedchange', (event: Event) => {
      const { detail, bubbles, composed } = event as CustomEvent
      seen.push(detail.value, detail.details.reason, bubbles, composed, root.checked)
    })
    root.click()
    expect(seen).toEqual([true, 'none', false, true, false])
    expect(onBubble).not.toHaveBeenCalled()
    expect(root.checked).toBe(true)
    await tick()
    expect(root.getAttribute('aria-checked')).toBe('true')
  })

  it('writes nothing when a listener cancels the change', async () => {
    const { tag } = conformance()
    const container = mount(`<${tag()}></${tag()}>`)
    const root = container.firstElementChild as Any
    root.addEventListener('checkedchange', (event: Event) =>
      (event as CustomEvent).detail.details.cancel(),
    )
    root.click()
    await tick()
    expect(root.checked).toBe(false)
    expect(root.getAttribute('aria-checked')).toBe('false')
  })
})

describe('elements', () => {
  it("wraps a native control's element: the child gets the attributes and listeners", async () => {
    const { tag } = conformance({ ...TAGS, root: 'button' })
    const container = mount(`<${tag()}><button type="button"></button></${tag()}>`)
    const root = container.firstElementChild as Any
    const button = root.firstElementChild as HTMLButtonElement
    expect(root.style.display).toBe('contents')
    expect([...root.attributes].map((attribute) => attribute.name)).toEqual(['style'])
    expect(button.getAttribute('role')).toBe('switch')
    expect(button.getAttribute('aria-checked')).toBe('false')
    expect(button.getAttribute('data-slot')).toBe('conformance')
    button.click()
    await tick()
    expect(button.getAttribute('aria-checked')).toBe('true')
  })

  it('renders every other part as the element itself', async () => {
    const { tag } = conformance()
    const container = mount(
      `<${tag()}><${tag('item')} key="0"></${tag('item')}><${tag('popup')}></${tag('popup')}></${tag()}>`,
    )
    const item = container.querySelector(tag('item'))!
    expect(item.getAttribute('data-slot')).toBe('conformance-item')
    expect((item as HTMLElement).style.display).toBe('')
    const popup = container.querySelector(tag('popup'))!
    expect(popup.hasAttribute('hidden')).toBe(true)
    expect(popup.hasAttribute('role')).toBe(false)
  })
})

describe('lifecycle', () => {
  it('keeps the instance through a move and destroys it a microtask after a removal', async () => {
    const { tag, kept, destroyed } = conformance()
    const container = mount(`<${tag()}></${tag()}>`)
    const root = container.firstElementChild!
    expect(kept.length).toBe(1)
    const other = document.createElement('section')
    document.body.append(other)
    other.append(root)
    await tick()
    expect(destroyed).toEqual([])
    expect(kept.length).toBe(1)
    root.remove()
    expect(destroyed).toEqual([])
    await Promise.resolve()
    expect(destroyed).toEqual([kept[0]])
  })

  it('binds parts that upgrade before their root, and parts added after it', async () => {
    const primitive = defineConformancePrimitive(kernel)
    const p = prefix()
    const container = mount(
      `<${p}-conformance><${p}-conformance-item key="0"></${p}-conformance-item></${p}-conformance>`,
    )
    defineParts(primitive, TAGS, { prefix: p })
    const root = container.firstElementChild as Any
    expect(container.querySelector('[data-slot="conformance-item"]')).not.toBe(null)
    const item = document.createElement(`${p}-conformance-item`)
    item.setAttribute('key', '1')
    root.append(item)
    expect(item.getAttribute('data-slot')).toBe('conformance-item')
    root.dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true }))
    await tick()
    expect(container.querySelector('[key="0"]')!.hasAttribute('data-highlighted')).toBe(true)
  })

  it('binds a detached part to the root its `for` names', async () => {
    const { tag, kept } = conformance()
    const container = mount(
      `<${tag('trigger')} for="settings"><button></button></${tag('trigger')}>` +
        `<${tag()} id="settings"><${tag('popup')}></${tag('popup')}></${tag()}>`,
    )
    const button = container.querySelector('button')!
    expect(button.getAttribute('data-slot')).toBe('conformance-trigger')
    expect(button.hasAttribute('aria-controls')).toBe(false)
    ;(kept[0].api as { setOpen(open: boolean): void }).setOpen(true)
    await tick()
    const popup = container.querySelector('[role="dialog"]')!
    expect(popup.id).toBe('settings-popup')
    expect(button.getAttribute('aria-controls')).toBe('settings-popup')
  })
})

describe('event order', () => {
  it("runs the slot's handlers after every author listener on the part and its ancestors", async () => {
    const { tag, kept } = conformance()
    const container = mount(`<${tag()}></${tag()}>`)
    const root = container.firstElementChild as Any
    const seen: string[] = []
    const state = () => String(kept[0].state.checked)
    root.addEventListener('click', () => seen.push(`part ${state()}`))
    container.addEventListener('click', () => seen.push(`ancestor ${state()}`))
    root.click()
    expect(seen).toEqual(['part false', 'ancestor false'])
    expect(state()).toBe('true')
  })

  it("skips the slot's handlers on preventBaseUIHandler() and on stopPropagation()", async () => {
    const { tag, kept } = conformance()
    const container = mount(`<${tag()}></${tag()}><${tag()}></${tag()}>`)
    const [first, second] = [...container.children] as Any[]
    first.addEventListener('click', (event: Event & { preventBaseUIHandler?: () => void }) =>
      event.preventBaseUIHandler!(),
    )
    second.addEventListener('click', (event: Event) => event.stopPropagation())
    first.click()
    second.click()
    expect(kept.map((instance) => instance.state.checked)).toEqual([false, false])
  })

  it('adds no document listener for an asleep instance before its first event', async () => {
    const primitive = definePrimitive({
      name: 'sleeper',
      options: defineOptions({
        pressed: opt.boolean({ controlled: true, default: false, reasons: ['none'] }),
      }),
      asleep: () => true,
      api: (context) => ({
        toggle: (event?: Event) =>
          context.change('pressed', !context.state.pressed, { reason: 'none', event }),
      }),
      slots: (slot) => ({
        root: slot({
          attrs: { 'aria-pressed': (state) => String(state.pressed) },
          press: ({ api }, event) => api.toggle(event),
        }),
      }),
    })
    const p = prefix()
    defineParts(primitive, { root: 'span' }, { prefix: p })
    const added = vi.spyOn(document, 'addEventListener')
    const container = mount(`<${p}-sleeper></${p}-sleeper>`)
    const root = container.firstElementChild as Any
    expect(added).not.toHaveBeenCalled()
    root.click()
    expect(added.mock.calls.map(([type]) => type)).toEqual(['click'])
    await tick()
    expect(root.getAttribute('aria-pressed')).toBe('true')
  })
})

describe('commits (decision 186)', () => {
  it("passes a part's new props after its attributes are written", async () => {
    const log: string[] = []
    const { tag, kept } = conformance(TAGS, log)
    const container = mount(`<${tag()}></${tag()}>`)
    const root = container.firstElementChild!
    expect(log).toEqual(['bind root', 'commit'])
    ;(kept[0].api as { resize(size: number): void }).resize(2)
    await tick()
    expect(root.getAttribute('style')).toContain('width: 2px')
    expect(log.filter((entry) => entry.startsWith('update'))).toEqual([
      `update root ${root.getAttribute('style')} `,
    ])
  })
})

describe('server', () => {
  const meter = definePrimitive({
    name: 'meter',
    options: defineOptions({
      value: opt.number({ default: 0 }),
      orientation: opt.enum(['horizontal', 'vertical'], { default: 'horizontal' }),
      disabled: opt.boolean({ default: false }),
    }),
    slots: (slot) => ({
      root: slot({
        attrs: {
          role: 'meter',
          'aria-valuenow': (_, options) => String(options.value),
          'aria-orientation': (_, options) => options.orientation,
          'data-disabled': (_, options) => (options.disabled ? '' : undefined),
        },
      }),
      label: slot({ attrs: { 'data-label': '' }, present: (_, options) => !options.disabled }),
    }),
  })

  it("returns a part's attributes, and `hidden` for an absent part", () => {
    expect(renderAttributes(meter, 'root', { value: 3, disabled: true })).toBe(
      'data-slot="meter" role="meter" aria-valuenow="3" aria-orientation="horizontal" data-disabled',
    )
    expect(renderAttributes(meter, 'label', { disabled: true })).toBe('hidden')
  })

  it('adopts matching options, labels and ids without rewriting them on upgrade', async () => {
    const action = definePrimitive({
      name: 'action',
      options: defineOptions({ disabled: opt.boolean({ default: false }) }),
      slots: (slot) => ({
        root: slot({
          attrs: {
            disabled: (_, options) => (options.disabled ? '' : undefined),
            'aria-label': 'Save',
            id: 'save',
          },
        }),
      }),
    })
    const p = prefix()
    const attrs = renderAttributes(action, 'root', { disabled: true })
    const container = mount(`<${p}-action ${attrs}></${p}-action>`)
    const element = container.firstElementChild!
    expect(element.matches('#save[disabled][aria-label="Save"][data-slot]')).toBe(true)
    const writes: string[] = []
    const observer = new MutationObserver((records) => {
      for (const record of records) writes.push(record.attributeName!)
    })
    observer.observe(element, { attributeFilter: ['disabled', 'aria-label', 'id'] })
    defineParts(action, { root: 'div' }, { prefix: p })
    await tick()
    observer.disconnect()
    expect(element.matches(':defined')).toBe(true)
    expect(writes).toEqual([])
    expect(element.matches('#save[disabled][aria-label="Save"]')).toBe(true)
  })

  it('writes none of the attributes again when an element upgrades over them', async () => {
    const p = prefix()
    const options = { value: 7, orientation: 'vertical' as const }
    const root = renderAttributes(meter, 'root', options)
    const label = renderAttributes(meter, 'label', options)
    const container = mount(
      `<${p}-meter value="7" orientation="vertical" ${root}>` +
        `<${p}-meter-label ${label}></${p}-meter-label>` +
        `</${p}-meter>`,
    )
    const server = new Set(`${root} ${label}`.split(' ').map((entry) => entry.split('=')[0]))
    expect(server).toEqual(
      new Set(['aria-orientation', 'aria-valuenow', 'data-label', 'data-slot', 'role']),
    )
    const records: MutationRecord[] = []
    const observer = new MutationObserver((list) => records.push(...list))
    observer.observe(container, { attributes: true, subtree: true })
    defineParts(meter, { root: 'div', label: 'span' }, { prefix: p })
    await tick()
    observer.disconnect()
    records.push(...observer.takeRecords())
    // The label's enter style (`data-starting-style`) is the binding runtime's, not the server's.
    expect(records.filter((record) => server.has(record.attributeName!))).toEqual([])
    expect(container.querySelector('[role="meter"]')!.getAttribute('aria-valuenow')).toBe('7')
  })
})

describe('defineParts', () => {
  it('defines nothing on the server', () => {
    const primitive = defineConformancePrimitive(kernel)
    const p = prefix()
    vi.stubGlobal('customElements', undefined)
    try {
      const classes = defineParts(primitive, TAGS, { prefix: p })
      expect(new Set(Object.keys(classes))).toEqual(new Set(['Item', 'Popup', 'Root', 'Trigger']))
    } finally {
      vi.unstubAllGlobals()
    }
    expect(customElements.get(`${p}-conformance`)).toBe(undefined)
  })

  it('keeps a definition made first by someone else, with a warning', () => {
    const p = prefix()
    class Theirs extends HTMLElement {}
    customElements.define(`${p}-conformance-item`, Theirs)
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    defineParts(defineConformancePrimitive(kernel), TAGS, { prefix: p })
    expect(customElements.get(`${p}-conformance-item`)).toBe(Theirs)
    expect(customElements.get(`${p}-conformance`)).not.toBe(undefined)
    expect(warn).toHaveBeenCalledTimes(1)
    expect(warn.mock.calls[0][0]).toContain(`<${p}-conformance-item> is already defined`)
  })
})
