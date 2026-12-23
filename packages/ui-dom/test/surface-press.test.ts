// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  PressOrigin,
  hasTextSelectionIn,
  isInTextSelection,
  isInsideControl,
} from '../src/surface-press'

const at = (id: string) => document.getElementById(id)!

const text = (id: string) => at(id).firstChild!

function setup() {
  document.body.innerHTML =
    '<p id="before">before</p><div id="root"><p id="inside">inside</p></div><p id="after">after</p>'
  return at('root')
}

function select(from: Node, start: number, to: Node, end: number) {
  window.getSelection()!.setBaseAndExtent(from, start, to, end)
}

afterEach(() => {
  window.getSelection()!.removeAllRanges()
  vi.restoreAllMocks()
  document.body.replaceChildren()
})

describe('hasTextSelectionIn', () => {
  it('is false with no selection and with a collapsed one', () => {
    const root = setup()
    expect(hasTextSelectionIn(root)).toBe(false)
    select(text('inside'), 2, text('inside'), 2)
    expect(hasTextSelectionIn(root)).toBe(false)
  })

  it.each([
    { name: 'inside', from: 'inside', to: 'inside' },
    { name: 'from outside into the root', from: 'before', to: 'inside' },
    { name: 'from the root to outside', from: 'inside', to: 'after' },
    { name: 'backward from outside into the root', from: 'after', to: 'inside' },
  ])('is true for a selection $name', ({ from, to }) => {
    const root = setup()
    select(text(from), 1, text(to), 4)
    expect(hasTextSelectionIn(root)).toBe(true)
  })

  it('is false for a selection that holds no text', () => {
    const root = setup()
    root.replaceChildren(document.createElement('img'))
    select(root, 0, root, 1)
    expect(window.getSelection()!.isCollapsed).toBe(false)
    expect(hasTextSelectionIn(root)).toBe(false)
  })

  it('is false for a selection elsewhere', () => {
    const root = setup()
    select(text('before'), 0, text('before'), 3)
    expect(window.getSelection()!.toString()).toBe('bef')
    expect(hasTextSelectionIn(root)).toBe(false)
  })
})

describe('isInTextSelection', () => {
  it.each([
    { name: 'inside', from: 'inside', to: 'inside', expected: true },
    { name: 'across the root', from: 'before', to: 'after', expected: true },
    { name: 'backward across the root', from: 'after', to: 'before', expected: true },
    { name: 'before the root', from: 'before', to: 'before', expected: false },
    { name: 'after the root', from: 'after', to: 'after', expected: false },
  ])('is $expected for a selection $name', ({ from, to, expected }) => {
    const root = setup()
    select(text(from), 1, text(to), 4)
    expect(window.getSelection()!.toString()).not.toBe('')
    expect(isInTextSelection(root)).toBe(expected)
  })

  it.each([
    { name: 'around the host', from: 'before', to: 'after', expected: true },
    { name: 'beside the root in its tree', from: 'light', to: 'light', expected: false },
  ])('is $expected for a root in a shadow tree and text $name', ({ from, to, expected }) => {
    document.body.innerHTML =
      '<p id="before">before</p><div id="host"><p id="light">light</p></div><p id="after">after</p>'
    const shadow = at('host').attachShadow({ mode: 'open' })
    shadow.innerHTML = '<div>inside</div><slot></slot>'
    select(text(from), 0, text(to), 4)
    expect(isInTextSelection(shadow.querySelector('div')!)).toBe(expected)
  })
})

describe('hasTextSelectionIn, in a shadow tree', () => {
  function shadowCard() {
    document.body.innerHTML = '<div id="host"></div>'
    const shadow = at('host').attachShadow({ mode: 'open' })
    shadow.innerHTML = '<div><p>inside</p></div>'
    return { shadow, root: shadow.querySelector('div')!, text: shadow.querySelector('p')! }
  }

  // Chromium and WebKit: the ends are retargeted to the light tree and look collapsed.
  function stubSelection(selection: object) {
    vi.spyOn(window, 'getSelection').mockReturnValue({
      anchorNode: document.body,
      focusNode: document.body,
      isCollapsed: true,
      toString: () => 'ins',
      removeAllRanges() {},
      ...selection,
    } as never)
  }

  const composedFor = (shadow: ShadowRoot, node: Node, given: unknown[]) => [
    given.includes(shadow)
      ? { startContainer: node, endContainer: node }
      : { startContainer: document.body, endContainer: document.body },
  ]

  it('reads the ends through the shadow roots around the root', () => {
    const { shadow, root, text: paragraph } = shadowCard()
    stubSelection({
      getComposedRanges: ({ shadowRoots }: { shadowRoots: unknown[] }) =>
        composedFor(shadow, paragraph.firstChild!, shadowRoots),
    })
    expect(hasTextSelectionIn(root)).toBe(true)
    const outside = document.createElement('div')
    document.body.append(outside)
    expect(hasTextSelectionIn(outside)).toBe(false)
  })

  it('hands the shadow roots over as arguments where the options are refused', () => {
    const { shadow, root, text: paragraph } = shadowCard()
    stubSelection({
      getComposedRanges: (...given: unknown[]) => {
        if (given.some((value) => !(value instanceof ShadowRoot))) throw new TypeError()
        return composedFor(shadow, paragraph.firstChild!, given)
      },
    })
    expect(hasTextSelectionIn(root)).toBe(true)
  })

  it('reads the selection of the shadow root where there are no composed ranges', () => {
    const { shadow, root, text: paragraph } = shadowCard()
    stubSelection({ getComposedRanges: undefined })
    expect(hasTextSelectionIn(root)).toBe(false)
    Object.assign(shadow, {
      getSelection: () => ({ anchorNode: paragraph.firstChild, focusNode: paragraph.firstChild }),
    })
    expect(hasTextSelectionIn(root)).toBe(true)
  })
})

