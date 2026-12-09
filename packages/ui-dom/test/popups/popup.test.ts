// @vitest-environment jsdom
// @vitest-environment-options {"pretendToBeVisual": true}
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { loadKernel } from '../../../ui-core/test/primitive/kernel'
import {
  definePopupPreset,
  dialogPreset,
  dismissFeature,
  focusFeature,
  getLayers,
  popoverPreset,
  scrollLockFeature,
} from '../../src/index'
import type { OpenStatus, PopupPreset } from '../../src/index'
import { createPopup } from '../../src/popups/popup'
import type { PopupConfig } from '../../src/popups/popup'
import type { PopupFeature, PopupInteractionStore } from '../../src/popups/popup-features'
import { createPopupStoreContext } from '../../src/popups/store'
import { controlAnimations, definePopupPrimitive, mountPopup } from './fixture'

const isJSDOM = /jsdom/.test(navigator.userAgent)

const escape = () =>
  (document.activeElement ?? document.body).dispatchEvent(
    new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
  )

const scrollLocked = () =>
  [document.documentElement, document.body].some((element) => element.style.overflowY === 'hidden')

const outsideButton = () => {
  const button = document.createElement('button')
  button.textContent = 'Outside'
  document.body.append(button)
  return button
}

describe('popup layer', () => {
  let k: Awaited<ReturnType<typeof loadKernel>>
  const cleanups: (() => void)[] = []
  beforeAll(async () => {
    k = await loadKernel()
  })
  afterEach(async () => {
    for (const cleanup of cleanups.splice(0).reverse()) cleanup()
    document.body.innerHTML = ''
    vi.restoreAllMocks()
    // The scroll lock releases in a timer.
    await new Promise((resolve) => setTimeout(resolve, 5))
  })

  const setup = (
    preset: PopupPreset = popoverPreset,
    { options = {}, overrides = {} }: { options?: object; overrides?: object } = {},
  ) => {
    const primitive = definePopupPrimitive(k.kernel, preset, { overrides })
    const instance = k.kernel.createInstance(primitive, { host: k.testHost.host(), options })
    const parts = mountPopup(instance)
    cleanups.push(() => {
      parts.popup.unmount()
      parts.trigger.unmount()
      instance.destroy()
    })
    return { instance, ...parts }
  }
  const openByPress = async (parts: ReturnType<typeof setup>) => {
    parts.trigger.element.focus()
    parts.trigger.element.click()
    expect(parts.instance.state.open).toBe(true)
    await vi.waitFor(() =>
      expect(document.activeElement).toBe(parts.popup.element.querySelector('[data-inside]')),
    )
  }

  describe('every close path returns focus the same way', () => {
    it.each([
      {
        name: 'a trigger press',
        close: (p: ReturnType<typeof setup>) => p.trigger.element.click(),
      },
      { name: 'Escape', close: () => escape() },
      { name: 'an outside press', close: () => outsideButton().click() },
      {
        name: 'the api',
        close: (p: ReturnType<typeof setup>) => p.instance.api.popup.setOpen(false),
      },
    ])('$name', async ({ close }) => {
      const parts = setup()
      await openByPress(parts)
      close(parts)
      expect(parts.instance.state.open).toBe(false)
      await vi.waitFor(() => expect(parts.popup.element.isConnected).toBe(false))
      await vi.waitFor(() => expect(document.activeElement).toBe(parts.trigger.element))
    })

    it('a controlled open', async () => {
      const parts = setup(popoverPreset, { options: { open: false } })
      parts.trigger.element.focus()
      parts.instance.update({ open: true })
      expect(parts.popup.element.isConnected).toBe(true)
      await vi.waitFor(() =>
        expect(document.activeElement).toBe(parts.popup.element.querySelector('[data-inside]')),
      )
      parts.instance.update({ open: false })
      await vi.waitFor(() => expect(parts.popup.element.isConnected).toBe(false))
      await vi.waitFor(() => expect(document.activeElement).toBe(parts.trigger.element))
    })

    it('not when focusReturn is off', async () => {
      const parts = setup(popoverPreset, { overrides: { focusReturn: false } })
      await openByPress(parts)
      escape()
      await new Promise((resolve) => setTimeout(resolve, 20))
      expect(document.activeElement).not.toBe(parts.trigger.element)
    })
  })

  it('closes a nested popup before its parent on Escape', async () => {
    const parent = setup()
    await openByPress(parent)
    const child = setup()
    parent.popup.element.append(child.trigger.element)
    await openByPress(child)
    expect(getLayers(document)).toHaveLength(2)

    escape()
    expect(child.instance.state.open).toBe(false)
    expect(parent.instance.state.open).toBe(true)
    expect(getLayers(document)).toHaveLength(1)

    escape()
    expect(parent.instance.state.open).toBe(false)
    expect(getLayers(document)).toHaveLength(0)
  })

  it("keeps the parent open on a press inside a nested popup's portaled element", async () => {
    const parent = setup()
    await openByPress(parent)
    const child = setup()
    parent.popup.element.append(child.trigger.element)
    await openByPress(child)
    ;(child.popup.element.querySelector('[data-inside]') as HTMLElement).click()
    expect(parent.instance.state.open).toBe(true)
    outsideButton().click()
    expect(parent.instance.state.open).toBe(false)
  })

  it('marks the outside and locks the scroll for a modal preset, and releases both on close', async () => {
    const main = document.createElement('main')
    document.body.append(main)
    const parts = setup(dialogPreset)
    const animations = controlAnimations(parts.popup.element, () =>
      ['opening', 'closing'].includes(parts.instance.api.popup.status),
    )
    parts.trigger.element.focus()
    parts.trigger.element.click()
    await animations.settle()
    await vi.waitFor(() => expect(parts.instance.api.popup.status).toBe('open'))
    expect(main.getAttribute('aria-hidden')).toBe('true')
    await vi.waitFor(() => expect(scrollLocked()).toBe(true))

    parts.instance.api.popup.setOpen(false)
    expect(parts.instance.api.popup.status).toBe('closing')
    expect(main.hasAttribute('aria-hidden')).toBe(false)
    await new Promise((resolve) => setTimeout(resolve, 5))
    expect(scrollLocked()).toBe(true)

    await animations.settle()
    await vi.waitFor(() => expect(parts.instance.api.popup.status).toBe('closed'))
    await vi.waitFor(() => expect(scrollLocked()).toBe(false))
  })

  describe('Tab modes', () => {
    it('trap: the guards send focus back inside', async () => {
      const parts = setup(dialogPreset)
      parts.popup.element.innerHTML = '<button data-inside>First</button><button>Last</button>'
      await openByPress(parts)
      const [first, last] = parts.popup.element.querySelectorAll('button')
      const before = parts.popup.element.previousElementSibling as HTMLElement
      const after = parts.popup.element.nextElementSibling as HTMLElement
      expect(before.hasAttribute('data-base-ui-focus-guard')).toBe(true)
      after.focus()
      expect(document.activeElement).toBe(first)
      before.focus()
      expect(document.activeElement).toBe(last)
      expect(parts.instance.state.open).toBe(true)
    })

    it('close: focus leaving closes it, and focus stays where it went', async () => {
      const parts = setup(popoverPreset)
      await openByPress(parts)
      const outside = outsideButton()
      outside.focus()
      await vi.waitFor(() => expect(parts.instance.state.open).toBe(false))
      await new Promise((resolve) => setTimeout(resolve, 20))
      expect(document.activeElement).toBe(outside)
    })

    it('flow: focus leaving keeps it open', async () => {
      const parts = setup(popoverPreset, { overrides: { tab: 'flow', closeOnBlur: false } })
      await openByPress(parts)
      outsideButton().focus()
      await new Promise((resolve) => setTimeout(resolve, 20))
      expect(parts.instance.state.open).toBe(true)
    })

    it('native: no focus moves and no guards', async () => {
      const parts = setup(popoverPreset, {
        overrides: { tab: 'native', focusOnOpen: false, focusReturn: false, closeOnBlur: false },
      })
      parts.trigger.element.focus()
      parts.trigger.element.click()
      await new Promise((resolve) => setTimeout(resolve, 20))
      expect(document.activeElement).toBe(parts.trigger.element)
      expect(parts.popup.element.previousElementSibling).not.toHaveProperty(
        'dataset.baseUiFocusGuard',
      )
      expect(document.querySelector('[data-base-ui-focus-guard]')).toBe(null)
    })
  })

  describe('pending', () => {
    const deferred = () => {
      const d = { resolve: () => {}, reject: () => {} }
      const promise = new Promise<void>((resolve, reject) => {
        d.resolve = resolve
        d.reject = reject
      })
      return { ...d, promise }
    }

    it('opens when the action resolves', async () => {
      const parts = setup()
      const action = deferred()
      parts.instance.api.popup.setOpen(true, undefined, () => action.promise)
      expect(parts.instance.api.popup.status).toBe('pending')
      expect(parts.popup.element.isConnected).toBe(false)
      action.resolve()
      await vi.waitFor(() => expect(parts.instance.state.open).toBe(true))
      expect(parts.popup.element.isConnected).toBe(true)
    })

    it('stays closed when the action rejects', async () => {
      const parts = setup()
      const action = deferred()
      parts.instance.api.popup.setOpen(true, undefined, () => action.promise)
      action.reject()
      await vi.waitFor(() => expect(parts.instance.api.popup.status).toBe('closed'))
      expect(parts.instance.state.open).toBe(false)
    })

    it('a close while pending aborts the open', async () => {
      const parts = setup()
      const action = deferred()
      parts.instance.api.popup.setOpen(true, undefined, () => action.promise)
      parts.instance.api.popup.setOpen(false)
      expect(parts.instance.api.popup.status).toBe('closed')
      action.resolve()
      await new Promise((resolve) => setTimeout(resolve, 5))
      expect(parts.instance.state.open).toBe(false)
    })
  })

  it.skipIf(isJSDOM)('places the popup through the position getter while open', async () => {
    const position = { side: 'bottom' as 'bottom' | 'top' }
    const primitive = definePopupPrimitive(k.kernel, popoverPreset)
    const instance = k.kernel.createInstance(primitive, { host: k.testHost.host() })
    const parts = mountPopup(instance, { bindOptions: { position: () => position } })
    cleanups.push(() => {
      parts.popup.unmount()
      parts.trigger.unmount()
      instance.destroy()
    })
    Object.assign(parts.trigger.element.style, {
      position: 'absolute',
      top: '200px',
      left: '50px',
    })
    Object.assign(parts.popup.element.style, { width: '40px', height: '30px' })
    parts.trigger.element.click()
    const trigger = parts.trigger.element.getBoundingClientRect()
    await vi.waitFor(() =>
      expect(parts.popup.element.getBoundingClientRect().top).toBeCloseTo(trigger.bottom, 0),
    )
    position.side = 'top'
    instance.api.popup.reposition()
    await vi.waitFor(() =>
      expect(parts.popup.element.getBoundingClientRect().bottom).toBeCloseTo(trigger.top, 0),
    )
  })

  describe('asleep until first used', () => {
    it('100 closed popups add no document listener and no subscription before the first open', () => {
      const added = { count: 0 }
      for (const target of [document, window]) {
        const original = target.addEventListener.bind(target)
        vi.spyOn(target, 'addEventListener').mockImplementation((...args) => {
          added.count += 1
          return original(...(args as Parameters<typeof original>))
        })
      }
      const primitive = definePopupPrimitive(k.kernel, popoverPreset)
      const before = k.stats.subscriptions
      const all = Array.from({ length: 100 }, () => {
        const instance = k.kernel.createInstance(primitive, { host: k.testHost.host() })
        const parts = mountPopup(instance)
        cleanups.push(() => {
          parts.popup.unmount()
          parts.trigger.unmount()
          instance.destroy()
        })
        return { instance, ...parts }
      })
      expect(added.count).toBe(0)
      expect(k.stats.subscriptions - before).toBe(0)
      expect(all.every(({ instance }) => !instance.awake)).toBe(true)

      all[0].trigger.element.click()
      expect(all[0].instance.state.open).toBe(true)
      expect(added.count).toBeGreaterThan(0)
      expect(all.slice(1).every(({ instance }) => !instance.awake)).toBe(true)
    })
  })

  it('starts awake and open with defaultOpen', async () => {
    const primitive = definePopupPrimitive(k.kernel, popoverPreset)
    const instance = k.kernel.createInstance(primitive, {
      host: k.testHost.host(),
      options: { defaultOpen: true },
    })
    const parts = mountPopup(instance)
    cleanups.push(() => {
      parts.popup.unmount()
      parts.trigger.unmount()
      instance.destroy()
    })
    expect(instance.awake).toBe(true)
    expect(parts.popup.element.isConnected).toBe(true)
    await vi.waitFor(() => expect(instance.api.popup.status).toBe('open'))
    expect(getLayers(document)).toHaveLength(1)
  })

  describe("a component's own store, modules and wait", () => {
    const setup = (create: (config: PopupConfig) => ReturnType<typeof createPopup>) => {
      const primitive = definePopupPrimitive(k.kernel, popoverPreset, { create })
      const instance = k.kernel.createInstance(primitive, { host: k.testHost.host() })
      const parts = mountPopup(instance)
      cleanups.push(() => {
        parts.popup.unmount()
        parts.trigger.unmount()
        instance.destroy()
      })
      return { instance, ...parts }
    }

    it("runs the modules given in place of the preset's, over the store given", () => {
      const store: PopupInteractionStore = {
        context: {
          ...createPopupStoreContext(),
          positioning: undefined,
          insideReactTree: false,
          openEvent: undefined,
        },
        select: () => false as never,
        setOpen() {},
      }
      const changes = vi.fn()
      store.context.events.on('openchange', changes)
      const seen: PopupInteractionStore[] = []
      const probe: PopupFeature = {
        name: 'probe',
        setup(context) {
          seen.push(context.store)
          return {}
        },
      }
      const parts = setup((config) => createPopup({ ...config, store, features: [probe] }))
      parts.trigger.element.click()
      expect(seen).toEqual([store])
      expect(changes).toHaveBeenCalledTimes(1)
      expect(store.context.triggerElements.hasElement(parts.trigger.element)).toBe(true)
      outsideButton().click()
      expect(parts.instance.state.open).toBe(true)
    })

    it("settles the close through the host's wait, in place of the animations", () => {
      const settles: { done(): void; opening: boolean }[] = []
      const parts = setup((config) =>
        createPopup({
          ...config,
          host: {
            ...config.host,
            wait(done, opening) {
              settles.push({ done, opening })
              return () => {}
            },
          },
        }),
      )
      controlAnimations(parts.popup.element)
      parts.trigger.element.click()
      parts.trigger.element.click()
      expect(settles.map((settle) => settle.opening)).toEqual([true, false])
      expect(parts.instance.api.popup.status).toBe('closing')
      expect(parts.instance.state.mounted).toBe(true)
      settles[1].done()
      expect(parts.instance.api.popup.status).toBe('closed')
      expect(parts.instance.state.mounted).toBe(false)
    })
  })

  describe('presets are public and typed', () => {
    it('opens a popup on a preset defined outside dom from its features', async () => {
      const sheetPreset = definePopupPreset({
        name: 'sheet',
        modal: true,
        tab: 'trap',
        outsidePress: 'intentional',
        focusOnOpen: true,
        focusReturn: true,
        hover: false,
        closeOnBlur: false,
        escapeKey: true,
        features: [dismissFeature, focusFeature, scrollLockFeature],
      })
      const primitive = definePopupPrimitive(k.kernel, sheetPreset)
      const instance = k.kernel.createInstance(primitive, { host: k.testHost.host() })
      const parts = mountPopup(instance)
      cleanups.push(() => {
        parts.popup.unmount()
        parts.trigger.unmount()
        instance.destroy()
      })
      parts.trigger.element.click()
      expect(parts.popup.element.isConnected).toBe(true)
      await vi.waitFor(() =>
        expect(document.activeElement).toBe(parts.popup.element.querySelector('[data-inside]')),
      )
    })

    it.each([
      { name: "tab 'trap' with closeOnBlur", fields: { tab: 'trap', closeOnBlur: true } },
      { name: "tab 'close' without closeOnBlur", fields: { tab: 'close', closeOnBlur: false } },
      { name: "tab 'native' with focusOnOpen", fields: { tab: 'native', closeOnBlur: false } },
      {
        name: "modal 'trap-focus' without the trap",
        fields: { modal: 'trap-focus', tab: 'close' },
      },
      { name: 'modal without the scroll lock', fields: { modal: true, features: [focusFeature] } },
    ])('throws in development on $name', ({ fields }) => {
      expect(() =>
        definePopupPreset({ ...dialogPreset, name: 'bad', ...(fields as object) }),
      ).toThrow(/Base UI: popup preset "bad"/)
    })

    it('throws on a contradicting override beside the preset', () => {
      const primitive = definePopupPrimitive(k.kernel, popoverPreset, {
        overrides: { tab: 'trap' },
      })
      const instance = k.kernel.createInstance(primitive, { host: k.testHost.host() })
      cleanups.push(() => instance.destroy())
      expect(() => instance.api).toThrow(/tab: 'trap'/)
    })
  })
})

