/**
 * The Angular side of the neutral test layer (`@hamur/ui-behavior-tests/neutral`): turns
 * neutral elements into nodes of the programmatic renderer (`renderer.ts`) and supplies the
 * flushing helpers the upstream tests need.
 */
import {
  Component,
  DestroyRef,
  Directive,
  ElementRef,
  EnvironmentInjector,
  Injector,
  InjectionToken,
  PLATFORM_ID,
  TransferState,
  createComponent,
  createEnvironmentInjector,
  makeStateKey,
  effect,
  inject,
  input,
  signal,
  untracked,
  ɵChangeDetectionScheduler,
} from '@angular/core'
import type { ApplicationRef, ComponentRef, Provider, Type } from '@angular/core'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeAll, beforeEach, vi } from 'vitest'
import { fireEvent as domFireEvent } from '@testing-library/dom'
import {
  Fragment,
  commitEffects,
  createConverter,
  createHookInstance,
  disposeEffects,
  renderWithHooks,
} from '@hamur/ui-behavior-tests/neutral'
import type { HookInstance, NodeAdapter } from '@hamur/ui-behavior-tests/neutral'
import { installNeutralMatchers } from '../../../../tests/ui/src/neutral/matchers'
import { FieldValidity } from '../../src/field'
import { ID_COUNTER } from '../../src/internals/ids'
import { SSR_STATE } from '../../src/internals/ssr'
import * as helpers from '../helpers'
import { frameSensitiveTests } from '../../../../tests/ui/src/neutral/frameSensitive'
import { HostInst, contentHooks, createEnv, customParts, dirtyHosts, reconcile } from './renderer'
import type { ANode, Env, HostDef, Inst, PartDef } from './renderer'

export const { flush, isJSDOM, randomStringValue, screen, waitFor } = helpers

// The helpers register `@testing-library/jest-dom`, whose `toBeVisible` fails on the `opacity: 0` of
// a positioner that has no anchor: the neutral matchers go after it.
installNeutralMatchers()

beforeEach(({ task }) => {
  if (frameSensitiveTests.includes(task.name)) {
    helpers.harness.skipFrameWait = true
    helpers.harness.skipMacrotaskWait = true
  }
})

/**
 * `setProps` calls not yet applied. React's `setProps` is synchronous, so a test may call it in an
 * `act` callback without awaiting it; here it waits for a frame first, so `act` waits for it.
 */
const pendingSetProps = new Set<Promise<void>>()

export async function act(callback: () => unknown) {
  await helpers.act(callback)
  while (pendingSetProps.size) {
    await Promise.all(pendingSetProps)
  }
}

/**
 * `fireEvent.<anything>` from @testing-library/dom followed by a flush, as React's `fireEvent`
 * does. React's `onChange` of a text control runs for the `input` and the `change` event, so
 * `fireEvent.change` on one also dispatches `input` (an Angular `(input)` listener is the equivalent).
 */
export const fireEvent = new Proxy(helpers.fireEvent, {
  get(target, property, receiver) {
    if (property === 'focus' || property === 'blur') {
      // @testing-library/react also fires the bubbling variant, which React listens to.
      return async (element: Element, init?: object) => {
        const result = (domFireEvent as any)[property](element, init)
        ;(domFireEvent as any)[property === 'focus' ? 'focusIn' : 'focusOut'](element, init)
        await helpers.flush()
        return result
      }
    }
    if (
      property === 'mouseEnter' ||
      property === 'mouseLeave' ||
      property === 'pointerEnter' ||
      property === 'pointerLeave'
    ) {
      // @testing-library/react also fires the bubbling variant, which React's `onMouseEnter` and `onPointerLeave` are built on.
      return async (element: Element, init?: object) => {
        const result = (domFireEvent as any)[property](element, init)
        const entering = property === 'mouseEnter' || property === 'pointerEnter'
        const bubbling = property.startsWith('pointer') ? 'pointer' : 'mouse'
        ;(domFireEvent as any)[`${bubbling}${entering ? 'Over' : 'Out'}`](element, init)
        await helpers.flush()
        return result
      }
    }
    if (property === 'change') {
      return async (element: Element, init?: object) => {
        const result = helpers.fireEvent.change(element, init as any)
        const type = (element as HTMLInputElement).type
        if (
          (element.tagName === 'INPUT' &&
            type !== 'checkbox' &&
            type !== 'radio' &&
            type !== 'file') ||
          element.tagName === 'TEXTAREA'
        ) {
          await helpers.fireEvent.input(element, init as any)
        }
        return result
      }
    }
    return Reflect.get(target, property, receiver)
  },
})

