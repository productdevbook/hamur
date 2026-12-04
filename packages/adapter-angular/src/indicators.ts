import {
  Component,
  DestroyRef,
  ElementRef,
  HostAttributeToken,
  Injector,
  afterNextRender,
  afterRenderEffect,
  assertInInjectionContext,
  computed,
  effect,
  inject,
  input,
  runInInjectionContext,
  signal,
  untracked,
  viewChild,
  type OnInit,
  type Signal,
} from "@angular/core"
import {
  ANNOUNCER_ASSERTIVE_ID,
  ANNOUNCER_POLITE_ID,
  ROUTE_ANNOUNCER_ID,
  announcerActions,
  announcerRole,
  createAnnouncer,
  createLoadingIndicator,
  createRouteAnnouncer,
  hideAnnouncer,
  loadingIndicatorOptions,
  paintLoadingIndicator,
} from "hamur/adapter"
import type {
  AnnouncerActions,
  AnnouncerPoliteness,
  LoadingIndicatorActions,
  LoadingIndicatorOptions,
  RouteAnnouncerActions,
  RouteAnnouncerPoliteness,
} from "hamur/adapter"
import { HAMUR_APP, HAMUR_NAVIGATION, required } from "./context.ts"

/** The bar's state as signals, and its `start`, `finish`, `set` and `clear`; it follows the navigation while a component that called it is alive. */
export function injectLoadingIndicator(options?: LoadingIndicatorOptions): {
  progress: Signal<number>
  isLoading: Signal<boolean>
  error: Signal<boolean>
} & LoadingIndicatorActions {
  assertInInjectionContext(injectLoadingIndicator)
  const store = createLoadingIndicator(required(HAMUR_APP, "injectLoadingIndicator"), options)
  const navigation = required(HAMUR_NAVIGATION, "injectLoadingIndicator")
  const state = signal(store.get())
  const injector = inject(Injector)
  const destroy = inject(DestroyRef)
  afterNextRender(() => {
    state.set(store.get())
    const stopState = store.subscribe(() => state.set(store.get()))
    const listeners = new Set<() => void>()
    const watcher = effect(
      () => {
        navigation()
        untracked(() => {
          for (const listener of [...listeners]) listener()
        })
      },
      { injector },
    )
    const stopFollow = store.follow({
      get: () => untracked(navigation),
      subscribe(listener) {
        listeners.add(listener)
        return () => void listeners.delete(listener)
      },
    })
    destroy.onDestroy(() => {
      stopState()
      stopFollow()
      watcher.destroy()
    })
  })
  return {
    progress: computed(() => state().progress),
    isLoading: computed(() => state().isLoading),
    error: computed(() => state().error),
    start: store.start,
    finish: store.finish,
    set: store.set,
    clear: store.clear,
  }
}

/**
 * `<hamur-loading-indicator />`, the bar at the top of the page that follows `injectNavigation().state`. Its look is
 * written through `element.style` after the first render, so the server's element has no `style` attribute.
 */
@Component({
  selector: "hamur-loading-indicator",
  template: "",
  host: { "data-hamur-loading-indicator": "", "aria-hidden": "true" },
})
export class LoadingIndicator implements OnInit {
  readonly color = input<string>()
  readonly errorColor = input<string>()
  readonly height = input<number>()
  readonly duration = input<number>()
  readonly throttle = input<number>()
  readonly estimatedProgress = input<(duration: number, elapsed: number) => number>()
  private readonly injector = inject(Injector)
  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement

  ngOnInit(): void {
    runInInjectionContext(this.injector, () => {
      const { progress, isLoading, error } = injectLoadingIndicator(
        loadingIndicatorOptions({
          duration: this.duration(),
          throttle: this.throttle(),
          estimatedProgress: this.estimatedProgress(),
        }),
      )
      afterRenderEffect(() =>
        paintLoadingIndicator(
          this.element,
          { progress: progress(), isLoading: isLoading(), error: error() },
          { color: this.color(), errorColor: this.errorColor(), height: this.height() },
        ),
      )
    })
  }
}

/** The page's route announcer as signals, and `set`, `polite` and `assertive`. */
export function injectRouteAnnouncer(): {
  message: Signal<string>
  politeness: Signal<RouteAnnouncerPoliteness>
} & RouteAnnouncerActions {
  assertInInjectionContext(injectRouteAnnouncer)
  const store = createRouteAnnouncer(required(HAMUR_APP, "injectRouteAnnouncer"))
  const state = signal(store.get())
  const destroy = inject(DestroyRef)
  afterNextRender(() => {
    state.set(store.get())
    destroy.onDestroy(store.subscribe(() => state.set(store.get())))
  })
  return {
    message: computed(() => state().message),
    politeness: computed(() => state().politeness),
    set: store.set,
    polite: store.polite,
    assertive: store.assertive,
  }
}

