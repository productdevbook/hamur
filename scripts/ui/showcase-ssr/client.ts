/**
 * The browser side of the check: hydrates the server-rendered example in `.host` with the
 * framework's hydration entry, then sets `window.showcaseHydration`. `kept` says the first element the
 * server rendered is still in place, so the example was hydrated and not rendered again.
 * A mismatch is what each framework logs (React's recoverable errors are logged here).
 */
import { loadExample } from './examples.ts'
import type { Framework } from './examples.ts'

declare global {
  interface Window {
    showcaseHydration?: { done: boolean; kept: boolean; error?: string }
  }
}

const host = document.querySelector<HTMLElement>('.host')!
const framework = host.dataset.framework as Framework
const component = host.dataset.component!
/** The example's first element, inside `app-root` for Angular. */
const firstElement = () =>
  (framework === 'angular' ? host.querySelector('app-root') : host)?.firstElementChild ?? null

async function hydrateExample() {
  const before = firstElement()
  if (!before) throw new Error('the server rendered nothing')
  switch (framework) {
    case 'react': {
      const [React, { hydrateRoot }, Example] = await Promise.all([
        import('react'),
        import('react-dom/client'),
        loadExample(framework, component),
      ])
      // Renders no element of its own; its effect runs once the hydrating render is committed.
      await new Promise<void>((done) => {
        function Hydrated({ children }: { children: React.ReactNode }) {
          React.useEffect(() => done(), [])
          return children
        }
        hydrateRoot(host, React.createElement(Hydrated, null, React.createElement(Example)), {
          onRecoverableError(error, info) {
            console.error(
              `React recoverable error: ${(error as Error)?.message ?? error}${info.componentStack ?? ''}`,
            )
          },
        })
      })
      break
    }
    case 'vue': {
      const [{ createSSRApp, nextTick }, Example] = await Promise.all([
        import('vue'),
        loadExample(framework, component),
      ])
      createSSRApp(Example).mount(host)
      await nextTick()
      break
    }
    case 'svelte': {
      const [{ flushSync, hydrate }, Example] = await Promise.all([
        import('svelte'),
        loadExample(framework, component),
      ])
      hydrate(Example, { target: host })
      flushSync()
      break
    }
    case 'solid': {
      const [{ flush }, { createComponent, hydrate }, Example] = await Promise.all([
        import('solid-js'),
        import('@solidjs/web'),
        loadExample(framework, component),
      ])
      hydrate(() => createComponent(Example, {}), host)
      flush()
      break
    }
    case 'angular': {
      // The examples are compiled just in time, so the compiler loads before the framework.
      await import('@angular/compiler')
      const [core, browser, { angularRoot }, Example] = await Promise.all([
        import('@angular/core'),
        import('@angular/platform-browser'),
        import('./angular-root.ts'),
        loadExample(framework, component),
      ])
      const app = await browser.bootstrapApplication(angularRoot(Example), {
        providers: [core.provideZonelessChangeDetection(), browser.provideClientHydration()],
      })
      await app.whenStable()
      break
    }
  }
  return firstElement() === before
}

hydrateExample().then(
  (kept) => {
    window.showcaseHydration = { done: true, kept }
  },
  (error: unknown) => {
    console.error(`hydration failed: ${(error as Error)?.stack ?? error}`)
    window.showcaseHydration = { done: true, kept: false, error: String(error) }
  },
)
