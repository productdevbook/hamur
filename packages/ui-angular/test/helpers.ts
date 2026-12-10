import { createComponent, provideZonelessChangeDetection } from '@angular/core'
import type { ApplicationRef, Type } from '@angular/core'
import { createApplication } from '@angular/platform-browser'
import { configure, fireEvent as domFireEvent, waitFor as domWaitFor } from '@testing-library/dom'
import userEvent from '@testing-library/user-event'
import { afterEach, vi } from 'vitest'
import '@testing-library/jest-dom/vitest'

export { screen } from '@testing-library/dom'

export const isJSDOM = /jsdom/.test(window.navigator.userAgent)

;(globalThis as { BASE_UI_ANIMATIONS_DISABLED?: boolean }).BASE_UI_ANIMATIONS_DISABLED = true

if (isJSDOM) {
  const frames = new Map<number, ReturnType<typeof setTimeout>>()
  let lastFrame = 0
  globalThis.requestAnimationFrame = (callback) => {
    lastFrame += 1
    const id = lastFrame
    frames.set(
      id,
      setTimeout(() => {
        frames.delete(id)
        callback(0)
      }, 0),
    )
    return id
  }
  globalThis.cancelAnimationFrame = (id) => {
    clearTimeout(frames.get(id))
    frames.delete(id)
  }
}

interface Mounted {
  app: ApplicationRef
  destroy(): void
}

const mounted = new Set<Mounted>()
let current: Mounted | null = null

/** Switches that tests flip for themselves; reset after every test. */
export const harness = { skipFrameWait: false, skipMacrotaskWait: false }

afterEach(() => {
  harness.skipFrameWait = false
  harness.skipMacrotaskWait = false
  ;(globalThis as { BASE_UI_ANIMATIONS_DISABLED?: boolean }).BASE_UI_ANIMATIONS_DISABLED = true
  vi.resetAllMocks()
  for (const item of mounted) {
    item.destroy()
  }
  mounted.clear()
  current = null
})

/** Runs change detection and effects, then lets promise callbacks and a macrotask run. */
export async function flush() {
  for (let i = 0; i < 3; i += 1) {
    current?.app.tick()
    await Promise.resolve()
  }
}

configure({
  asyncWrapper: async (callback) => {
    const result = await callback()
    await flush()
    if (!vi.isFakeTimers() && !harness.skipMacrotaskWait) {
      await new Promise((resolve) => {
        setTimeout(resolve, 0)
      })
      // Mirrors the Vue and Svelte helpers: a press that opens a popup on the next frame has opened.
      if (!isJSDOM && !harness.skipFrameWait) {
        await new Promise((resolve) => {
          requestAnimationFrame(resolve)
          setTimeout(resolve, 40)
        })
      }
    }
    return result
  },
})

export const waitFor: typeof domWaitFor = async (callback, options) => {
  const result = await domWaitFor(async () => {
    await flush()
    return callback()
  }, options)
  if (!vi.isFakeTimers()) {
    await new Promise((resolve) => {
      setTimeout(resolve, 0)
    })
  }
  return result
}

export async function act(callback: () => unknown) {
  await callback()
  await flush()
}

export const fireEvent = new Proxy(
  async (element: Element | Window | Document, event: Event) => {
    const result = domFireEvent(element as Element, event)
    await flush()
    return result
  },
  {
    get(target, property, receiver) {
      if (property in target) {
        return Reflect.get(target, property, receiver)
      }
      const fire = (domFireEvent as any)[property]
      if (typeof fire !== 'function') {
        return fire
      }
      return async (...args: unknown[]) => {
        const result = fire(...args)
        await flush()
        return result
      }
    },
  },
) as typeof domFireEvent &
  ((element: Element | Window | Document, event: Event) => Promise<boolean>)

export function randomStringValue() {
  return Math.random().toString(36).slice(2)
}

export interface RenderResult<T> {
  container: HTMLElement
  component: T
  app: ApplicationRef
  user: ReturnType<typeof userEvent.setup>
  unmount(): void
  flush(): Promise<void>
}

/** Registers an application so `flush` ticks it and it is destroyed after the test. */
export function track(app: ApplicationRef, destroy: () => void) {
  const item = { app, destroy }
  mounted.add(item)
  current = item
  return item
}

/** Destroys an application `track` registered, before the end of the test. */
export function untrack(item: Mounted) {
  mounted.delete(item)
  if (current === item) {
    current = [...mounted].at(-1) ?? null
  }
  item.destroy()
}

/** Mounts a standalone component zoneless in the document. */
export async function render<T>(component: Type<T>): Promise<RenderResult<T>> {
  const app = await createApplication({ providers: [provideZonelessChangeDetection()] })
  const container = document.createElement('div')
  document.body.append(container)
  const ref = createComponent(component, {
    environmentInjector: app.injector,
    hostElement: container,
  })
  app.attachView(ref.hostView)
  track(app, () => {
    ref.destroy()
    app.destroy()
    container.remove()
  })
  await flush()
  return {
    container,
    component: ref.instance,
    app,
    user: userEvent.setup(),
    unmount() {
      ref.destroy()
    },
    flush,
  }
}

/** Types a state callback for a part whose state type is not exposed: the callback gets `unknown`. */
export function withState<State, Result>(callback: (state: State) => Result) {
  return (state: unknown): Result => callback(state as State)
}

type BaseUIEvent = Event & { preventBaseUIHandler?: () => void }

export function preventBaseUIHandler(event: Event) {
  ;(event as BaseUIEvent).preventBaseUIHandler?.()
}

export function typeofPreventBaseUIHandler(event: Event) {
  return typeof (event as BaseUIEvent).preventBaseUIHandler
}