const isPart = (type: unknown): type is PartDef =>
  typeof type === 'object' && type !== null && (type as PartDef).kind === 'part'

const mergedRefs = new WeakMap<object, WeakMap<object, (value: unknown) => void>>()

function mergeRefs(a: any, b: any) {
  if (!a) {
    return b
  }
  if (!b) {
    return a
  }
  let inner = mergedRefs.get(a)
  if (!inner) {
    inner = new WeakMap()
    mergedRefs.set(a, inner)
  }
  let merged = inner.get(b)
  if (!merged) {
    const call = (ref: any, value: unknown) => {
      if (typeof ref === 'function') {
        ref(value)
      } else {
        ref.current = value
      }
    }
    merged = (value) => {
      call(a, value)
      call(b, value)
    }
    inner.set(b, merged)
  }
  return merged
}

export function toNodes(children: unknown[]): ANode[] {
  return children.flatMap((child): ANode[] => {
    // An array child is its own list of keyed children, as in React: a sibling that moves because
    // the array grew or shrank keeps its place.
    if (Array.isArray(child)) {
      return [{ t: 'frag', children: toNodes(child), key: null }]
    }
    if (child === null || child === undefined || typeof child === 'boolean') {
      return [{ t: 'empty' }]
    }
    if (typeof child === 'string' || typeof child === 'number') {
      return [{ t: 'text', value: String(child) }]
    }
    return [child as ANode]
  })
}

const adapter: NodeAdapter = {
  Fragment,
  renderTakesNode: true,
  functionChildren: true,
  nestedArrays: true,
  h(type, props, children) {
    const { children: slot, key = null, ...rest } = props
    if (type === Fragment) {
      return { t: 'frag', children: toNodes(children), key }
    }
    if (typeof type === 'string') {
      return { t: 'el', tag: type, props: rest, children: toNodes(children), key }
    }
    if ((type as HostDef)?.kind === 'host') {
      // A function component of a test file arrives with its props in `p`; a host a part defines
      // (`Combobox.Collection`) takes the props as written.
      return {
        t: 'host',
        def: type as HostDef,
        props:
          'p' in rest
            ? rest
            : {
                p: {
                  ...rest,
                  ...(slot !== undefined
                    ? { children: slot }
                    : children.length
                      ? { children }
                      : {}),
                },
              },
        key,
      }
    }
    if (isPart(type)) {
      const { render, ...own } = rest
      let tag = type.tag
      // A function child is the children-as-a-function form of Field.Validity.
      const functionChild =
        typeof slot === 'function' ? slot : children.find((child) => typeof child === 'function')
      let kids = toNodes(children.filter((child) => typeof child !== 'function'))
      const domProps: Record<string, any> = own
      if (render?.t === 'part' && !render.with && !render.def.noElement && !render.def.template) {
        // Another part as the render element (`render={<TransferList.Action />}`) is two
        // directives on one element, as in a template: `<button hamurToolbarButton hamurTransferListAction>`.
        return {
          t: 'part',
          def: type,
          tag: render.tag,
          props: functionChild ? { ...domProps, children: functionChild } : domProps,
          children: kids.length ? kids : render.children,
          key,
          with: { def: render.def, props: render.props },
        }
      }
      if (render !== undefined) {
        if (typeof render === 'function' || !render || render.t !== 'el') {
          throw new Error(
            'Not reachable in Angular: a `render` callback (or a render element that is not a plain element) cannot replace the host element of a directive.',
          )
        }
        tag = render.tag
        const { ref, ...renderProps } = render.props
        const ownClassName = own.className
        const ownProps = { ...own }
        Object.assign(domProps, renderProps, { ref: mergeRefs(own.ref, ref) })
        // Event handlers on both the component and the render element all run (React's `mergeProps`
        // chains them): the element's first, then the component's.
        for (const name of Object.keys(ownProps)) {
          const ownHandler = ownProps[name]
          const renderHandler = renderProps[name]
          if (/^on[A-Z]/.test(name) && typeof ownHandler === 'function' && renderHandler) {
            domProps[name] = (...args: unknown[]) => {
              renderHandler(...args)
              ownHandler(...args)
            }
          }
        }
        if (!kids.length) {
          kids = render.children
        }
        if (ownClassName && renderProps.className) {
          // The element's class goes first, then the component's (which can be a function of state).
          domProps.className =
            typeof ownClassName === 'function'
              ? (state: unknown) => `${renderProps.className} ${ownClassName(state)}`
              : `${renderProps.className} ${ownClassName}`
        }
      }
      return {
        t: 'part',
        def: type,
        tag,
        props: functionChild ? { ...domProps, children: functionChild } : domProps,
        children: kids,
        key,
      }
    }
    throw new Error(`Cannot render ${String(type)} in the Angular neutral layer.`)
  },
  isComponent: (type) => typeof type !== 'function',
  host(fn) {
    return { kind: 'host', fn } satisfies HostDef
  },
  props: (_type, props) => props,
}

