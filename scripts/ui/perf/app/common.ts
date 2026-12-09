/**
 * Framework-independent measurement code. Each framework entry supplies an `Adapter` that mounts
 * one of the fixtures (1000 Switches, or a component with an open state, see `popups.ts`);
 * everything that is timed is measured here, from DOM facts only, so the columns are measured by
 * the same code.
 */
import { POPUPS, type Kind, type PopupKind } from './popups'

export type { Kind, PopupKind }

export interface Adapter {
  name: string
  /** Renders the fixture and flushes synchronously, so the DOM is committed when it returns. */
  mount(kind: Kind, n: number): void | Promise<void>
  unmount(): void | Promise<void>
}

const frame = () =>
  new Promise<void>((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)))
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

/** Resolves (with the time) the first moment the predicate holds after a DOM mutation. */
function until(predicate: () => boolean, timeout = 5000): Promise<number> {
  return new Promise((resolve, reject) => {
    if (predicate()) {
      resolve(performance.now())
      return
    }
    const timer = setTimeout(() => {
      observer.disconnect()
      reject(new Error('timed out waiting for the DOM'))
    }, timeout)
    const observer = new MutationObserver(() => {
      if (predicate()) {
        observer.disconnect()
        clearTimeout(timer)
        resolve(performance.now())
      }
    })
    observer.observe(document, { subtree: true, childList: true, attributes: true })
  })
}

const count = (selector: string) => document.querySelectorAll(selector).length
const key = (name: string, init: KeyboardEventInit = {}) =>
  new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, ...init })

/** Opens a popup the way its spec says: a click, a mouse entering the trigger, or a right click. */
function gesture(trigger: HTMLElement, kind: PopupKind) {
  const { open } = POPUPS[kind]
  if (open === 'click') {
    trigger.click()
    return
  }
  const rect = trigger.getBoundingClientRect()
  const at = { clientX: rect.left + 2, clientY: rect.top + 2, bubbles: true, cancelable: true }
  if (open === 'contextmenu') {
    trigger.dispatchEvent(new MouseEvent('contextmenu', { ...at, button: 2, buttons: 2 }))
    return
  }
  const pointer = { ...at, pointerType: 'mouse', isPrimary: true, pointerId: 1 }
  trigger.dispatchEvent(new PointerEvent('pointerover', pointer))
  trigger.dispatchEvent(new PointerEvent('pointerenter', { ...pointer, bubbles: false }))
  trigger.dispatchEvent(new MouseEvent('mouseover', at))
  trigger.dispatchEvent(new MouseEvent('mouseenter', { ...at, bubbles: false }))
  trigger.dispatchEvent(new PointerEvent('pointermove', pointer))
  trigger.dispatchEvent(new MouseEvent('mousemove', at))
}

