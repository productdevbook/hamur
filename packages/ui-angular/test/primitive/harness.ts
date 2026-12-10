import { Component, createComponent, provideZonelessChangeDetection, signal } from '@angular/core'
import type { ApplicationRef, Type } from '@angular/core'
import {
  bootstrapApplication,
  createApplication,
  provideClientHydration,
} from '@angular/platform-browser'
import { vi } from 'vitest'
import type {
  ConformancePrimitive,
  PartSpec,
  RendererHarness,
  Slot,
  TreeSpec,
} from '@hamur/ui-behavior-tests/primitive'
import { serverRender } from '../ssr/harness'

/** The kernel and the renderer, loaded again. */
export async function loadAngular() {
  vi.resetModules()
  const kernel = await import('@hamur/ui-core/primitive/index')
  const renderer = await import('../../src/internals/primitive')
  const subject = await import('./subject')
  return { kernel, renderer, subject }
}

let imports = 0

/** Waits for the changes a notification schedules: its microtask, then the tick it asks for. */
async function settle(app: ApplicationRef) {
  for (let round = 0; round < 4; round += 1) {
    app.tick()
    await Promise.resolve()
    await new Promise((done) => setTimeout(done, 0))
  }
}

const view = (
  container: HTMLElement,
  app: ApplicationRef,
  options: ReturnType<typeof signal<Record<string, unknown>>>,
  counts: Map<string, number>,
  current: TreeSpec,
  destroy: () => void,
) => ({
  container,
  renders: (slot: Slot, key?: number) =>
    counts.get(key === undefined ? slot : `${slot}:${key}`) ?? 0,
  async update(next: Record<string, unknown>) {
    options.update((previous) => ({ ...previous, ...next }))
    await settle(app)
  },
  async act(fn: () => void) {
    fn()
    await settle(app)
  },
  async unmount() {
    destroy()
    container.remove()
  },
})

