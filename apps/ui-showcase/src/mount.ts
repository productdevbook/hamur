/**
 * One mount function per framework. Each takes an element and a component and returns a cleanup.
 * Each loads its own runtime when first used, so a page with one React switch loads only React.
 */
export type Framework = 'react' | 'vue' | 'svelte' | 'angular' | 'solid'
export type Cleanup = () => void

const react = () => Promise.all([import('react'), import('react-dom/client')])
const solid = () => Promise.all([import('solid-js'), import('@solidjs/web')])
async function angular() {
  // The examples are compiled just in time, so the compiler loads before the framework.
  await import('@angular/compiler')
  const [core, browser] = await Promise.all([
    import('@angular/core'),
    import('@angular/platform-browser'),
  ])
  const app = await browser.createApplication({
    providers: [core.provideZonelessChangeDetection()],
  })
  return { core, app }
}

/** Loads a framework's runtime (the same chunks its mounter uses), so loading can report it. */
export const preloadRuntime = (framework: Framework): Promise<unknown> =>
  framework === 'react'
    ? react()
    : framework === 'vue'
      ? import('vue')
      : framework === 'svelte'
        ? Promise.all([import('svelte'), import('./mount-svelte.svelte')])
        : framework === 'solid'
          ? solid()
          : import('@angular/compiler').then(() =>
              Promise.all([import('@angular/core'), import('@angular/platform-browser')]),
            )

export const mounters: Record<
  Framework,
  (element: HTMLElement, component: any) => Promise<Cleanup>
> = {
  async react(element, Component) {
    const [React, { createRoot }] = await react()
    const root = createRoot(element)
    root.render(React.createElement(Component))
    return () => root.unmount()
  },
  async vue(element, Component) {
    const { createApp } = await import('vue')
    const app = createApp(Component)
    app.mount(element)
    return () => app.unmount()
  },
  async svelte(element, Component) {
    const { mount, unmount } = await import('svelte')
    const instance = mount(Component, { target: element })
    return () => void unmount(instance)
  },
  async angular(element, Component) {
    const { core, app } = await angular()
    const ref = core.createComponent(Component, {
      environmentInjector: app.injector,
      hostElement: element,
    })
    app.attachView(ref.hostView)
    app.tick()
    return () => {
      ref.destroy()
      app.destroy()
    }
  },
  async solid(element, Component) {
    const [, { createComponent, render }] = await solid()
    return render(() => createComponent(Component, {}), element)
  },
}

/** The props of a compare example: a controlled `open` and the element its popup renders into. */
export interface CompareProps {
  open: boolean
  container: HTMLElement
}
export type OpenChange = (open: boolean, details: { reason: string; event?: Event }) => void
export interface Controlled {
  setOpen(open: boolean): void
  cleanup: Cleanup
}

/**
 * Mounts a compare example with a controlled `open`, each framework in its own idiom:
 * React, Svelte and Solid props with `onOpenChange`, a Vue `openChange` event, an Angular input
 * and output.
 */
export const controlledMounters: Record<
  Framework,
  (
    element: HTMLElement,
    component: any,
    props: CompareProps,
    onOpenChange: OpenChange,
  ) => Promise<Controlled>
> = {
  async react(element, Component, props, onOpenChange) {
    const [React, { createRoot }] = await react()
    const root = createRoot(element)
    const draw = () => root.render(React.createElement(Component, { ...props, onOpenChange }))
    draw()
    return {
      setOpen(open) {
        props = { ...props, open }
        draw()
      },
      cleanup: () => root.unmount(),
    }
  },
  async vue(element, Component, props, onOpenChange) {
    const { createApp, h, reactive } = await import('vue')
    const state = reactive({ open: props.open })
    const app = createApp({
      render: () => h(Component, { open: state.open, container: props.container, onOpenChange }),
    })
    app.mount(element)
    return {
      setOpen(open) {
        state.open = open
      },
      cleanup: () => app.unmount(),
    }
  },
  async svelte(element, Component, props, onOpenChange) {
    const { mountSvelteWithProps } = await import('./mount-svelte.svelte')
    return mountSvelteWithProps(element, Component, props, onOpenChange)
  },
  async angular(element, Component, props, onOpenChange) {
    const { core, app } = await angular()
    const ref = core.createComponent(Component, {
      environmentInjector: app.injector,
      hostElement: element,
    })
    ref.setInput('open', props.open)
    ref.setInput('container', props.container)
    const output = (
      ref.instance as {
        openChange: import('@angular/core').OutputEmitterRef<{ open: boolean; details: any }>
      }
    ).openChange
    const subscription = output.subscribe((event) => onOpenChange(event.open, event.details))
    app.attachView(ref.hostView)
    app.tick()
    return {
      // Change detection is zoneless: `setInput` marks the view and the scheduler renders it.
      setOpen(open) {
        ref.setInput('open', open)
      },
      cleanup() {
        subscription.unsubscribe()
        ref.destroy()
        app.destroy()
      },
    }
  },
  async solid(element, Component, props, onOpenChange) {
    const [{ createSignal }, { createComponent, render }] = await solid()
    // A signal behind a getter: the example reads `props.open` and follows it.
    const [open, setOpen] = createSignal(props.open)
    const cleanup = render(
      () =>
        createComponent(Component, {
          get open() {
            return open()
          },
          container: props.container,
          onOpenChange,
        }),
      element,
    )
    return { setOpen: (value) => setOpen(value), cleanup }
  },
}