export const converter = createConverter(adapter)

const hooks = new WeakMap<HostInst, HookInstance>()

let hostInjector: Injector | undefined

/** The injector of the function component that is rendering (what `inject()` reads in a hook). */
export function currentHostInjector(): Injector {
  if (!hostInjector) {
    throw new Error('Hooks can only be called while a function component renders.')
  }
  return hostInjector
}

function renderHost(def: HostDef, props: any, host: HostInst) {
  let instance = hooks.get(host)
  if (!instance) {
    instance = createHookInstance(() => host.invalidate())
    hooks.set(host, instance)
  }
  // A function component can return a string, a number or nothing, as a child can.
  const previousInjector = hostInjector
  hostInjector = host.injector
  let output
  try {
    output = converter.node(renderWithHooks(instance, () => def.fn(props)))
  } finally {
    hostInjector = previousInjector
  }
  return { t: 'frag', children: toNodes([output]), key: null } as ANode
}

let flushCurrent: (() => void) | undefined

/** Renders pending state and runs change detection synchronously (what React's `act` does for the fake clock). */
export function flushSync() {
  flushCurrent?.()
}

interface MountOptions {
  container?: HTMLElement
  /** Renders as `@angular/platform-server` does: `PLATFORM_ID` is `'server'`, and no effect runs. */
  server?: boolean
  /** Destroys the application with the render (`mount` creates one per render). */
  ownsApp?: boolean
}

type Base = Pick<Env, 'app' | 'injector'>

function factoryOf<T>(token: InjectionToken<T>): () => T {
  return (token as unknown as { ɵprov: { factory: () => T } }).ɵprov.factory
}

/**
 * The application `renderToString` and its `hydrate` render in. Upstream's return synchronously,
 * so it exists before the test; creating an application is asynchronous. Each render gets an
 * environment injector with the state an application of its own would have: `PLATFORM_ID`, the
 * transfer state, the ids and the server rendering state.
 */
let serverRenderHost: Awaited<ReturnType<typeof createEnv>>
beforeAll(async () => {
  serverRenderHost = await createEnv()
})

function renderEnvironment(providers: Provider[]): Base {
  const injector = createEnvironmentInjector(
    [
      ...providers,
      { provide: SSR_STATE, useFactory: factoryOf(SSR_STATE) },
      { provide: ID_COUNTER, useFactory: factoryOf(ID_COUNTER) },
    ],
    serverRenderHost.injector,
  )
  return { app: serverRenderHost.app, injector }
}

/** The containers `renderToString` adds; removed after each test. */
const serverContainers = new Set<HTMLElement>()
afterEach(() => {
  for (const container of serverContainers) {
    container.remove()
  }
  serverContainers.clear()
})

/**
 * Upstream's `renderToString`: renders on the server and puts the markup in `container`; `hydrate`
 * renders on the client over the server's transfer state, so the parts render their first render
 * as they do while hydrating. The server render runs in this document with `PLATFORM_ID` set to
 * `'server'` and `ngServerMode` set, as `@angular/platform-server` runs it. Hydrating renders new
 * nodes in place of the server's: this layer creates its elements itself, so Angular has no
 * template nodes to claim (`test/ssr.test.ts` hydrates real templates).
 */