export function install(adapter: Adapter) {
  async function mountOnly(kind: Kind, n: number) {
    await adapter.mount(kind, n)
    if (kind === 'switches' && count('[role=switch]') !== n) {
      throw new Error(`${adapter.name}: expected ${n} switches, found ${count('[role=switch]')}`)
    }
  }

  const trigger = () => {
    const element = document.querySelector<HTMLElement>('[data-bench-trigger]')
    if (!element) throw new Error(`${adapter.name}: no [data-bench-trigger]`)
    return element
  }

  async function open(kind: PopupKind, n: number) {
    const { popup, item } = POPUPS[kind]
    // Start just after a frame, so every column gets the same time to the next one: after a fixed
    // sleep the gesture landed at the same point before a frame each cycle, and an open longer
    // than what was left of it waited a whole frame more.
    await frame()
    const target = trigger()
    const t0 = performance.now()
    gesture(target, kind)
    const t1 = await until(() => count(item) >= n && !!document.querySelector(popup))
    await frame()
    return { open: t1 - t0, openFrame: performance.now() - t0 }
  }

  async function close(kind: PopupKind) {
    const { popup, close: how } = POPUPS[kind]
    await frame()
    const target = how === 'click' ? trigger() : (document.activeElement ?? document.body)
    const t0 = performance.now()
    if (how === 'click') target.click()
    else target.dispatchEvent(key('Escape'))
    const t1 = await until(() => !document.querySelector(popup))
    await frame()
    return { close: t1 - t0, closeFrame: performance.now() - t0 }
  }

  const perf = {
    name: adapter.name,

    async mountSwitches(n: number) {
      const t0 = performance.now()
      await mountOnly('switches', n)
      const commit = performance.now() - t0
      await frame()
      const frameTime = performance.now() - t0
      await adapter.unmount()
      return { commit, frame: frameTime }
    },

    async openClose(kind: PopupKind, n: number, cycles: number) {
      await mountOnly(kind, n)
      const out: Record<string, number>[] = []
      for (let i = 0; i < cycles; i++) {
        const o = await open(kind, n)
        await sleep(30)
        const c = await close(kind)
        out.push({ ...o, ...c })
        await sleep(30)
      }
      await adapter.unmount()
      return out
    },

    /**
     * Each sample is `batch` ArrowDown presses in one timing, in ms per press: a press alone is
     * about 1 ms and the clock steps 0.1 ms, so a single press is quantized. The presses back up
     * (untimed) leave the highlight one item lower each sample, so `samples` stays well under `n`.
     */
    async navigate(n: number, samples: number, batch: number) {
      await mountOnly('menu', n)
      await open('menu', n)
      await sleep(100)
      const press = async (name: string) => {
        const previous = document.querySelector('[data-highlighted]')
        const target = document.activeElement ?? document.body
        target.dispatchEvent(key(name))
        await until(() => document.querySelector('[data-highlighted]') !== previous)
      }
      const out: number[] = []
      for (let i = 0; i < samples; i++) {
        const t0 = performance.now()
        for (let j = 0; j < batch; j++) await press('ArrowDown')
        out.push((performance.now() - t0) / batch)
        await frame()
        for (let j = 0; j < batch - 1; j++) await press('ArrowUp')
        await frame()
      }
      await close('menu')
      await adapter.unmount()
      return out
    },

    async toggle(n: number, toggles: number) {
      await mountOnly('switches', n)
      await frame()
      const switches = document.querySelectorAll<HTMLElement>('[role=switch]')
      const out: { commit: number; frame: number; mutations: number; mutatedElements: number }[] =
        []
      for (let i = 0; i < toggles; i++) {
        const target = switches[Math.floor(n / 2) + i]
        const before = target.getAttribute('data-checked')
        const targets = new Set<Node>()
        let mutations = 0
        const observer = new MutationObserver((records) => {
          for (const record of records) {
            mutations++
            targets.add(record.target)
          }
        })
        observer.observe(document.body, {
          subtree: true,
          childList: true,
          attributes: true,
          characterData: true,
        })
        const t0 = performance.now()
        target.click()
        const t1 = await until(() => target.getAttribute('data-checked') !== before)
        await frame()
        await sleep(20)
        // Records still queued are delivered by takeRecords.
        for (const record of observer.takeRecords()) {
          mutations++
          targets.add(record.target)
        }
        observer.disconnect()
        out.push({
          commit: t1 - t0,
          frame: performance.now() - t0,
          mutations,
          mutatedElements: targets.size,
        })
        await sleep(20)
      }
      await adapter.unmount()
      return out
    },

    /**
     * DOM mutation records of one open and of one close, after a warm-up cycle. Counted on their
     * own, outside the timed cycles: an observer of the whole document would slow those down.
     */
    async mutations(kind: PopupKind, n: number) {
      await mountOnly(kind, n)
      await open(kind, n)
      await sleep(30)
      await close(kind)
      await sleep(30)
      const count = async (step: () => Promise<unknown>) => {
        let records = 0
        const observer = new MutationObserver((list) => {
          records += list.length
        })
        observer.observe(document, {
          subtree: true,
          childList: true,
          attributes: true,
          characterData: true,
        })
        await step()
        await sleep(50)
        records += observer.takeRecords().length
        observer.disconnect()
        return records
      }
      const openMutations = await count(() => open(kind, n))
      const closeMutations = await count(() => close(kind))
      await adapter.unmount()
      return { openMutations, closeMutations }
    },

    // Steps for the memory runs, which the driver interleaves with forced garbage collection.
    mountOnly,
    open,
    close,
    async cycles(kind: PopupKind, n: number, cycles: number) {
      for (let i = 0; i < cycles; i++) {
        await open(kind, n)
        await sleep(30)
        await close(kind)
        await sleep(30)
      }
    },
    unmount: () => adapter.unmount(),
  }

  ;(window as any).__perf = perf
  ;(window as any).__ready = true
}