/** The conformance suite's harness over the generated parts of the test primitive. */
export async function createAngularHarness(): Promise<RendererHarness> {
  const loaded = await loadAngular()

  /** A host component for the tree: its template, and the state its bindings read. */
  async function host(
    primitive: ConformancePrimitive,
    tree: TreeSpec,
    counts: Map<string, number>,
  ) {
    loaded.subject.setPrimitive(primitive)
    const parts = await import(/* @vite-ignore */ `./parts/index.ts?import=${(imports += 1)}`)
    const options = signal<Record<string, unknown>>(tree.options ?? {})
    const handlers: Record<string, (event: Event) => void> = {}
    const classes: Record<string, (state: unknown) => string | undefined> = {}

    const element = (slot: Slot, spec: PartSpec = {}, tag: string, key?: number) => {
      const name = key === undefined ? slot : `${slot}:${key}`
      classes[name] = (state) => {
        counts.set(name, (counts.get(name) ?? 0) + 1)
        return spec.className?.(state)
      }
      const types = Object.keys({ ...spec.on })
      for (const type of types) {
        handlers[`${name}:${type}`] = spec.on![type]
      }
      for (const type of Object.keys({ ...spec.render?.on })) {
        handlers[`${name}:${type}`] = spec.render!.on![type]
      }
      const listeners = [...new Set([...types, ...Object.keys({ ...spec.render?.on })])]
        .map((type) => ` (${type})="handlers['${name}:${type}']($event)"`)
        .join('')
      const own = { ...spec.props, ...spec.render?.attrs }
      const identity = Object.entries(own)
        .filter(([, value]) => value !== undefined)
        .map(([attribute, value]) => ` ${attribute}="${value}"`)
        .join('')
      const part = `hamur${{ root: 'ConformanceRoot', item: 'ConformanceItem', trigger: 'ConformanceTrigger', popup: 'ConformancePopup' }[slot]}`
      const bound = key === undefined ? '' : ` [key]="${key}"`
      const rootOptions =
        slot === 'root'
          ? ' [checked]="o().checked" [defaultChecked]="o().defaultChecked" [disabled]="o().disabled" [orientation]="o().orientation"'
          : ''
      const tagName = spec.render?.tag ?? (spec.renderItem === undefined ? tag : 'span')
      const through =
        spec.renderItem === undefined
          ? ''
          : ` hamurConformanceItem [key]="${spec.renderItem}" data-key="${spec.renderItem}"`
      return `<${tagName} ${part}${through}${rootOptions}${bound} [className]="classes['${name}']"${listeners}${identity}${key === undefined ? '' : ` data-key="${key}"`}>`
    }
    const close = (spec: PartSpec | undefined, tag: string) =>
      `</${spec?.render?.tag ?? (spec?.renderItem === undefined ? tag : 'span')}>`

    const items = (tree.items ?? [])
      .map((key) => `${element('item', {}, 'span', key)}</span>`)
      .join('')
    const template =
      `${element('root', tree.root, 'span')}${items}` +
      (tree.trigger
        ? `${element('trigger', tree.trigger, 'button')}${close(tree.trigger, 'button')}`
        : '') +
      (tree.popup ? `${element('popup', tree.popup, 'div')}${close(tree.popup, 'div')}` : '') +
      close(tree.root, 'span')

    const definition = class {
      readonly o = options
      readonly handlers = handlers
      readonly classes = classes
    }
    Object.defineProperty(definition, 'name', { value: `Host${imports}` })
    Component({
      selector: 'app-root',
      host: { 'data-host': String(imports) },
      // A value on the element when a part binds is the author's (`createBoundAttributes`), so the
      // directive bound first is the outer part: the Trigger's, before the Item's it renders through.
      imports: [
        parts.ConformanceRoot,
        parts.ConformanceTrigger,
        parts.ConformanceItem,
        parts.ConformancePopup,
      ],
      template,
    })(definition)
    return { Host: definition as Type<unknown>, options }
  }

  return {
    kernel: loaded.kernel,
    async mount(primitive, tree) {
      const counts = new Map<string, number>()
      const { Host, options } = await host(primitive, tree, counts)
      const container = document.createElement('div')
      document.body.append(container)
      const app = await createApplication({ providers: [provideZonelessChangeDetection()] })
      const target = document.createElement('app-root')
      container.append(target)
      const ref = createComponent(Host, { environmentInjector: app.injector, hostElement: target })
      app.attachView(ref.hostView)
      await settle(app)
      return view(container, app, options, counts, tree, () => app.destroy())
    },
    async renderToString(primitive, tree) {
      const { Host } = await host(primitive, tree, new Map())
      const { html } = await serverRender(Host)
      return html.slice(html.indexOf('<body>') + 6, html.lastIndexOf('</body>'))
    },
    async hydrate(container, primitive, tree) {
      const counts = new Map<string, number>()
      const { Host, options } = await host(primitive, tree, counts)
      const integrity = container.firstChild
      if (integrity?.nodeType === Node.COMMENT_NODE && integrity.textContent === 'nghm') {
        document.body.prepend(integrity)
      }
      // A restore outside the root element is a path from `<body>`: the suite hydrates inside a
      // wrapper, so it starts at the wrapper, which follows the integrity comment.
      const state = container.querySelector('#ng-state')
      if (state?.textContent) {
        const data = JSON.parse(state.textContent)
        data['base-ui-hydration'] = data['base-ui-hydration']?.map(
          (restore: { p: number[]; b?: 1 }) =>
            restore.b ? { ...restore, p: [1, restore.p[0] - 1, ...restore.p.slice(1)] } : restore,
        )
        state.textContent = JSON.stringify(data)
      }
      const app = await bootstrapApplication(Host, {
        providers: [provideZonelessChangeDetection(), provideClientHydration()],
      })
      await settle(app)
      return view(container, app, options, counts, tree, () => app.destroy())
    },
  }
}
