import {
  Component,
  DestroyRef,
  InjectionToken,
  Injector,
  PendingTasks,
  ViewContainerRef,
  computed,
  effect,
  inject,
  input,
  reflectComponentType,
  untracked,
  type ComponentRef,
  type OnInit,
  type Provider,
  type Signal,
  type Type,
} from "@angular/core"
import { noteOutlet, routeBoundary } from "hamur/adapter"
import type { KeptUnit, RenderContext, RenderEntry, RenderTree, RouteValue } from "hamur/adapter"
import type { ClearErrorOptions } from "hamur/app"
import { activation, detach, setHidden } from "hamur/adapter"
import { HAMUR_ACTIVATION } from "./activation.ts"
import {
  HAMUR_APP,
  HAMUR_CAUGHT,
  HAMUR_CONTEXT,
  HAMUR_COVERING,
  HAMUR_FAIL,
  HAMUR_RAISE,
  HAMUR_LEVEL,
  HAMUR_LEVEL_DISPOSE,
  HAMUR_OUTLET_CONTEXT,
  HAMUR_PAYLOAD,
  HAMUR_ROUTE,
  HAMUR_TREE,
  mode,
  routeValue,
} from "./context.ts"

interface Shown {
  entry: RenderEntry
  ref: ComponentRef<unknown>
  inputs: Set<string>
  disposers: Set<() => void>
}

const EMPTY: RenderTree = { components: [] }
const same = (a: RenderEntry, b: RenderEntry) => a.id === b.id && a.key === b.key && a.component === b.component

/** `onError` gets a thrown value that is not an `Error` as the `cause` of one. */
const unwrap = (error: unknown): unknown =>
  error instanceof Error && error.name === "ErrorBoundaryWrappedError" ? error.cause : error

/**
 * Places the next level of the tree as its next sibling; the `hamur-outlet` element stays empty. With `name` it places
 * the chain of that slot of the entry it sits in; `context` reaches the entries below through `injectOutletContext()`.
 */
@Component({ selector: "hamur-outlet", template: "" })
export class Outlet implements OnInit {
  readonly name = input<string>()
  readonly context = input<unknown>()
  private readonly tree = inject(HAMUR_TREE)
  private readonly fail = inject(HAMUR_FAIL)
  private readonly raiseAbove = inject(HAMUR_RAISE, { optional: true })
  private readonly app = inject(HAMUR_APP)
  private readonly payload = inject(HAMUR_PAYLOAD)
  private readonly route = inject(HAMUR_ROUTE)
  private readonly above = inject(HAMUR_OUTLET_CONTEXT, { optional: true })
  private readonly owner = inject(HAMUR_LEVEL, { optional: true }) ?? -1
  private readonly injector = inject(Injector)
  private readonly container = inject(ViewContainerRef)
  private readonly pageContext = inject(HAMUR_CONTEXT)
  private readonly tasks = inject(PendingTasks)
  private readonly warned = new Set<string>()
  private shown: Shown | undefined
  /** The keep-alive wrappers this outlet holds, by keep-alive key. */
  private readonly pages = new Map<string, ComponentRef<KeptPage>>()
  private started = false
  /** Counts what the level shows, so an answer that waits for a microtask finds out the level moved on. */
  private shownCount = 0

  /** The tree this outlet reads and the index of its entry in it. */
  private readonly view = computed(() => {
    const name = this.name()
    const tree = this.tree()
    if (name === undefined) return { tree, index: this.owner + 1, slot: false }
    return { tree: tree.components[this.owner]?.outlets?.[name], index: 0, slot: true }
  })

  private readonly value = computed(() => {
    const own = this.context()
    return own !== undefined ? own : this.above?.()
  })

  private readonly slotTree = computed(() => this.view().tree ?? EMPTY)

  private readonly slotRoute = computed(() => {
    const slot = this.view().tree
    if (!slot?.route) return undefined
    const { state, key, navigationType } = this.route()
    return routeValue({
      route: { ...slot.route, state, key, navigationType },
      tree: slot,
      app: this.app,
      payload: this.payload(),
    })
  })

  constructor() {
    inject(DestroyRef).onDestroy(() => {
      this.shownCount++
      for (const dispose of this.shown?.disposers ?? []) dispose()
    })
    effect(() => {
      const entry = this.entry()
      const units = this.units()
      if (this.started) untracked(() => this.apply(entry, units))
    })
  }

  ngOnInit(): void {
    this.started = true
    this.apply(this.entry(), this.units())
  }

