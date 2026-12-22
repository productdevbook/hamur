import {
  DestroyRef,
  Directive,
  ElementRef,
  HostAttributeToken,
  InjectionToken,
  assertInInjectionContext,
  booleanAttribute,
  computed,
  effect,
  forwardRef,
  inject,
  input,
  numberAttribute,
  output,
  untracked,
  type InputSignal,
  type Signal,
} from "@angular/core"
import { withoutBase } from "hamur/app"
import type { RouteLocation, ViewTransitionCall } from "hamur/app"
import {
  createLinkSlot,
  isQueryLocation,
  linkAttributes,
  linkDefaultsOf,
  linkPending,
  linkPrefetchProps,
  linkState,
  relativeTarget,
  resolveLinkTarget,
  searchTarget,
  setLinkState,
} from "hamur/adapter"
import type { CheckedTarget, LinkSlot, Navigation, PrefetchOn, UseLinkOptions } from "hamur/adapter"
import {
  HAMUR_APP,
  HAMUR_BASE_URL,
  HAMUR_HREF,
  HAMUR_NAVIGATION,
  HAMUR_ROUTE,
  HAMUR_ROUTER,
  detachedHref,
} from "./context.ts"

type AriaCurrent = "page" | "step" | "location" | "date" | "time" | "true"
type Query = (prev: never) => Record<string, unknown>

/** What a `Link`'s content reads through `injectLinkStatus()`. */
const LINK_HREF = new InjectionToken<{ readonly href: Signal<string> }>("hamur link href")

const optionalBoolean = (value: unknown): boolean | undefined =>
  value === undefined ? undefined : booleanAttribute(value)

/**
 * `<a hamurLink="/path">`. The host bindings write what the other adapters' `Link` writes on its anchor; the
 * core navigator takes the click. A `target`, `rel` or `aria-current` written on the element stays.
 */
@Directive({
  selector: "a[hamurLink]",
  providers: [{ provide: LINK_HREF, useExisting: forwardRef(() => Link) }],
  host: {
    "[attr.href]": "href()",
    "[attr.aria-current]": "ariaCurrent()",
    "[attr.rel]": "attr('rel')",
    "[attr.data-hamur-prefetch]": "attr('data-hamur-prefetch')",
    "[attr.data-hamur-replace]": "attr('data-hamur-replace')",
    "[attr.data-hamur-view-transition]": "attr('data-hamur-view-transition')",
    "[attr.data-hamur-pending-class]": "attr('data-hamur-pending-class')",
    "[attr.data-hamur-trim]": "attr('data-hamur-trim')",
    "[attr.data-hamur-mask]": "attr('data-hamur-mask')",
    "[attr.data-hamur-unmask]": "attr('data-hamur-unmask')",
    "[attr.data-hamur-prefetched-class]": "attr('data-hamur-prefetched-class')",
    "[attr.data-hamur-scroll]": "attr('data-hamur-scroll')",
    "[attr.data-hamur-prefetch-delay]": "attr('data-hamur-prefetch-delay')",
    "[attr.data-hamur-keepfocus]": "keepFocusValue()",
    "[class]": "classes()",
  },
})
export class Link<T extends string = string> {
  // Written out so the published declaration keeps RouteLocation, which typegen fills in, instead of its expansion.
  readonly to: InputSignal<CheckedTarget<T> | RouteLocation> = input.required<CheckedTarget<T> | RouteLocation>({
    alias: "hamurLink",
  })
  readonly replace = input(false, { transform: booleanAttribute })
  readonly prefetch = input<boolean | undefined, unknown>(undefined, { transform: optionalBoolean })
  readonly prefetchOn = input<PrefetchOn>()
  readonly prefetchDelay = input<number | undefined, unknown>(undefined, {
    transform: (value: unknown) => (value === undefined ? undefined : numberAttribute(value)),
  })
  readonly viewTransition = input<ViewTransitionCall>()
  readonly query = input<Query>()
  readonly state = input<Record<string, unknown>>()
  readonly relative = input<"route">()
  readonly mask = input<string>()
  readonly unmaskOnReload = input<boolean | undefined, unknown>(undefined, { transform: optionalBoolean })
  readonly activeClass = input<string>()
  readonly exactActiveClass = input<string>()
  readonly pendingClass = input<string>()
  readonly prefetchedClass = input<string>()
  readonly ariaCurrentValue = input<AriaCurrent>("page")
  readonly external = input(false, { transform: booleanAttribute })
  readonly noRel = input(false, { transform: booleanAttribute })
  readonly scroll = input<boolean | undefined, unknown>(undefined, { transform: optionalBoolean })
  readonly keepFocus = input(false, { transform: booleanAttribute })
  readonly beforeNavigate = output<Navigation>()