describe('hasTextSelectionIn, with text slotted into the root', () => {
  function slottedCard() {
    document.body.innerHTML =
      '<div id="host"><p id="slotted">slotted</p>direct<p id="elsewhere" slot="elsewhere">other</p></div>'
    const shadow = at('host').attachShadow({ mode: 'open' })
    shadow.innerHTML = '<div><p><slot></slot></p></div><slot name="elsewhere"></slot>'
    return shadow.querySelector('div')!
  }

  it.each([
    { name: 'in a slotted element', node: () => text('slotted') },
    { name: 'in a slotted text', node: () => at('slotted').nextSibling! },
  ])('is true for a selection $name', ({ node }) => {
    const root = slottedCard()
    select(node(), 1, node(), 4)
    expect(hasTextSelectionIn(root)).toBe(true)
  })

  it('is false for text slotted beside the root', () => {
    const root = slottedCard()
    select(text('elsewhere'), 0, text('elsewhere'), 3)
    expect(window.getSelection()!.toString()).toBe('oth')
    expect(hasTextSelectionIn(root)).toBe(false)
  })

  it('reads the page selection too where only the shadow root has a selection of its own', () => {
    const root = slottedCard()
    Object.assign(root.getRootNode(), {
      getSelection: () => ({ anchorNode: null, focusNode: null }),
    })
    select(text('slotted'), 1, text('slotted'), 4)
    expect(hasTextSelectionIn(root)).toBe(true)
  })
})

describe('PressOrigin', () => {
  const origins: PressOrigin[] = []

  function press() {
    document.body.innerHTML =
      '<div id="root"><p id="plain"></p><button id="button"></button></div><p id="outside"></p>'
    const origin = new PressOrigin(at('root'), (target) => !isInsideControl(target, at('root')))
    origins.push(origin)
    const fire = (id: string, type: string) =>
      at(id).dispatchEvent(new MouseEvent(type, { bubbles: true, composed: true }))
    return { origin, fire }
  }

  const tick = () => new Promise((resolve) => setTimeout(resolve, 0))

  afterEach(() => {
    for (const origin of origins.splice(0)) origin.dispose()
  })

  it.each([
    { name: 'down on a refused element', from: 'button', to: 'plain', refused: true },
    { name: 'up on a refused element', from: 'plain', to: 'button', refused: true },
    { name: 'down and up on accepted ones', from: 'plain', to: 'plain', refused: false },
  ])('is $refused for a press that goes $name', ({ from, to, refused }) => {
    const { origin, fire } = press()
    fire(from, 'mousedown')
    fire(to, 'mouseup')
    expect(origin.refused).toBe(refused)
  })

  it('forgets the press after its click, also when it went up outside the root', async () => {
    const { origin, fire } = press()
    fire('button', 'pointerdown')
    expect(origin.refused).toBe(true)
    fire('outside', 'pointerup')
    expect(origin.refused).toBe(true)
    await tick()
    expect(origin.refused).toBe(false)
  })

  it('starts again with each press', () => {
    const { origin, fire } = press()
    fire('button', 'mousedown')
    fire('plain', 'mousedown')
    expect(origin.refused).toBe(false)
  })

  it('hears a press the content stops, and none once disposed', () => {
    const { origin, fire } = press()
    at('button').addEventListener('mousedown', (event) => event.stopPropagation())
    fire('button', 'mousedown')
    expect(origin.refused).toBe(true)
    origin.dispose()
    expect(origin.refused).toBe(false)
    fire('button', 'mousedown')
    expect(origin.refused).toBe(false)
  })
})

describe('isInsideControl', () => {
  it.each([
    { name: 'a link', html: '<a href="#x"><b id="target"></b></a>' },
    { name: 'a button', html: '<button><b id="target"></b></button>' },
    { name: 'a label', html: '<label><b id="target"></b></label>' },
    { name: 'an input', html: '<input id="target">' },
    { name: 'a focusable element', html: '<div tabindex="-1"><b id="target"></b></div>' },
    { name: 'editable text', html: '<div contenteditable><b id="target"></b></div>' },
  ])('is true inside $name', ({ html }) => {
    document.body.innerHTML = `<div id="item">${html}</div>`
    expect(isInsideControl(at('target'), at('item'))).toBe(true)
  })

  it('is false on plain content and for a control outside the item', () => {
    document.body.innerHTML =
      '<div tabindex="0"><div id="item" tabindex="0"><a><b id="target"></b></a></div></div>'
    expect(isInsideControl(at('target'), at('item'))).toBe(false)
  })

  it('finds a control around the host of the shadow root the target is in', () => {
    document.body.innerHTML = '<div id="item"><button><span id="host"></span></button></div>'
    const shadow = at('host').attachShadow({ mode: 'open' })
    shadow.innerHTML = '<b></b>'
    expect(isInsideControl(shadow.querySelector('b')!, at('item'))).toBe(true)
  })

  it('stops at an item that slots the target from its shadow root', () => {
    document.body.innerHTML = '<div id="host" tabindex="0"><b id="target"></b></div>'
    const shadow = at('host').attachShadow({ mode: 'open' })
    shadow.innerHTML = '<div><slot></slot></div>'
    expect(isInsideControl(at('target'), shadow.querySelector('div')!)).toBe(false)
  })
})
