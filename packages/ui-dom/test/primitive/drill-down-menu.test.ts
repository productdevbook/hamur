// @vitest-environment jsdom
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { loadKernel } from '../../../ui-core/test/primitive/kernel'
import { mount } from './mount'

async function loadDrillDownMenu() {
  const k = await loadKernel()
  const kernel = await import('@hamur/ui-core/primitive/index')
  const module = await import('../../src/drill-down-menu')
  const { dialogPrimitive } = await import('../../src/dialog')
  const { tabbable } = await import('../../src/popups/tabbable')
  return { ...k, kernel, ...module, dialogPrimitive, tabbable }
}

type Loaded = Awaited<ReturnType<typeof loadDrillDownMenu>>

const HEIGHT = '--drill-down-menu-height'
const key = (target: Element, name: string, init: KeyboardEventInit = {}) =>
  target.dispatchEvent(
    new KeyboardEvent('keydown', { bubbles: true, cancelable: true, key: name, ...init }),
  )
const tick = () => new Promise((resolve) => setTimeout(resolve, 0))
const focused = () => document.activeElement?.id ?? null

/** A ResizeObserver the test calls by hand. */
class Resizes {
  static live = new Map<Resizes, Element>()
  constructor(private callback: () => void) {}
  observe(element: Element) {
    Resizes.live.set(this, element)
  }
  disconnect() {
    Resizes.live.delete(this)
  }
  static fire() {
    for (const each of Array.from(Resizes.live.keys())) each.callback()
  }
  static get observed() {
    return Array.from(Resizes.live.values(), (element) => element.id)
  }
}

interface LevelInit {
  value?: string
  title?: boolean
  back?: string | null
  rows?: ({ link: string; active?: boolean } | { trigger: string })[]
}

const LEVELS: LevelInit[] = [
  { rows: [{ trigger: 'men' }, { link: 'women' }, { link: 'kids', active: true }] },
  { value: 'men', rows: [{ link: 'all-men' }, { trigger: 'shoes' }] },
  { value: 'shoes', rows: [{ link: 'all-shoes' }] },
]

function setup(get: () => Loaded) {
  const unmounts: (() => void)[] = []
  const part = (...[instance, slot, options]: Parameters<typeof mount>) => {
    const mounted = mount(instance, slot, { ...options, commits: true })
    unmounts.push(mounted.unmount)
    return mounted
  }
  const menu = (
    options: Record<string, unknown> = {},
    { levels = LEVELS, parent }: { levels?: LevelInit[]; parent?: Element } = {},
  ) => {
    const s = get()
    const instance = s.kernel.createInstance(s.drillDownMenuPrimitive, {
      host: s.testHost.host(),
      options,
    })
    const root = part(instance, 'root', {
      tag: 'nav',
      props: { id: 'menu' },
      container: () => parent,
    }).element as HTMLElement
    const viewport = part(instance, 'viewport', {
      tag: 'div',
      props: { id: 'viewport' },
      container: () => root,
    }).element as HTMLElement
    const level = (
      { value, title = value !== undefined, back = value && 'Up', rows = [] }: LevelInit,
      container: Element = viewport,
    ) => {
      const each = s.kernel.createInstance(s.drillDownMenuLevelPrimitive, {
        host: s.testHost.host(),
        options: { value, menu: instance } as never,
      })
      const name = value ?? 'root'
      const mounted = part(each, 'root', {
        tag: 'div',
        props: { id: `level-${name}` },
        container: () => container,
      })
      const element = mounted.element as HTMLElement
      const child = (slot: string, tag: string, props: Record<string, unknown>, text?: string) => {
        const { element: made } = part(each, slot, { tag, props, container: () => element })
        if (text) made.append(text)
        return made as HTMLElement
      }
      if (typeof back === 'string') child('back', 'button', { id: `back-${name}` }, back)
      if (title) child('title', 'h2', { id: `title-${name}` }, name)
      const list = child('list', 'ul', { id: `list-${name}` })
      const row = (init: NonNullable<LevelInit['rows']>[number], id?: string) => {
        const own =
          'link' in init
            ? child('link', 'a', { id: id ?? init.link, active: init.active }, init.link)
            : child('trigger', 'button', { id: id ?? `open-${init.trigger}`, value: init.trigger })
        if ('link' in init) own.setAttribute('href', `#${init.link}`)
        list.append(own)
        return own
      }
      for (const init of rows) row(init)
      return { instance: each, element, list, row, child, unmount: mounted.unmount }
    }
    const made = levels.map((init) => level(init))
    return { instance, root, viewport, level, levels: made }
  }
  return {
    menu,
    part,
    unmountAll() {
      for (const unmount of unmounts.splice(0).toReversed()) unmount()
    },
  }
}