export function renderToString(element: unknown, options: { container?: HTMLElement } = {}) {
  const render = () => converter.node(element)
  const container = options.container ?? document.createElement('div')
  if (!options.container) {
    // MUI's server container: in the document, removed after the test.
    document.body.append(container)
    serverContainers.add(container)
  }
  const server = renderEnvironment([
    { provide: PLATFORM_ID, useValue: 'server' },
    { provide: TransferState, useFactory: () => new TransferState() },
  ])
  const scope = globalThis as { ngServerMode?: boolean }
  const previous = scope.ngServerMode
  const work = document.createElement('div')
  document.body.append(work)
  let state: Record<string, unknown>
  scope.ngServerMode = true
  try {
    const rendered = start(server, render, {}, { container: work, server: true })
    // What `renderApplication` serializes into the page.
    state = JSON.parse(server.injector.get(TransferState).toJson()) as Record<string, unknown>
    container.innerHTML = work.innerHTML
    rendered.destroy()
  } finally {
    work.remove()
    scope.ngServerMode = previous
  }
  return {
    container,
    hydrate() {
      const transferState = new TransferState()
      for (const [key, value] of Object.entries(state)) {
        // The restores are paths into the server's nodes, which are replaced here.
        transferState.set(makeStateKey(key), key === 'base-ui-hydration' ? [] : value)
      }
      const client = renderEnvironment([{ provide: TransferState, useValue: transferState }])
      container.textContent = ''
      const rendered = start(client, render, {}, { container })
      // Upstream's `hydrate` returns the render result; some tests await it. A promise that
      // settles as `mount` does, with the result's fields on it, serves both.
      const settled = rendered.settle().then(() => ({ ...rendered }))
      return Object.assign(settled, rendered)
    },
  }
}

export async function mount(
  render: (props: any) => unknown,
  initialProps: Record<string, unknown> = {},
  options: MountOptions = {},
) {
  const rendered = start(await createEnv(), render, initialProps, { ...options, ownsApp: true })
  await rendered.settle()
  return rendered
}

/** What `render` waits for after the first render. */
async function settle() {
  // `computePosition` resolves over several microtasks; React's `act` awaits them before `render` returns.
  // A popover open by default needs about 30 passes (its active trigger is resolved in an effect
  // before positioning starts).
  for (let i = 0; i < 60; i += 1) {
    await helpers.flush()
  }
  // A popup open by default moves focus inside on the frame after it mounts (`enqueueFocus`).
  // Positioning takes this layer long enough that the frame has not run yet, so wait for it, or
  // it lands after the test's first interaction.
  if (!vi.isFakeTimers()) {
    await new Promise((resolve) => {
      requestAnimationFrame(resolve)
      setTimeout(resolve, 40)
    })
    await helpers.flush()
  }
}

/** Applications whose `tick` is guarded (below). */
const guardedApps = new WeakSet<ApplicationRef>()

