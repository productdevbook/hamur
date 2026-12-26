import {
  ApplicationRef,
  DestroyRef,
  ElementRef,
  InjectionToken,
  Injector,
  TemplateRef,
  ViewContainerRef,
  afterNextRender,
  afterRenderEffect,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core'
import type { Provider, Signal, Type } from '@angular/core'
import { mergeClassNames } from '@hamur/ui-core'
import { awakeApi as runtimeOf } from '@hamur/ui-core/primitive/index'
import type { AnyInstance, Primitive } from '@hamur/ui-core/primitive/index'
import { warnOnButtonMismatch } from '@hamur/ui-dom'
import { DISMISS_CAPTURE_EVENT_TYPES, DISMISS_CAPTURE_KEYS } from '@hamur/ui-dom/popups/dismiss'
import { ownerVisuallyHidden, placeAfterPortalNode } from '@hamur/ui-dom/popups/portalOwner'
import { addEventListener } from '@hamur/ui-utils/addEventListener'
import { NOOP } from '@hamur/ui-utils/empty'
import { mergeCleanups } from '@hamur/ui-utils/mergeCleanups'
import { injectDefaultInputs, type PositionerDefaultInputs } from './defaultInputs'
import { injectDirection } from './direction'
import { usePopupDisabledGuard } from './disabledGuard'
import { createFocusGuard } from './focusGuard'
import { createBaseUiId } from './ids'
import { PORTAL_CONTEXT, useFloatingPortal } from './portal'
import type { FloatingPortalHandle } from './portal'
import {
  createRoot,
  derived,
  evaluation,
  bindSlot,
  injectPart,
  injectRoot,
  instanceOf,
  pascal,
  popupCapability,
  renderNow,
  tokenOf,
} from './primitive'
import type { PartHooks, PartRef, Root } from './primitive'
import type { anchoredKit } from './primitive-popup-anchored'
import { INSIDE_PRESS_SCOPE, insidePressScopeProvider } from './insidePressScope'
import { FLOATING_TREE, FloatingTreeStore } from './tree'
import type { FloatingNodeContext } from './tree'

type Props = Record<string, any>
type Inputs = Record<string, (() => any) | undefined>

interface Handle {
  readonly instance: AnyInstance | null
  subscribeStore(listener: () => void): () => void
  attach(instance: AnyInstance): () => void
  registerTrigger(id: string, element: Element): () => void
}

export const scopes = new WeakMap<
  object,
  { node?: FloatingNodeContext; portal?: FloatingPortalHandle }
>()
export const POPUP_PORTAL = new InjectionToken<FloatingPortalHandle>('BaseUiPopupPortal')
export const POPUP_POSITIONER = new InjectionToken<true | null>('BaseUiPopupPositioner')

export function providePopupRoot(primitive: Primitive): Provider[] {
  const positioner = { provide: POPUP_POSITIONER, useValue: null }
  const providers: Provider[] = [insidePressScopeProvider, positioner]
  if (popupCapability(primitive).tree === false) return providers
  const useFactory = () =>
    inject(tokenOf(primitive), { optional: true, skipSelf: true })
      ? inject(FLOATING_TREE, { skipSelf: true })
      : signal(new FloatingTreeStore()).asReadonly()
  return [...providers, { provide: FLOATING_TREE, useFactory }]
}

export const providePopupPortal = (self: () => Type<object>): Provider[] =>
  [PORTAL_CONTEXT, POPUP_PORTAL].map((provide) => ({
    provide,
    useFactory: () => scopes.get(inject(self()))!.portal,
  }))

export interface PopupPartRef extends PartRef {
  readonly payload: Signal<unknown>
  store(): any
  init(): void
}

/** React renders at the end of a discrete event; the popup's focus then reads the new DOM. */
function renderAfter(...types: string[]): NonNullable<PartHooks['bound']> {
  const render = renderNow(inject(ApplicationRef))
  return (_, element) =>
    mergeCleanups(...types.map((type) => addEventListener(element, type, render)))
}

function triggerRoot(primitive: Primitive, inputs: Inputs, component: string) {
  const enclosing = inject(tokenOf(primitive), { optional: true })
  const handle = (): Handle | undefined => inputs.handle?.()
  const version = signal(0)
  effect((onCleanup) => {
    const current = handle()
    if (current) onCleanup(current.subscribeStore(() => version.update((count) => count + 1)))
  })
  const attached = computed(() => (version(), handle()?.instance ?? null))
  const base = enclosing ?? createRoot(primitive, 'detached')
  const root: Root = {
    ...base,
    options: undefined,
    get instance() {
      return attached() ?? instanceOf(base)
    },
    set instance(_) {},
  }
  const check = () => {
    if (!enclosing && !handle()) {
      throw new Error(
        popupCapability(primitive).nest != null && component !== 'Menu'
          ? `Base UI: <${component}.Trigger> must be used within <${component}.Root> or provided with a handle.`
          : `Base UI: <${component}.Trigger> must be either used within a <${component}.Root> component or provided with a handle.`,
      )
    }
  }
  return { root, check }
}

function rootHooks(primitive: Primitive, inputs: Inputs, added?: () => Props | undefined) {
  const root = inject(tokenOf(primitive))
  const enclosing = popupCapability(primitive).nest
    ? inject(tokenOf(primitive), { optional: true, skipSelf: true })
    : null
  const tree = inject(FLOATING_TREE, { optional: true })
  const direction = injectDirection()
  const render = renderNow(inject(ApplicationRef))
  const base = {
    flushSync(fn: () => void) {
      const own = (added?.() as Props | undefined)?.flushSync
      return own ? own(fn, render) : (fn(), render())
    },
    get tree() {
      return tree?.() ?? undefined
    },
    get rtl() {
      return direction() === 'rtl'
    },
    get parent() {
      const own = added?.()
      return own && 'parent' in own ? own.parent : enclosing ? instanceOf(enclosing) : undefined
    },
  }
  const renderer = new Proxy(base, { get: (t: any, k: string) => (k in t ? t[k] : added?.()?.[k]) })
  let attachedHandle: Handle | undefined
  let detach: (() => void) | undefined
  const attach = () => {
    const handle = inputs.handle?.()
    if (handle !== attachedHandle) {
      detach?.()
      attachedHandle = handle
      detach = handle?.attach(instanceOf(root))
    }
  }
  // After the first render: the server and the render that hydrates show a detached trigger closed.
  let rendered = false
  afterNextRender(() => ((rendered = true), attach()))
  effect(() => (inputs.handle?.(), untracked(() => rendered && attach())))
  inject(DestroyRef).onDestroy(() => detach?.())
  const payload = derived(root, (instance, tracker) => instance.view(tracker).state.payload)
  return {
    renderer,
    payload: computed(() => payload().value),
    store: () => (instanceOf(root).api as Props).store,
  }
}

export function injectPopupPart(
  primitive: Primitive,
  slot: string | null,
  owner: object,
  extra: PartHooks = (owner as { partHooks?(): PartHooks }).partHooks?.() ?? {},
  kit?: typeof anchoredKit,
): PopupPartRef {
  const inputs = owner as Inputs
  const component = pascal(popupCapability(primitive).nest ?? primitive.name)
  const hooks: { -readonly [K in keyof PartHooks]: PartHooks[K] } = { ...extra }
  const element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  let init = NOOP
  let store: () => unknown = NOOP
  let payload: Signal<unknown> = signal(undefined)

  if (slot === null) {
    const root = rootHooks(primitive, inputs, () => extra.options?.().renderer as Props | undefined)
    hooks.options = () => ({ ...extra.options?.(), renderer: root.renderer })
    ;({ payload, store } = root)
  } else {
    if (slot !== 'trigger' && extra.root === undefined) injectRoot(primitive)
    const own = createBaseUiId()
    const key = () => inputs.id?.() ?? own
    const defaults = injectDefaultInputs<PositionerDefaultInputs>(owner.constructor as never)
    if (slot === 'trigger') {
      const trigger = triggerRoot(primitive, inputs, component)
      hooks.root = trigger.root
      hooks.bound = renderAfter('click', 'keydown', 'pointerdown', 'mousedown')
      init = trigger.check
      if (element.tagName === 'BUTTON' && !element.hasAttribute('type')) {
        element.setAttribute('type', 'button')
      }
      effect((onCleanup) => {
        const handle = inputs.handle?.() as Handle | undefined
        if (handle) onCleanup(handle.registerTrigger(key(), element))
      })
    } else if (slot === 'close') {
      hooks.bound = renderAfter('click')
    } else if (slot === 'positioner') {
      kit?.positioner(owner, hooks, primitive)
      const host = defaults.positionerProps
      if (host) {
        const injector = inject(Injector)
        const props = hooks.props
        hooks.props = (attrs) => ({ ...injector.get(host()).positionerProps(), ...props?.(attrs) })
      }
    } else if (extra.root !== null && (slot === 'popup' || (slot === 'viewport' && !extra.bound))) {
      kit?.within(component)
      if (slot === 'popup') popup(hooks)
      else kit?.viewport(primitive)
    }
    if ('key' in primitive.slots[slot].props) {
      hooks.props = (authored) => ({ key: key(), ...extra.props?.(authored) })
    }
    hooks.defaults = { ...extra.defaults, ...defaults }
    // A title or description mounted again is a new element with a new id, as upstream's `useBaseUiId`.
    if (slot === 'title' || slot === 'description') hooks.defaults = { ...hooks.defaults, id: own }
  }

  const part = injectPart(primitive, slot, owner, hooks)
  if (slot !== null) {
    const record = primitive.slots[slot]
    if (record.press.length)
      usePopupDisabledGuard(element, inputs, part, slot, 'focusableWhenDisabled' in record.props)
    if ('nativeButton' in record.props && process.env.NODE_ENV !== 'production') {
      const native = () => Boolean(inputs.nativeButton?.())
      afterNextRender(() => warnOnButtonMismatch(element, untracked(native)))
    }
  }
  return { ...part, payload, init, store }
}

function popup(hooks: PartHooks) {
  const scope = inject(INSIDE_PRESS_SCOPE)
  Object.assign(hooks, {
    bound(instance: AnyInstance, element: HTMLElement) {
      const runtime = runtimeOf(instance)
      if (!runtime) return undefined
      const handlers: Props | undefined = runtime.reactTreeProps
      if (handlers) scope.floating = handlers
      const stops = handlers
        ? DISMISS_CAPTURE_KEYS.map((key) =>
            addEventListener(element, DISMISS_CAPTURE_EVENT_TYPES[key], handlers[key], true),
          ).concat(addEventListener(element, 'keydown', handlers.onKeyDown))
        : []
      queueMicrotask(() => runtimeOf(instance)?.committed())
      return () => {
        mergeCleanups(...stops)()
        if (scope.floating === handlers) scope.floating = undefined
      }
    },
  })
}

const elementOf = (value: unknown) => (value instanceof ElementRef ? value.nativeElement : value)
/** A container as dom and the portal read it: an `ElementRef` as its element, also behind a getter. */
const portalContainer = (value: unknown) =>
  typeof value === 'function' ? () => elementOf(value()) : elementOf(value)

export function injectPopupPortal(
  primitive: Primitive,
  slot: string,
  owner: object,
  root = injectRoot(primitive),
): PartRef & { readonly portal: FloatingPortalHandle } {
  const inputs = owner as Inputs
  const viewContainer = inject(ViewContainerRef)
  const slotProps = computed<Props>(() => ({
    keepMounted: inputs.keepMounted?.(),
    container: portalContainer(inputs.container?.()),
  }))
  const evaluated = evaluation(root, slot, slotProps)
  const state = computed(() => evaluated.result().state)
  const portal = useFloatingPortal({
    template: inject(TemplateRef),
    viewContainer,
    present: evaluated.present,
    container: () => portalContainer(inputs.container?.()),
    getProps() {
      const attrs: Props = { ...evaluated.attrs(), ...inputs.attrs?.() }
      const className = inputs.className?.()
      const style = inputs.styleFn?.()
      return {
        ...attrs,
        className: mergeClassNames(
          attrs.className,
          (typeof className === 'function' ? className(state()) : className) ?? undefined,
        ),
        style: typeof style === 'function' ? style(state()) : undefined,
      }
    },
  })
  scopes.set(owner, { portal })

  const guards = derived(root, (instance, tracker) => Boolean(instance.view(tracker).state.guards))
  afterRenderEffect((onCleanup) => {
    const node = portal.portalNode()
    const runtime = guards().value && node ? runtimeOf(instanceOf(root)) : null
    if (!node || !runtime) return
    const doc = node.ownerDocument
    const { portalGuards } = runtime
    const before = createFocusGuard(doc, 'outside', (event) => portalGuards.beforeOutside(event))
    const after = createFocusGuard(doc, 'outside', (event) => portalGuards.afterOutside(event))
    const owned = doc.createElement('span')
    owned.setAttribute('aria-owns', node.id)
    if (runtime.ownerRole) owned.setAttribute('role', runtime.ownerRole)
    Object.assign(owned.style, ownerVisuallyHidden)
    ;(viewContainer.element.nativeElement as ChildNode).before(before, owned, after)
    placeAfterPortalNode(node, [before, owned, after])
    const { refs } = portalGuards
    refs.beforeOutsideRef.current = before
    refs.afterOutsideRef.current = after
    onCleanup(() => {
      before.remove()
      owned.remove()
      after.remove()
      refs.beforeOutsideRef.current = refs.afterOutsideRef.current = null
    })
  })

  bindSlot(root, slot, portal.portalNode, slotProps, undefined, {
    presence: false,
    early: true,
  })

  return {
    attrs: evaluated.attrs,
    attr: (name: string) => evaluated.attrs()[name],
    id: signal(undefined),
    state,
    inputElement: () => null,
    portal,
  }
}