  /** The kept units of this outlet; `undefined` while the app has keep-alive off, so the outlet keeps one shape. */
  private units(): KeptUnit[] | undefined {
    if (this.name() !== undefined) return undefined
    const tree = this.tree()
    return (this.owner >= 0 ? tree.components[this.owner] : tree)?.kept
  }

  /** Each kept unit hidden in its wrapper, then the current child, in the wrapper of its key when its route keeps its pages. */
  private apply(entry: RenderEntry | undefined, units: KeptUnit[] | undefined): void {
    if (units === undefined) {
      this.dropPages()
      this.show(entry)
      return
    }
    const wanted = new Set<string>()
    let index = 0
    for (const unit of units) {
      this.page(unit.key, unit, index++)
      wanted.add(unit.key)
    }
    if (entry?.keepalive !== undefined) {
      this.show(undefined)
      this.page(entry.keepalive, undefined, index)
      wanted.add(entry.keepalive)
    } else this.show(entry)
    for (const [key, ref] of this.pages)
      if (!wanted.has(key)) {
        ref.destroy()
        this.pages.delete(key)
      }
  }

  private page(key: string, unit: KeptUnit | undefined, index: number): void {
    let ref = this.pages.get(key)
    if (!ref) {
      const injector = Injector.create({
        providers: [
          {
            provide: KEPT_SOURCE,
            useValue: { tree: this.tree, level: this.owner, route: this.route, payload: this.payload },
          },
        ],
        parent: this.injector,
      })
      ref = this.container.createComponent(KeptPage, { injector, index })
      this.pages.set(key, ref)
    }
    ref.setInput("name", key)
    ref.setInput("unit", unit)
    ref.setInput("hidden", unit !== undefined)
    if (this.container.indexOf(ref.hostView) !== index) this.container.move(ref.hostView, index)
  }

  private dropPages(): void {
    for (const ref of this.pages.values()) ref.destroy()
    this.pages.clear()
  }

  private dropShown(): void {
    const shown = this.shown
    this.shown = undefined
    if (!shown) return
    shown.ref.destroy()
    for (const dispose of shown.disposers) dispose()
  }

  private entry(): RenderEntry | undefined {
    const { tree, index, slot } = this.view()
    const name = this.name()
    if (mode.dev) {
      if (!slot) noteOutlet(this.tree().components[this.owner]?.id)
      else if (!tree && name !== undefined && !this.warned.has(name)) {
        this.warned.add(name)
        console.warn(`Outlet name "${name}" has no slot in ${this.tree().components[this.owner]?.id}`)
      }
    }
    return tree?.components[index]
  }

  private show(entry: RenderEntry | undefined): void {
    const shown = this.shown
    if (shown && entry && same(shown.entry, entry)) {
      shown.entry = entry
      this.setInputs(shown, entry)
      return
    }
    this.shownCount++
    this.dropShown()
    if (entry) this.place(entry)
  }

  private place(entry: RenderEntry): void {
    const component = entry.component as Type<unknown>
    const disposers = new Set<() => void>()
    const providers: Provider[] = [
      { provide: HAMUR_LEVEL, useValue: this.view().index },
      { provide: HAMUR_COVERING, useValue: entry.caught ? entry.id : undefined },
      { provide: HAMUR_LEVEL_DISPOSE, useValue: (dispose: () => void) => disposers.add(dispose) },
      { provide: HAMUR_OUTLET_CONTEXT, useValue: this.value },
      { provide: HAMUR_RAISE, useValue: (error: unknown) => this.raise(entry, error) },
    ]
    if (entry.caught) providers.push({ provide: HAMUR_CAUGHT, useValue: (entry.props as { error: unknown }).error })
    if (this.view().slot) {
      providers.push({ provide: HAMUR_TREE, useValue: this.slotTree })
      providers.push({ provide: HAMUR_ROUTE, useFactory: () => computed(() => this.slotRoute() ?? this.route()) })
    }
    const injector = Injector.create({ providers, parent: this.injector })
    const failed = (error: unknown) => this.failed(entry, unwrap(error))
    try {
      const ref = this.container.createComponent(component, { injector, onError: failed })
      const inputs = new Set(reflectComponentType(component)?.inputs.map((input) => input.templateName) ?? [])
      this.shown = { entry, ref, inputs, disposers }
      this.setInputs(this.shown, entry)
    } catch (error) {
      failed(error)
    }
  }

  /**
   * A throw of the entry this level creates, in its constructor or its checks. The route boundary covering the entry
   * answers in its place; with none the error goes up to the next `@boundary` or level, and from the first level to the app's error page.
   * A route boundary's own throw skips every boundary above it.
   */
  private failed(entry: RenderEntry, error: unknown): void {
    if (entry.caught) return this.fail(error)
    const caught = entry.boundary ? routeBoundary(this.pageContext(), entry, error) : undefined
    if (caught?.component instanceof Promise) return void this.wait(entry, error, caught.component)
    if (caught) return this.answer(caught)
    if (this.owner >= 0) throw error
    this.fail(error)
  }