  private readonly app = inject(HAMUR_APP, { optional: true })
  private readonly route = inject(HAMUR_ROUTE, { optional: true })
  private readonly resolve = inject(HAMUR_HREF, { optional: true }) ?? detachedHref
  private readonly baseURL = inject(HAMUR_BASE_URL, { optional: true }) ?? "/"
  private readonly element = inject<ElementRef<HTMLAnchorElement>>(ElementRef).nativeElement
  private readonly rel = inject(new HostAttributeToken("rel"), { optional: true })
  private readonly target = inject(new HostAttributeToken("target"), { optional: true })
  private readonly given = inject(new HostAttributeToken("aria-current"), { optional: true })

  private readonly defaults = computed(() => linkDefaultsOf(this.app))
  private readonly classNames = computed(() => ({
    active: this.activeClass() ?? this.defaults().activeClass,
    exact: this.exactActiveClass() ?? this.defaults().exactActiveClass,
    pending: this.pendingClass() ?? this.defaults().pendingClass,
    prefetched: this.prefetchedClass() ?? this.defaults().prefetchedClass,
  }))
  private readonly linked = computed(() => {
    const route = this.route?.()
    const to = this.to() as string | RouteLocation
    return resolveLinkTarget(
      this.app,
      route ? searchTarget(relativeTarget(to, route, this.relative()), route, this.query()) : to,
      {
        replace: this.replace(),
        prefetch: this.prefetch(),
        prefetchOn: this.prefetchOn(),
        external: this.external(),
        scroll: this.scroll(),
        mask: this.mask(),
        ...(this.target === null ? {} : { target: this.target }),
      },
      this.resolve,
      this.external(),
    )
  })
  private readonly matched = computed(() => {
    const route = this.route?.()
    const target = this.linked().to
    if (!route) return { active: false, exact: false }
    return linkState(typeof target === "string" ? target : withoutBase(this.href(), this.baseURL), route)
  })

  /** The based `href` of the link. */
  readonly href = computed(() => this.resolve(this.linked().to))
  protected readonly ariaCurrent = computed(
    () => this.given ?? (this.matched().exact ? this.ariaCurrentValue() : undefined),
  )
  protected readonly keepFocusValue = computed(() => (this.keepFocus() ? "" : undefined))
  protected readonly classes = computed(() => {
    const { active, exact } = this.matched()
    return [active && this.classNames().active, exact && this.classNames().exact].filter(Boolean).join(" ")
  })
  private readonly attrs = computed(() => {
    const defaults = this.defaults()
    return linkAttributes({
      href: this.href(),
      external: this.external(),
      ...linkPrefetchProps({ prefetch: this.prefetch(), prefetchOn: this.prefetchOn() }, defaults),
      replace: this.replace(),
      viewTransition: this.viewTransition(),
      pendingClass: this.classNames().pending,
      trim: !!this.query() || isQueryLocation(this.to()),
      mask: this.mask() === undefined ? undefined : this.resolve(this.mask()!),
      unmaskOnReload: this.unmaskOnReload(),
      rel: this.rel ?? undefined,
      target: this.target ?? undefined,
      noRel: this.noRel(),
      prefetchedClass: this.classNames().prefetched,
      scroll: this.scroll(),
      prefetchDelay: this.prefetchDelay() ?? defaults.prefetchDelay,
      externalRelAttribute: defaults.externalRelAttribute,
    })
  })