function start(
  base: Base,
  render: (props: any) => unknown,
  initialProps: Record<string, unknown>,
  options: MountOptions,
) {
  const { server = false } = options
  // React runs no effect of a function component on the server.
  const commit = server ? () => {} : commitEffects
  const container = options.container ?? document.createElement('div')
  if (!options.container) {
    document.body.append(container)
  }
  // Angular throws (NG0101) when `tick` runs inside a tick. Something inside a tick can flush: a
  // form `submit` listener the tick's own `requestSubmit` fires. `helpers.flush` ticks the app too,
  // so the guard sits on the app's `tick`; the flush that was skipped is picked up by the loop below.
  let ticking = false
  const tick = base.app.tick.bind(base.app)
  if (!guardedApps.has(base.app)) {
    guardedApps.add(base.app)
    base.app.tick = guardedTick
  }
  function guardedTick() {
    if (ticking) {
      return
    }
    ticking = true
    try {
      // A tick stands in for React's `flushSync`: the function components of the test whose
      // state changed render first.
      for (let pass = 0; pass < 10 && dirtyHosts.size; pass += 1) {
        const hosts = [...dirtyHosts]
        dirtyHosts.clear()
        for (const host of hosts) {
          host.renderIfDirty()
        }
      }
      tick()
    } finally {
      ticking = false
    }
  }
  const pendingCommits = new Set<HostInst>()
  const env: Env = {
    ...base,
    parentInjector: undefined,
    invalidate: (host) => host.invalidate(),
    flush() {
      // Rendering a host can dirty others (a parent's state set while a child renders). Effects of
      // function components run after the tick: the directives of the parts (a Root attaches its
      // handle in `ngOnInit`) are initialized by then, as React's parents render before children.
      for (let round = 0; round < 5; round += 1) {
        for (let pass = 0; pass < 10 && dirtyHosts.size; pass += 1) {
          const hosts = [...dirtyHosts]
          dirtyHosts.clear()
          for (const host of hosts) {
            host.renderIfDirty()
          }
        }
        base.app.tick()
        if (!pendingCommits.size && !dirtyHosts.size) {
          break
        }
        const hosts = [...pendingCommits]
        pendingCommits.clear()
        for (const host of hosts) {
          const instance = hooks.get(host)
          if (instance) {
            commit(instance)
          }
        }
      }
    },
    renderHost,
    commitHost(host) {
      pendingCommits.add(host)
    },
    commitPending() {
      const hosts = [...pendingCommits]
      pendingCommits.clear()
      for (const host of hosts) {
        const instance = hooks.get(host)
        if (instance) {
          commit(instance)
        }
      }
    },
    disposeHost(host) {
      pendingCommits.delete(host)
      const instance = hooks.get(host)
      if (instance) {
        disposeEffects(instance)
      }
    },
  }
  const rendered = new WeakMap<HTMLElement, Inst[]>()
  contentHooks.renderer = {
    render(host, content, injector) {
      rendered.set(
        host,
        reconcile(
          host,
          rendered.get(host) ?? [],
          toNodes([converter.node(content)]),
          { ...env, parentInjector: injector },
          null,
        ),
      )
      // The function components of what was rendered run their effects.
      queueMicrotask(() => env.flush())
    },
    clear(host) {
      for (const inst of rendered.get(host) ?? []) {
        inst.destroy()
      }
      rendered.delete(host)
    },
  }
  const root = new HostInst(
    { t: 'host', def: { kind: 'host', fn: render }, props: { p: initialProps }, key: null },
    env,
    () => container,
  )
  flushCurrent = () => env.flush()
  const tracked = helpers.track(base.app, () => {
    root.destroy()
    if (options.ownsApp) {
      base.app.destroy()
    } else {
      ;(base.injector as EnvironmentInjector).destroy()
    }
    if (!options.container) {
      container.remove()
    }
  })
  root.render(null)
  env.flush()
  let props = initialProps
  // `setup()` puts user-event's clipboard on `navigator`, a read the server render must not make.
  let user = server ? undefined : userEvent.setup()
  return {
    settle,
    container,
    injector: base.injector,
    get user() {
      user ??= userEvent.setup()
      return user
    },
    setProps(next: Record<string, unknown>) {
      const done = applyProps(next)
      pendingSetProps.add(done)
      const forget = () => pendingSetProps.delete(done)
      done.then(forget, forget)
      return done
    },
    unmount() {
      root.destroy()
      // Detaching the view schedules a change detection with a timeout and a frame; run it, then
      // cancel what the scheduler still holds, as destroying the application would.
      if (!base.app.destroyed) {
        base.app.tick()
      }
      ;(
        base.injector.get(ɵChangeDetectionScheduler, null) as { cleanup?: () => void } | null
      )?.cleanup?.()
    },
    /** Destroys the application (a server render's, once its markup is taken). */
    destroy() {
      helpers.untrack(tracked)
    },
  }

  async function applyProps(next: Record<string, unknown>) {
    if (!isJSDOM && !vi.isFakeTimers()) {
      // Let the browser render the current state first: a transition needs a rendered frame
      // before the change it animates.
      await new Promise((resolve) => {
        requestAnimationFrame(resolve)
        setTimeout(resolve, 40)
      })
      await new Promise((resolve) => {
        setTimeout(resolve, 0)
      })
    }
    props = { ...props, ...next }
    root.patch({ t: 'host', def: { kind: 'host', fn: render }, props: { p: props }, key: null })
    env.flush()
    await helpers.flush()
  }
}

// Field.Validity: the template directive needs a TemplateRef, which an element cannot provide.

/** Renders the nodes a neutral function returns for the validity state, before its own anchor. */
@Directive({ selector: '[testRender]' })
export class TestRender {
  readonly state = input<unknown>()
  private insts: Inst[] = []

  constructor() {
    const bridge = inject(ValidityBridge)
    const anchor = inject<ElementRef<Comment>>(ElementRef).nativeElement
    const injector = inject(Injector)
    effect(() => {
      const state = this.state()
      void bridge.version()
      untracked(() => {
        const output = bridge.fn?.(state)
        const nodes = toNodes([converter.node(output)])
        this.insts = reconcile(
          anchor.parentNode!,
          this.insts,
          nodes,
          { ...bridge.env!, parentInjector: injector },
          anchor,
        )
      })
    })
  }
}

