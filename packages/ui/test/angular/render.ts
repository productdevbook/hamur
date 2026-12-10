import { createComponent, provideZonelessChangeDetection } from '@angular/core'
import type { ApplicationRef, Type } from '@angular/core'
import { createApplication } from '@angular/platform-browser'

const mounted: Array<() => void> = []
let current: ApplicationRef | undefined

/** Runs change detection and effects, then lets promise callbacks run. */
export async function flush() {
  for (let i = 0; i < 3; i += 1) {
    current?.tick()
    await Promise.resolve()
  }
}

/**
 * Mounts a standalone component zoneless into a fresh element of `document.body`, as an app
 * bootstrapped with `provideZonelessChangeDetection()` does; `unmountAll` destroys every mount.
 */
export async function render<T>(component: Type<T>) {
  const app = await createApplication({ providers: [provideZonelessChangeDetection()] })
  const host = document.body.appendChild(document.createElement('div'))
  const ref = createComponent(component, { environmentInjector: app.injector, hostElement: host })
  app.attachView(ref.hostView)
  current = app
  mounted.push(() => {
    ref.destroy()
    app.destroy()
    host.remove()
  })
  await flush()
  return { host, component: ref.instance, app }
}

export function unmountAll() {
  while (mounted.length > 0) {
    mounted.pop()!()
  }
  current = undefined
  document.body.replaceChildren()
}