  constructor() {
    const { beforeNavigate } = this
    const subscribe = beforeNavigate.subscribe.bind(beforeNavigate)
    let listened = false
    const write = () =>
      setLinkState(this.element, this.state(), listened ? (navigation) => beforeNavigate.emit(navigation) : undefined)
    // An output does not tell whether it has a listener, and a link with a hook of its own fetches nothing ahead.
    beforeNavigate.subscribe = (listener) => {
      listened = true
      untracked(write)
      return subscribe(listener)
    }
    effect(write)
    inject(DestroyRef).onDestroy(() => setLinkState(this.element, undefined))
  }

  protected attr(name: string): string | undefined {
    return this.attrs()[name] ?? (name === "rel" ? (this.rel ?? undefined) : undefined)
  }
}

/** The `LinkSlot` of a link to `to`, for an element that renders its own `<a>`; `app.link` sets its defaults. */
export function injectLink<T extends string = string>(
  to: CheckedTarget<T> | RouteLocation | (() => CheckedTarget<T> | RouteLocation),
  options?: UseLinkOptions | (() => UseLinkOptions),
): Signal<LinkSlot> {
  assertInInjectionContext(injectLink)
  const app = inject(HAMUR_APP, { optional: true })
  const route = inject(HAMUR_ROUTE, { optional: true })
  const router = inject(HAMUR_ROUTER, { optional: true })
  const navigation = inject(HAMUR_NAVIGATION, { optional: true })
  const resolve = inject(HAMUR_HREF, { optional: true }) ?? detachedHref
  const baseURL = inject(HAMUR_BASE_URL, { optional: true }) ?? "/"
  return computed(() => {
    const given = (typeof options === "function" ? options() : options) ?? {}
    const defaults = linkDefaultsOf(app)
    const base = (typeof to === "function" ? to() : to) as string | RouteLocation
    const current = route?.()
    const searched = current ? searchTarget(relativeTarget(base, current, given.relative), current, given.query) : base
    const { to: target } = resolveLinkTarget(app, searched, given, resolve, given.external)
    const href = resolve(target)
    const state = current
      ? linkState(typeof target === "string" ? target : withoutBase(href, baseURL), current)
      : { active: false, exact: false }
    return createLinkSlot({
      href,
      to: target,
      attrs: linkAttributes({
        href,
        external: given.external,
        ...linkPrefetchProps({}, defaults),
        replace: given.replace,
        viewTransition: given.viewTransition,
        pendingClass: defaults.pendingClass,
        trim: !!given.query || isQueryLocation(base),
        ariaCurrent: state.exact ? "page" : undefined,
        prefetchedClass: defaults.prefetchedClass,
        scroll: given.scroll,
        keepFocus: given.keepFocus,
        prefetchDelay: defaults.prefetchDelay,
        externalRelAttribute: defaults.externalRelAttribute,
      }),
      active: state.active,
      exact: state.exact,
      pending: navigation ? linkPending(href, navigation(), baseURL) : false,
      external: given.external,
      options: {
        replace: given.replace,
        state: given.state,
        viewTransition: given.viewTransition,
        scroll: given.scroll === false ? false : undefined,
        keepFocus: given.keepFocus,
      },
      router,
    })
  })
}

/** Inside a `Link`'s content, whether a navigation to that link is in flight; `false` anywhere else. */
export function injectLinkStatus(): { pending: Signal<boolean> } {
  assertInInjectionContext(injectLinkStatus)
  const link = inject(LINK_HREF, { optional: true })
  const navigation = inject(HAMUR_NAVIGATION, { optional: true })
  const baseURL = inject(HAMUR_BASE_URL, { optional: true }) ?? "/"
  return { pending: computed(() => !!link && !!navigation && linkPending(link.href(), navigation(), baseURL)) }
}