@Component({
  selector: 'base-ui-test-validity',
  imports: [FieldValidity, TestRender],
  host: { style: 'display: contents' },
  template: `<ng-template hamurFieldValidity let-state
    ><ng-container testRender [state]="state"
  /></ng-template>`,
})
export class ValidityBridge {
  fn: ((state: unknown) => unknown) | undefined
  env: Env | undefined
  readonly version = signal(0)
}

class ValidityInst implements Inst {
  readonly element: HTMLElement
  private readonly ref: ComponentRef<ValidityBridge>

  constructor(
    public node: ANode & { t: 'part' },
    private readonly env: Env,
  ) {
    this.ref = createComponent(ValidityBridge, {
      environmentInjector: env.injector,
      elementInjector: env.parentInjector,
    })
    this.element = this.ref.location.nativeElement
    this.ref.instance.env = env
    this.ref.instance.fn = node.props.children
    env.app.attachView(this.ref.hostView)
  }

  nodes() {
    return [this.element]
  }

  patch(next: ANode) {
    this.node = next as ANode & { t: 'part' }
    this.ref.instance.fn = this.node.props.children
    this.ref.instance.version.update((version) => version + 1)
  }

  destroy() {
    this.ref.destroy()
    this.element.remove()
  }
}

customParts.validity = (node, env) => new ValidityInst(node, env)

// Portals: the directive is on an `ng-template`, which needs a template, so each Portal has a bridge
// component with the template and a `testNodes` placeholder where the neutral children go.

/** What a portal bridge component exposes to `TestNodes` and `PortalInst`. */
export abstract class PortalBridgeBase {
  env: Env | undefined
  /** The part's props that are inputs of the Portal directive (`keepMounted`, `container`, ...). */
  readonly props = signal<Record<string, any>>({})
  readonly children = signal<ANode[]>([])
  /** Set by the bridge's template once the Portal directive exists. */
  portalElement: (() => HTMLElement | undefined) | undefined
}

/** Renders the neutral children before its own anchor (inside the portal's embedded view). */
@Directive({ selector: '[testNodes]' })
export class TestNodes {
  private insts: Inst[] = []

  constructor() {
    const bridge = inject(PortalBridgeBase)
    const anchor = inject<ElementRef<Comment>>(ElementRef).nativeElement
    const injector = inject(Injector)
    effect(() => {
      const nodes = bridge.children()
      untracked(() => {
        this.insts = reconcile(
          anchor.parentNode!,
          this.insts,
          nodes,
          { ...bridge.env!, parentInjector: injector },
          anchor,
        )
        // The function components of what was rendered run their effects.
        queueMicrotask(() => bridge.env?.flush())
      })
    })
    inject(DestroyRef).onDestroy(() => {
      for (const inst of this.insts) {
        inst.destroy()
      }
      this.insts = []
    })
  }
}

class PortalInst implements Inst {
  private readonly ref: ComponentRef<PortalBridgeBase>
  private readonly host: HTMLElement
  private refValue: any

  constructor(
    public node: ANode & { t: 'part' },
    private readonly env: Env,
  ) {
    this.ref = createComponent(node.def.template as Type<PortalBridgeBase>, {
      environmentInjector: env.injector,
      elementInjector: env.parentInjector,
    })
    this.host = this.ref.location.nativeElement
    const bridge = this.ref.instance
    bridge.env = env
    this.apply()
    env.app.attachView(this.ref.hostView)
    // The host stays in the document, as an `ng-template` does: the portal puts its content in the
    // container, and its guards and `aria-owns` owner next to the template. The portal's element
    // exists after the first change detection.
    queueMicrotask(() => this.setRef())
  }

  private apply() {
    const { ref: _ref, children: _children, key: _key, ...props } = this.node.props
    const bridge = this.ref.instance
    bridge.props.set(props)
    bridge.children.set(this.node.children)
  }

  private setRef() {
    const ref = this.node.props.ref
    if (ref === this.refValue) {
      return
    }
    const element = this.ref.instance.portalElement?.() ?? null
    for (const [target, value] of [
      [this.refValue, null],
      [ref, element],
    ] as const) {
      if (typeof target === 'function') {
        target(value)
      } else if (target && typeof target === 'object') {
        target.current = value
      }
    }
    this.refValue = ref
  }

  nodes() {
    return [this.ref.location.nativeElement as Node]
  }

  patch(next: ANode) {
    this.node = next as ANode & { t: 'part' }
    this.apply()
    this.setRef()
  }

  destroy() {
    this.ref.destroy()
  }
}

customParts.template = (node, env) => new PortalInst(node, env)