const byId = (id: string) => document.getElementById(id) as HTMLElement
const live = () =>
  Array.from(document.querySelectorAll('[data-slot="drill-down-menu-level"]'))
    .filter((each) => !each.hasAttribute('inert'))
    .map((each) => each.id)
const press = (id: string) => {
  byId(id).focus()
  byId(id).click()
}

describe('drillDownMenuPrimitive', () => {
  let s: Loaded
  let observer: PropertyDescriptor | undefined
  const t = setup(() => s)
  beforeAll(async () => {
    s = await loadDrillDownMenu()
  })
  beforeEach(() => {
    observer = Object.getOwnPropertyDescriptor(window, 'ResizeObserver')
    Resizes.live.clear()
    Object.defineProperty(window, 'ResizeObserver', { configurable: true, value: Resizes })
    vi.spyOn(console, 'warn').mockImplementation(() => {})
  })
  afterEach(() => {
    t.unmountAll()
    document.body.innerHTML = ''
    if (observer) Object.defineProperty(window, 'ResizeObserver', observer)
    else delete (window as { ResizeObserver?: unknown }).ResizeObserver
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  const position = (id: string) =>
    ['data-active', 'data-behind', 'data-ahead', 'inert'].filter((name) =>
      byId(id).hasAttribute(name),
    )

  describe('the levels', () => {
    it('leaves only the last level of the path live, and moves no focus on mount', async () => {
      const { root } = t.menu({ defaultPath: ['men', 'shoes'] })
      await tick()
      expect(position('level-root')).toEqual(['data-behind', 'inert'])
      expect(position('level-men')).toEqual(['data-behind', 'inert'])
      expect(position('level-shoes')).toEqual(['data-active'])
      expect(root.getAttribute('data-depth')).toBe('2')
      expect(root.getAttribute('data-activation-direction')).toBe('none')
      expect(document.activeElement).toBe(document.body)
      expect(s.tabbable(root).map((each) => each.id)).toEqual(['back-shoes', 'all-shoes'])
    })

    it('renders a deep path on a server', () => {
      const host = s.testHost.host('server')
      const instance = s.kernel.createInstance(s.drillDownMenuPrimitive, {
        host,
        options: { defaultPath: ['men'] },
      })
      const attrs = (value: string | undefined, slot = 'root', props: object = {}) =>
        s.kernel
          .createInstance(s.drillDownMenuLevelPrimitive, {
            host,
            options: { value, menu: instance } as never,
          })
          .part(slot as 'root', props as never)
          .evaluate(props as never).attrs
      expect(attrs(undefined)).toMatchObject({ inert: '', 'data-behind': '' })
      expect(attrs('men')).toMatchObject({ inert: undefined, 'data-active': '' })
      expect(attrs('shoes')).toMatchObject({ inert: '', 'data-ahead': '' })
      expect(attrs(undefined, 'trigger', { value: 'men' })['aria-expanded']).toBe('true')
      expect(instance.part('viewport').evaluate().attrs.style).toBe(undefined)
    })

    it('exposes the Triggers as disclosures, the current Link and the name of a List', () => {
      t.menu({ defaultPath: ['men'] })
      const [men, shoes] = [byId('open-men'), byId('open-shoes')]
      expect(men.getAttribute('aria-expanded')).toBe('true')
      expect(men.getAttribute('data-open')).toBe('')
      expect(men.getAttribute('aria-controls')).toBe('level-men')
      expect(shoes.getAttribute('aria-expanded')).toBe('false')
      expect(shoes.hasAttribute('data-open')).toBe(false)
      expect(byId('kids').getAttribute('aria-current')).toBe('page')
      expect(byId('kids').getAttribute('data-active')).toBe('')
      expect(byId('women').hasAttribute('aria-current')).toBe(false)
      expect(byId('list-men').getAttribute('aria-labelledby')).toBe('title-men')
      expect(byId('list-root').hasAttribute('aria-labelledby')).toBe(false)
      expect(document.querySelectorAll('[role^="menu"]')).toHaveLength(0)
    })

    it('names a Back with no text by the label, and not one with a text', async () => {
      t.menu(
        { labels: { back: 'Previous' } },
        {
          levels: [{}, { value: 'men', back: '' }, { value: 'shoes', back: 'Men' }],
        },
      )
      expect(byId('back-men').getAttribute('aria-label')).toBe('Previous')
      expect(byId('back-shoes').hasAttribute('aria-label')).toBe(true)
      await tick()
      expect(byId('back-shoes').hasAttribute('aria-label')).toBe(false)
    })
  })

  describe('focus', () => {
    it('goes to the Title on entry and to the opening Trigger on the way back', () => {
      const { root } = t.menu()
      press('open-men')
      expect(live()).toEqual(['level-men'])
      expect(focused()).toBe('title-men')
      expect(root.getAttribute('data-activation-direction')).toBe('forward')
      press('open-shoes')
      expect(focused()).toBe('title-shoes')
      press('back-shoes')
      expect(live()).toEqual(['level-men'])
      expect(focused()).toBe('open-shoes')
      expect(root.getAttribute('data-activation-direction')).toBe('backward')
      press('back-men')
      expect(live()).toEqual(['level-root'])
      expect(focused()).toBe('open-men')
    })

    it('goes to the Title when the press left focus on the page', () => {
      t.menu()
      byId('open-men').click()
      expect(focused()).toBe('title-men')
    })

    it('returns to the Trigger that was pressed of two that open the same Level', () => {
      const { levels } = t.menu()
      levels[0].row({ trigger: 'men' }, 'open-men-again')
      press('open-men-again')
      press('back-men')
      expect(focused()).toBe('open-men-again')
    })

    it('goes to Back in a Level with no Title', () => {
      t.menu({}, { levels: [LEVELS[0], { ...LEVELS[1], title: false }] })
      press('open-men')
      expect(focused()).toBe('back-men')
    })

    it('goes to the Title when the opening Trigger is gone, else to the first row', () => {
      t.menu(
        { defaultPath: ['men', 'shoes'] },
        {
          levels: [
            { rows: [{ link: 'women' }] },
            { value: 'men', rows: [{ link: 'all-men' }] },
            LEVELS[2],
          ],
        },
      )
      press('back-shoes')
      expect(focused()).toBe('title-men')
      press('back-men')
      expect(focused()).toBe('women')
    })

    it('waits for the content of a Level that is rendered once it opens', async () => {
      const { levels } = t.menu(
        {},
        { levels: [LEVELS[0], { value: 'men', title: false, back: null }] },
      )
      levels[1].list.remove()
      press('open-men')
      await tick()
      expect(focused()).toBe('menu')
      levels[1].child('back', 'button', { id: 'late-back' }, 'Up')
      levels[1].child('title', 'h2', { id: 'late-title' }, 'Men')
      await tick()
      expect(focused()).toBe('late-title')
    })

    it('leaves focus alone when the user moved it before that content came', async () => {
      const { levels } = t.menu(
        {},
        {
          levels: [LEVELS[0], { value: 'men', title: false, back: null }],
        },
      )
      levels[1].list.remove()
      const outside = document.createElement('button')
      outside.id = 'outside'
      document.body.append(outside)
      press('open-men')
      outside.focus()
      levels[1].child('title', 'h2', { id: 'late-title' }, 'Men')
      await tick()
      expect(focused()).toBe('outside')
    })

    it.each([
      { name: 'the app applies the path late', first: ['men'] },
      { name: 'the app ignored the press and opens the path later', first: [] },
    ])('stays where the user moved it when $name', async ({ first }) => {
      const { instance } = t.menu({ path: [] })
      const outside = document.createElement('button')
      outside.id = 'outside'
      document.body.append(outside)
      press('open-men')
      outside.focus()
      instance.update({ path: first })
      await tick()
      instance.update({ path: ['men'] })
      await tick()
      expect(live()).toEqual(['level-men'])
      expect(focused()).toBe('outside')
    })

    it.each([
      { name: 'before', remove: false },
      { name: 'after', remove: true },
    ])(
      'waits on the Root when the open Level is removed, its cleanup $name the element',
      async ({ remove }) => {
        const { levels, level, root } = t.menu({ defaultPath: ['men', 'shoes'] })
        byId('all-shoes').focus()
        if (remove) levels[2].element.remove()
        levels[2].unmount()
        await tick()
        expect(focused()).toBe('menu')
        level(LEVELS[2])
        await tick()
        expect(focused()).toBe('title-shoes')
        expect(root.hasAttribute('tabindex')).toBe(false)
      },
    )

    it('waits on the Root when the element of the open Level becomes another Level', async () => {
      const { levels, instance } = t.menu({ defaultPath: ['men', 'shoes'] })
      byId('all-shoes').focus()
      levels[2].instance.update({ value: 'sale', menu: instance } as never)
      await tick()
      expect(live()).toEqual([])
      expect(focused()).toBe('menu')
    })

    it('goes back with Escape from a Level that was removed', async () => {
      const { levels } = t.menu({ defaultPath: ['men', 'shoes'] })
      byId('all-shoes').focus()
      levels[2].unmount()
      await tick()
      key(document.activeElement!, 'Escape')
      expect(live()).toEqual(['level-men'])
      expect(focused()).toBe('open-shoes')
    })

    it('stays outside when a Level the user left is removed', async () => {
      const { levels } = t.menu({ defaultPath: ['men', 'shoes'] })
      byId('all-shoes').focus()
      byId('all-shoes').blur()
      await tick()
      levels[2].unmount()
      await tick()
      expect(document.activeElement).toBe(document.body)
    })

    it('skips an opening Trigger that takes no focus', () => {
      t.menu()
      press('open-men')
      press('open-shoes')
      byId('open-shoes').setAttribute('disabled', '')
      press('back-shoes')
      expect(focused()).toBe('title-men')
      byId('open-men').setAttribute('disabled', '')
      press('back-men')
      expect(focused()).toBe('women')
    })

    it('goes to a plain control that comes later, and Escape works until then', async () => {
      const { levels } = t.menu(
        {},
        { levels: [LEVELS[0], { value: 'men', title: false, back: null }] },
      )
      press('open-men')
      await tick()
      expect(focused()).toBe('menu')
      key(document.activeElement!, 'Escape')
      expect(focused()).toBe('open-men')
      press('open-men')
      await tick()
      const input = document.createElement('input')
      input.id = 'late-input'
      levels[1].element.append(input)
      await tick()
      expect(focused()).toBe('late-input')
    })

    it('gives up a Level with nothing to focus once the user leaves the Root', async () => {
      const { levels } = t.menu(
        {},
        { levels: [LEVELS[0], { value: 'men', title: false, back: null }] },
      )
      press('open-men')
      await tick()
      expect(focused()).toBe('menu')
      byId('menu').blur()
      await tick()
      levels[1].row({ link: 'all-men' })
      await tick()
      expect(document.activeElement).toBe(document.body)
    })

    it('follows a path the app changes only while it is in a Level that becomes inert', () => {
      const { instance } = t.menu({ path: [] })
      const outside = document.createElement('button')
      outside.id = 'outside'
      document.body.append(outside)
      outside.focus()
      instance.update({ path: ['men'] })
      expect(live()).toEqual(['level-men'])
      expect(focused()).toBe('outside')
      byId('all-men').focus()
      instance.update({ path: ['men'] })
      expect(focused()).toBe('all-men')
      instance.update({ path: [] })
      expect(live()).toEqual(['level-root'])
      expect(focused()).toBe('open-men')
      instance.update({ path: ['men', 'shoes'] })
      expect(focused()).toBe('title-shoes')
      instance.update({ path: ['men'] })
      expect(focused()).toBe('title-men')
    })

    it('starts a Level at the top each time it opens, and keeps one that stays open', () => {
      t.menu()
      // What takes focus stays in view, so no Level is scrolled to it.
      const sheet = document.createElement('style')
      sheet.textContent =
        '[data-slot="drill-down-menu-level"] { box-sizing: border-box; height: 200px; overflow: auto; padding-top: 40px }' +
        '[data-slot="drill-down-menu-level-list"] { padding-bottom: 400px }'
      document.body.append(sheet)
      byId('level-root').scrollTop = 40
      press('open-men')
      expect(byId('level-root').scrollTop).toBe(40)
      byId('level-men').scrollTop = 30
      press('back-men')
      expect(byId('level-root').scrollTop).toBe(40)
      press('open-men')
      expect(byId('level-men').scrollTop).toBe(0)
    })
  })

  describe('keys', () => {
    it('opens with the arrow toward the end and goes back with the other', () => {
      const onPathChange = vi.fn()
      t.menu({ onPathChange })
      byId('women').focus()
      expect(key(byId('women'), 'ArrowRight')).toBe(true)
      byId('open-men').focus()
      expect(key(byId('open-men'), 'ArrowLeft')).toBe(true)
      expect(onPathChange).not.toHaveBeenCalled()
      expect(key(byId('open-men'), 'ArrowRight')).toBe(false)
      expect(focused()).toBe('title-men')
      expect(onPathChange.mock.lastCall).toMatchObject([['men'], { reason: 'keyboard' }])
      expect(key(byId('title-men'), 'ArrowLeft')).toBe(false)
      expect(focused()).toBe('open-men')
      expect(onPathChange.mock.lastCall).toMatchObject([[], { reason: 'keyboard' }])
    })

    it('swaps them right to left', () => {
      const { root } = t.menu()
      root.style.direction = 'rtl'
      byId('open-men').focus()
      expect(key(byId('open-men'), 'ArrowRight')).toBe(true)
      expect(live()).toEqual(['level-root'])
      key(byId('open-men'), 'ArrowLeft')
      expect(live()).toEqual(['level-men'])
      key(byId('title-men'), 'ArrowRight')
      expect(live()).toEqual(['level-root'])
    })

    it('moves between the rows of the Level, Back included, without wrapping', () => {
      t.menu({ defaultPath: ['men'] })
      const go = (name: string) => {
        const moved = key(document.activeElement!, name)
        return [focused(), moved]
      }
      byId('back-men').focus()
      expect(go('ArrowUp')).toEqual(['back-men', false])
      expect(go('ArrowDown')).toEqual(['all-men', false])
      expect(go('End')).toEqual(['open-shoes', false])
      expect(go('ArrowDown')).toEqual(['open-shoes', false])
      expect(go('ArrowUp')).toEqual(['all-men', false])
      expect(go('Home')).toEqual(['back-men', false])
    })

    it('moves from the Title, where focus lands, to the rows around it', () => {
      t.menu({ defaultPath: ['men'] })
      byId('title-men').focus()
      key(byId('title-men'), 'ArrowDown')
      expect(focused()).toBe('all-men')
      byId('title-men').focus()
      key(byId('title-men'), 'ArrowUp')
      expect(focused()).toBe('back-men')
    })

    it('leaves the arrows to a text field, and Escape goes back from it', () => {
      const { levels } = t.menu({ defaultPath: ['men'] })
      const input = document.createElement('input')
      levels[1].element.append(input)
      input.focus()
      for (const name of ['ArrowLeft', 'ArrowDown', 'Home']) {
        expect(key(input, name)).toBe(true)
        expect(document.activeElement).toBe(input)
      }
      expect(key(input, 'Escape')).toBe(false)
      expect(live()).toEqual(['level-root'])
    })

    it('handles none of them with `navigationKeys={false}`, but Escape', () => {
      const { instance } = t.menu({ defaultPath: ['men'] })
      instance.update({ defaultPath: ['men'], navigationKeys: false })
      byId('all-men').focus()
      for (const name of ['ArrowLeft', 'ArrowDown', 'Home']) {
        expect(key(byId('all-men'), name)).toBe(true)
        expect(focused()).toBe('all-men')
      }
      key(byId('all-men'), 'Escape')
      expect(live()).toEqual(['level-root'])
    })

    it.each([
      { name: 'a modifier', init: { shiftKey: true } },
      { name: 'a composition', init: { isComposing: true } },
    ])('ignores a key with $name', ({ init }) => {
      t.menu({ defaultPath: ['men'] })
      byId('all-men').focus()
      for (const name of ['Escape', 'ArrowLeft', 'ArrowDown']) {
        expect(key(byId('all-men'), name, init)).toBe(true)
        expect(focused()).toBe('all-men')
      }
      key(byId('all-men'), 'Escape')
      expect(live()).toEqual(['level-root'])
    })

    it('ignores a key something inside it handled', () => {
      const { levels } = t.menu({ defaultPath: ['men'] })
      const inner = document.createElement('button')
      inner.addEventListener('keydown', (event) => event.preventDefault())
      levels[1].element.append(inner)
      key(inner, 'Escape')
      key(inner, 'ArrowLeft')
      expect(live()).toEqual(['level-men'])
    })

    it('keeps a handled key from the components around it, and passes the others on', () => {
      const parent = document.createElement('div')
      document.body.append(parent)
      const outer = vi.fn()
      parent.addEventListener('keydown', (event) => outer(event.key))
      t.menu({ defaultPath: ['men'] }, { parent })
      byId('all-men').focus()
      for (const name of ['End', 'Escape']) key(document.activeElement!, name)
      expect(outer).not.toHaveBeenCalled()
      for (const name of ['Escape', 'ArrowLeft']) key(document.activeElement!, name)
      expect(outer.mock.calls).toEqual([['Escape'], ['ArrowLeft']])
    })

    it('closes a dialog around it with Escape only at the root', () => {
      const onOpenChange = vi.fn()
      const dialog = s.kernel.createInstance(s.dialogPrimitive, {
        host: s.testHost.host(),
        options: { defaultOpen: true, onOpenChange } as never,
      })
      const popup = t.part(dialog, 'popup', { tag: 'div', props: { id: 'popup' } }).element
      t.menu({ defaultPath: ['men'] }, { parent: popup })
      byId('all-men').focus()
      key(byId('all-men'), 'Escape')
      expect(focused()).toBe('open-men')
      expect(onOpenChange).not.toHaveBeenCalled()
      key(byId('open-men'), 'Escape')
      expect(onOpenChange.mock.lastCall).toMatchObject([false, { reason: 'escape-key' }])
    })
  })

  describe('onPathChange', () => {
    it('reports each way with its reason and element', () => {
      const onPathChange = vi.fn()
      t.menu({ onPathChange })
      press('open-men')
      expect(onPathChange.mock.lastCall).toMatchObject([
        ['men'],
        { reason: 'trigger-press', trigger: byId('open-men') },
      ])
      press('back-men')
      expect(onPathChange.mock.lastCall).toMatchObject([
        [],
        { reason: 'close-press', trigger: byId('back-men') },
      ])
      press('open-men')
      key(document.activeElement!, 'Escape')
      expect(onPathChange.mock.lastCall).toMatchObject([[], { reason: 'escape-key' }])
      expect(onPathChange).toHaveBeenCalledTimes(4)
    })

    it('keeps the Level and the focus when it is canceled', () => {
      const onPathChange = vi.fn((_: string[], details: { cancel(): void }) => details.cancel())
      const { root } = t.menu({ onPathChange })
      press('open-men')
      expect(onPathChange).toHaveBeenCalledTimes(1)
      expect(live()).toEqual(['level-root'])
      expect(focused()).toBe('open-men')
      expect(root.getAttribute('data-activation-direction')).toBe('none')
    })

    it('moves nothing while controlled until the app gives the new path', () => {
      const { instance } = t.menu({ path: ['men'] })
      press('back-men')
      expect(live()).toEqual(['level-men'])
      expect(focused()).toBe('back-men')
      instance.update({ path: [] })
      expect(live()).toEqual(['level-root'])
      expect(focused()).toBe('open-men')
    })
  })

  describe('onPathChangeComplete', () => {
    it('waits for the animations of both Levels, and skips a change that was replaced', async () => {
      const onPathChangeComplete = vi.fn()
      t.menu({ onPathChangeComplete })
      const finishes: (() => void)[] = []
      const animate = (id: string) => {
        const finished = new Promise<void>((resolve) => finishes.push(resolve))
        byId(id).getAnimations = () => [{ finished }] as never
      }
      const frame = () => new Promise((resolve) => requestAnimationFrame(resolve))
      animate('level-root')
      animate('level-men')
      byId('level-shoes').getAnimations = () => []
      press('open-men')
      press('open-shoes')
      await frame()
      await tick()
      finishes[0]()
      await frame()
      await tick()
      expect(onPathChangeComplete).not.toHaveBeenCalled()
      finishes[1]()
      await tick()
      expect(onPathChangeComplete.mock.calls).toEqual([[['men', 'shoes']]])
    })

    it('drops a slide whose Level was left for one that is not rendered yet', async () => {
      const onPathChangeComplete = vi.fn()
      const { instance, level } = t.menu({ path: [], onPathChangeComplete })
      let finish = () => {}
      const finished = new Promise<void>((resolve) => (finish = resolve))
      byId('level-men').getAnimations = () => [{ finished }] as never
      byId('level-root').getAnimations = () => []
      instance.update({ path: ['men'], onPathChangeComplete })
      await new Promise((resolve) => requestAnimationFrame(resolve))
      instance.update({ path: ['sale'], onPathChangeComplete })
      finish()
      await new Promise((resolve) => requestAnimationFrame(resolve))
      await tick()
      expect(onPathChangeComplete).not.toHaveBeenCalled()
      byId('level-men').getAnimations = () => []
      level({ value: 'sale' })
      await vi.waitFor(() => expect(onPathChangeComplete.mock.calls).toEqual([[['sale']]]))
    })

    it('runs at once without animations, and not on mount', () => {
      vi.stubGlobal('BASE_UI_ANIMATIONS_DISABLED', true)
      const onPathChangeComplete = vi.fn()
      t.menu({ defaultPath: ['men'], onPathChangeComplete })
      expect(onPathChangeComplete).not.toHaveBeenCalled()
      press('back-men')
      expect(onPathChangeComplete.mock.calls).toEqual([[[]]])
    })
  })

  describe('the height variable', () => {
    it('is the height of the active Level, through a change of Level and of its content', () => {
      vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(0)
      const { viewport } = t.menu()
      const size = (id: string, height: number) =>
        Object.defineProperty(byId(id), 'offsetHeight', { configurable: true, value: height })
      const height = () => viewport.style.getPropertyValue(HEIGHT)
      expect(height()).toBe('')
      size('level-root', 300)
      size('level-men', 120)
      Resizes.fire()
      expect(height()).toBe('300px')
      press('open-men')
      expect(height()).toBe('120px')
      expect(Resizes.observed).toEqual(['level-men'])
      size('level-men', 160)
      Resizes.fire()
      expect(height()).toBe('160px')
      size('level-men', 0)
      Resizes.fire()
      expect(height()).toBe('160px')
      t.unmountAll()
      expect(Resizes.observed).toEqual([])
    })
  })
})

describe('drill-down menu warnings', () => {
  let s: Loaded
  const t = setup(() => s)
  let warnings: ReturnType<typeof vi.spyOn>
  beforeEach(async () => {
    s = await loadDrillDownMenu()
    warnings = vi.spyOn(console, 'warn').mockImplementation(() => {})
  })
  afterEach(() => {
    t.unmountAll()
    document.body.innerHTML = ''
    vi.restoreAllMocks()
  })
  const messages = () => warnings.mock.calls.map(([message]) => String(message))

  it('has none for a complete menu', async () => {
    t.menu({ defaultPath: ['men'] })
    await tick()
    expect(messages()).toEqual([])
  })

  it.each([
    { text: 'more than one Level has no `value`', levels: [...LEVELS, { title: true }] },
    { text: 'more than one Level has the value "men"', levels: [...LEVELS, { value: 'men' }] },
    { text: 'the Level "sale" has no Back', levels: [...LEVELS, { value: 'sale', back: null }] },
    { text: 'a Trigger opens "men"', levels: [LEVELS[0]] },
    { text: 'the path has "gone"', levels: LEVELS, defaultPath: ['gone'] },
  ])('warns: $text', async ({ text, levels, defaultPath }) => {
    t.menu({ defaultPath }, { levels })
    await tick()
    expect(messages()).toHaveLength(1)
    expect(messages()[0]).toContain(text)
  })

  it('warns for a Level inside a Level, but not for a menu inside one', async () => {
    const { level, levels } = t.menu()
    t.menu({}, { parent: levels[1].element })
    await tick()
    expect(messages()).toEqual([])
    level({ value: 'sale' }, levels[1].element)
    await tick()
    expect(messages()).toHaveLength(1)
    expect(messages()[0]).toContain('inside another Level')
  })
})