/**
 * `<hamur-route-announcer />` is the region that speaks each navigation; the first one mounted holds `#__hamur_announcer`
 * and the navigator's own region goes away while it is. A `politeness` pins `aria-live` and `role`; a `class` or `style` on the
 * element keeps it visible.
 */
@Component({
  selector: "hamur-route-announcer",
  template: "",
  host: {
    "[attr.id]": "owner() ? id : null",
    "[attr.aria-live]": "owner() ? live() : 'off'",
    "aria-atomic": "true",
    "[attr.role]": "owner() ? role() : null",
    "[textContent]": "owner() ? message() : ''",
  },
})
export class RouteAnnouncer {
  readonly politeness = input<RouteAnnouncerPoliteness>()
  protected readonly id = ROUTE_ANNOUNCER_ID
  private readonly store = createRouteAnnouncer(required(HAMUR_APP, "RouteAnnouncer"))
  private readonly state = injectRouteAnnouncer()
  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  private readonly styled =
    inject(new HostAttributeToken("class"), { optional: true }) !== null ||
    inject(new HostAttributeToken("style"), { optional: true }) !== null
  private readonly key = {}
  private readonly tick = signal(0)

  protected readonly message = this.state.message
  protected readonly live = computed(() => this.politeness() ?? this.state.politeness())
  protected readonly role = computed(() => announcerRole(this.live()))
  protected readonly owner = computed(() => {
    this.tick()
    return this.store.claim(this.key, () => this.tick.update((count) => count + 1))
  })

  constructor() {
    afterRenderEffect((onCleanup) => {
      if (!this.owner()) return
      onCleanup(this.store.mount())
      if (!this.styled) hideAnnouncer(this.element)
    })
    inject(DestroyRef).onDestroy(() => this.store.release(this.key))
  }
}

/** The page's announcer as signals, and `set`, `polite` and `assertive` (`polite` unless `politeness` says otherwise). */
export function injectAnnouncer({ politeness = "polite" }: { politeness?: AnnouncerPoliteness } = {}): {
  message: Signal<string>
  politeness: Signal<AnnouncerPoliteness>
} & AnnouncerActions {
  assertInInjectionContext(injectAnnouncer)
  const store = createAnnouncer(required(HAMUR_APP, "injectAnnouncer"))
  const state = signal(store.get())
  const destroy = inject(DestroyRef)
  afterNextRender(() => {
    state.set(store.get())
    destroy.onDestroy(store.subscribe(() => state.set(store.get())))
  })
  return {
    message: computed(() => state().message),
    politeness: computed(() => state().politeness),
    ...announcerActions(store, politeness),
  }
}

/** `<hamur-announcer />` holds the two regions `injectAnnouncer()` writes to: `#__hamur_announcer_polite` and `#__hamur_announcer_assertive`. */
@Component({
  selector: "hamur-announcer",
  template: `<div #polite [attr.id]="politeId" aria-live="polite" aria-atomic="true" role="status">{{ regions().polite }}</div
    ><div #assertive [attr.id]="assertiveId" aria-live="assertive" aria-atomic="true" role="alert">{{
      regions().assertive
    }}</div>`,
})
export class Announcer {
  protected readonly politeId = ANNOUNCER_POLITE_ID
  protected readonly assertiveId = ANNOUNCER_ASSERTIVE_ID
  private readonly store = createAnnouncer(required(HAMUR_APP, "Announcer"))
  private readonly state = signal(this.store.get())
  protected readonly regions = computed(() => this.state().regions)
  private readonly polite = viewChild.required<ElementRef<HTMLElement>>("polite")
  private readonly assertive = viewChild.required<ElementRef<HTMLElement>>("assertive")

  constructor() {
    const destroy = inject(DestroyRef)
    afterNextRender(() => {
      this.state.set(this.store.get())
      hideAnnouncer(this.polite().nativeElement)
      hideAnnouncer(this.assertive().nativeElement)
      const stop = this.store.subscribe(() => this.state.set(this.store.get()))
      const unmount = this.store.mount()
      destroy.onDestroy(() => {
        stop()
        unmount()
      })
    })
  }
}