  /** Nothing in the entry's place until the chunk of its boundary settled; one that failed leaves the error to the level above. */
  private async wait(entry: RenderEntry, error: unknown, loading: Promise<unknown>): Promise<void> {
    const count = ++this.shownCount
    const done = this.tasks.add()
    try {
      await Promise.resolve()
      if (count === this.shownCount) this.dropShown()
      await loading
      if (count === this.shownCount) this.raise(entry, error)
    } finally {
      done()
    }
  }

  private raise(entry: RenderEntry, error: unknown): void {
    try {
      this.failed(entry, error)
    } catch (thrown) {
      if (this.raiseAbove) this.raiseAbove(thrown)
      else this.fail(thrown)
    }
  }

  /** The boundary component takes the entry's place once the check that threw is over: Angular is still walking the view. */
  private answer(caught: NonNullable<ReturnType<typeof routeBoundary>>): void {
    const count = this.shownCount
    const done = this.tasks.add()
    queueMicrotask(() => {
      try {
        if (count !== this.shownCount) return
        this.shownCount++
        this.dropShown()
        this.place({
          id: caught.id,
          component: caught.component,
          props: { error: caught.error, clearError: (options?: ClearErrorOptions) => this.clear(options) },
          caught: caught.caught,
        })
      } finally {
        done()
      }
    })
  }

  private clear(options?: ClearErrorOptions): Promise<void> {
    return this.app.error?.clear(options) ?? Promise.resolve()
  }

  private setInputs({ ref, inputs }: Shown, entry: RenderEntry): void {
    for (const [name, value] of Object.entries(entry.props ?? {})) if (inputs.has(name)) ref.setInput(name, value)
  }
}

/** What a keep-alive wrapper reads from the outlet that creates it. */
interface KeptSource {
  tree: Signal<RenderTree>
  /** The index in `tree.components` of the entry whose outlet holds the wrapper; `-1` for the top level. */
  level: number
  route: Signal<RouteValue>
  payload: Signal<RenderContext["payload"]>
}

const KEPT_SOURCE = new InjectionToken<KeptSource>("hamur kept source")
const keptRoutes = new WeakMap<KeptUnit, RouteValue>()

/**
 * The `<div data-hamur-keepalive="<key>">` of a page whose route keeps its pages, `display:contents` while it is shown
 * and `hidden` while kept. A kept unit reads its own tree, route and payload; a shown one reads the page's, from its own level down.
 */
@Component({
  selector: "div[data-hamur-keepalive]",
  imports: [Outlet],
  template: "<hamur-outlet />",
  providers: [
    { provide: HAMUR_LEVEL, useValue: -1 },
    { provide: HAMUR_TREE, useFactory: () => inject(KeptPage).tree },
    { provide: HAMUR_ROUTE, useFactory: () => inject(KeptPage).route },
    { provide: HAMUR_PAYLOAD, useFactory: () => inject(KeptPage).payload },
    { provide: HAMUR_ACTIVATION, useFactory: () => inject(KeptPage).activation },
  ],
  host: {
    "[attr.data-hamur-keepalive]": "name()",
    "[attr.hidden]": "hidden() ? '' : null",
    "[style.display]": "hidden() ? null : 'contents'",
  },
})
export class KeptPage {
  readonly name = input.required<string>()
  readonly unit = input<KeptUnit>()
  readonly hidden = input(false)
  private readonly source = inject(KEPT_SOURCE)
  private readonly app = inject(HAMUR_APP)
  readonly activation = activation(inject(HAMUR_ACTIVATION, { skipSelf: true, optional: true }) ?? undefined, false)

  readonly tree: Signal<RenderTree> = computed(
    () => this.unit()?.tree ?? { components: this.source.tree().components.slice(this.source.level + 1) },
  )
  readonly route: Signal<RouteValue> = computed(() => {
    const unit = this.unit()
    if (!unit) return this.source.route()
    let value = keptRoutes.get(unit)
    if (!value)
      keptRoutes.set(
        unit,
        (value = routeValue({ route: unit.route, app: this.app, payload: unit.payload, tree: unit.tree })),
      )
    return value
  })
  readonly payload: Signal<RenderContext["payload"]> = computed(() => this.unit()?.payload ?? this.source.payload())

  constructor() {
    effect(() => setHidden(this.activation, this.hidden()))
    inject(DestroyRef).onDestroy(() => detach(this.activation))
  }
}