type OpenEvent = 'OPEN' | 'CLOSE' | 'ACTION' | 'RESOLVE' | 'REJECT' | 'SETTLED'

const EDGES: { from: OpenStatus; event: OpenEvent; to: OpenStatus }[] = [
  { from: 'closed', event: 'OPEN', to: 'opening' },
  { from: 'closed', event: 'ACTION', to: 'pending' },
  { from: 'pending', event: 'RESOLVE', to: 'opening' },
  { from: 'pending', event: 'REJECT', to: 'closed' },
  { from: 'pending', event: 'CLOSE', to: 'closed' },
  { from: 'opening', event: 'SETTLED', to: 'open' },
  { from: 'opening', event: 'CLOSE', to: 'closing' },
  { from: 'open', event: 'CLOSE', to: 'closing' },
  { from: 'closing', event: 'SETTLED', to: 'closed' },
  { from: 'closing', event: 'OPEN', to: 'opening' },
]

/**
 * Every transition of the open path (I6). Each edge into `closed` must return focus, release
 * `inert` (the outside's `aria-hidden`) and pop the layer.
 */
describe('the open path, edge by edge', () => {
  let k: Awaited<ReturnType<typeof loadKernel>>
  const cleanups: (() => void)[] = []
  beforeAll(async () => {
    k = await loadKernel()
  })
  afterEach(async () => {
    for (const cleanup of cleanups.splice(0).reverse()) cleanup()
    document.body.innerHTML = ''
    await new Promise((resolve) => setTimeout(resolve, 5))
  })

  const setup = () => {
    const main = document.createElement('main')
    main.innerHTML = '<button>Outside</button>'
    document.body.append(main)
    const primitive = definePopupPrimitive(k.kernel, dialogPreset)
    const instance = k.kernel.createInstance(primitive, { host: k.testHost.host() })
    const parts = mountPopup(instance)
    const animations = controlAnimations(parts.popup.element, () =>
      ['opening', 'closing'].includes(instance.api.popup.status),
    )
    const action = { resolve: () => {}, reject: () => {} }
    const popup = () => instance.api.popup
    const status = (expected: OpenStatus) => vi.waitFor(() => expect(popup().status).toBe(expected))
    cleanups.push(() => {
      parts.popup.unmount()
      parts.trigger.unmount()
      instance.destroy()
    })
    parts.trigger.element.focus()

    const reach = async (state: OpenStatus) => {
      if (state === 'closed') {
        return
      }
      if (state === 'pending') {
        popup().setOpen(
          true,
          undefined,
          () =>
            new Promise<void>((resolve, reject) => {
              Object.assign(action, { resolve, reject })
            }),
        )
        return status('pending')
      }
      parts.trigger.element.click()
      await status('opening')
      if (state === 'opening') {
        return
      }
      await animations.settle()
      await status('open')
      await vi.waitFor(() =>
        expect(document.activeElement).toBe(parts.popup.element.querySelector('[data-inside]')),
      )
      expect(main.getAttribute('aria-hidden')).toBe('true')
      if (state === 'open') {
        return
      }
      popup().setOpen(false)
      await status('closing')
    }

    const fire: Record<OpenEvent, () => unknown> = {
      OPEN: () => popup().setOpen(true),
      CLOSE: () => popup().setOpen(false),
      ACTION: () => popup().setOpen(true, undefined, () => new Promise(() => {})),
      RESOLVE: () => action.resolve(),
      REJECT: () => action.reject(),
      SETTLED: () => animations.settle(),
    }

    return { main, parts, reach, fire, status }
  }

  it.each(EDGES)('$from --$event--> $to', async ({ from, event, to }) => {
    const { main, parts, reach, fire, status } = setup()
    await reach(from)
    await fire[event]()
    await status(to)
    if (to === 'closed') {
      await vi.waitFor(() => expect(document.activeElement).toBe(parts.trigger.element))
      expect(main.hasAttribute('aria-hidden')).toBe(false)
      expect(getLayers(document)).toHaveLength(0)
      expect(parts.popup.element.isConnected).toBe(false)
    } else if (to === 'opening' || to === 'open') {
      expect(getLayers(document)).toHaveLength(1)
    }
  })
})

describe('one layer stack across two copies of dom', () => {
  // Browser mode keeps one instance of a module across `vi.resetModules()`.
  it.runIf(isJSDOM)(
    'nests a popup of each copy, and Escape closes the inner one first',
    async () => {
      const { loadKernel: load } = await import('../../../ui-core/test/primitive/kernel')
      const k = await load()
      vi.resetModules()
      const copyA = await import('../../src/popups/popup')
      const presetsA = await import('../../src/popups/popup-presets')
      vi.resetModules()
      const copyB = await import('../../src/popups/popup')
      const presetsB = await import('../../src/popups/popup-presets')
      expect(copyA.createPopup).not.toBe(copyB.createPopup)

      const a = k.kernel.createInstance(
        definePopupPrimitive(k.kernel, presetsA.popoverPreset, { create: copyA.createPopup }),
        { host: k.testHost.host() },
      )
      const b = k.kernel.createInstance(
        definePopupPrimitive(k.kernel, presetsB.popoverPreset, { create: copyB.createPopup }),
        { host: k.testHost.host() },
      )
      const partsA = mountPopup(a)
      const partsB = mountPopup(b)
      partsA.trigger.element.click()
      partsA.popup.element.append(partsB.trigger.element)
      partsB.trigger.element.click()
      expect(b.state.open).toBe(true)

      escape()
      expect(b.state.open).toBe(false)
      expect(a.state.open).toBe(true)
      escape()
      expect(a.state.open).toBe(false)

      for (const parts of [partsB, partsA]) {
        parts.popup.unmount()
        parts.trigger.unmount()
      }
      a.destroy()
      b.destroy()
      document.body.innerHTML = ''
    },
  )
})
