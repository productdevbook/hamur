import { addEventListener } from '@hamur/ui-utils/addEventListener'
import { mergeCleanups } from '@hamur/ui-utils/mergeCleanups'
import { ownerDocument, ownerWindow } from '@hamur/ui-utils/owner'
import { platform } from '@hamur/ui-utils/platform'
import { activeElement, closest, contains, getTarget } from '@hamur/ui-utils/shadowDom'
import { warn } from '@hamur/ui-utils/warn'
import { getNodeName, isHTMLElement } from '@floating-ui/utils/dom'
import { createFocusTrapChangeDetails, isFocusTrapEscapeKey, REASONS } from '@hamur/ui-core'
import { definePrimitive, defineOptions, opt } from '@hamur/ui-core/primitive/index'
import type { Context, PartContext, PartTree } from '@hamur/ui-core/primitive/index'
import { styleToString } from '@hamur/ui-core/props'
import { visuallyHidden } from '@hamur/ui-utils/visuallyHidden'
import type { FocusTrapChangeEventDetails } from '@hamur/ui-core'
import { isTypeableElement } from './popups/element'
import { enqueueFocus } from './popups/enqueueFocus'
import { isVirtualClick } from './popups/event'
import {
  addPreviouslyFocusedElement,
  focusReturnTarget,
  getFirstTabbableElement,
  getInitialFocusTarget,
  getInteractionType,
  returnFocusIn,
  getTrapEdgeTarget,
  getTrapEntryTarget,
  getTrapTabbables,
  isEmptyTrapTab,
  resolveFocusOption,
  resolveRef,
  restoreLostFocus,
} from './popups/focusScope'
import type { FocusOption, InteractionType } from './popups/focusScope'
import { markOthersInert } from './popups/markOthers'
import { focusGuardAria } from './popups/portalOwner'
import { isFocusable } from './popups/tabbable'
import { Frame, Timeout } from './popups/timeout'
import type { RefLike } from './popups/types'

/**
 * Focus Trap (`docs/design/log/focus-trap.md`, decision 54): a region that keeps keyboard focus
 * inside while active, with the rest of the page `inert` under `modal`. The adapters render the
 * region and its two focus guards and hold `active`; this controller does the rest on the shared
 * `popups/focusScope.ts`.
 */

export type FocusTrapInsideItem = Element | RefLike<Element | null> | null | undefined
export type FocusTrapInside = FocusTrapInsideItem[] | (() => FocusTrapInsideItem[])

export interface FocusTrapControllerParams {
  region: HTMLElement | null
  active: boolean
  modal: boolean
  inside: FocusTrapInside | undefined
  initialFocus: FocusOption | undefined
  finalFocus: FocusOption | undefined
  /** Called on Escape; the adapter keeps `active` unless `details.isCanceled`. */
  onActiveChange: (active: boolean, details: FocusTrapChangeEventDetails) => void
}

interface Session {
  region: HTMLElement
  doc: Document
  returnTarget: Element | null
  inside: Element[]
  insideListeners: (() => void) | null
  observer: MutationObserver | null
  lastFocused: Element | null
  marked: boolean
  markedModal: boolean
  unmark: (() => void) | null
}

function resolveInside(inside: FocusTrapInside | undefined): Element[] {
  const items = typeof inside === 'function' ? inside() : (inside ?? [])
  return items
    .map((item) => resolveRef(item))
    .filter((element): element is Element => element != null)
}

function isSameList(a: Element[], b: Element[]) {
  return a.length === b.length && a.every((element, index) => element === b[index])
}

const FRAME_ELEMENTS = new Set(['iframe', 'frame', 'object', 'embed'])

function isFrameElement(element: Element | null): element is Element {
  return element != null && FRAME_ELEMENTS.has(getNodeName(element))
}

function isGuard(element: Element | null) {
  return element != null && element.hasAttribute('data-base-ui-focus-guard')
}

function isStillFocusable(element: Element) {
  return (
    element.isConnected &&
    !closest(element, '[hidden],[inert]') &&
    !(element as HTMLElement).matches(':disabled')
  )
}

const OBSERVED_ATTRIBUTES = ['hidden', 'disabled', 'inert']

export class FocusTrapController {
  private interactionType: InteractionType = ''
  private virtualPress = false
  private pressedElement: Element | null = null
  private composing = false
  private session: Session | null = null
  private pendingReturn: { cancelled: boolean } | null = null

  private markFrame = new Frame()
  private restoreFrame = new Frame()
  private compositionTimeout = new Timeout()

  constructor(private getParams: () => FocusTrapControllerParams) {}

  dispose() {
    this.markFrame.cancel()
    this.restoreFrame.cancel()
    this.compositionTimeout.clear()
  }

  /** The region's own props: a tab stop for the initial focus fallback while active. */
  getRegionProps(active: boolean) {
    return active ? { tabIndex: -1 } : {}
  }

  /**
   * The interaction type for `initialFocus` and `finalFocus`: the last `pointerdown` or `keydown`
   * on the owner document while the region is mounted (capture phase). One effect, keyed on the
   * region.
   */
  connectTracking() {
    const { region } = this.getParams()
    if (!region) {
      return undefined
    }
    const doc = ownerDocument(region)

    const onPointerDown = (event: PointerEvent) => {
      this.virtualPress = isVirtualClick(event)
      this.interactionType = getInteractionType(event)
      this.pressedElement = getTarget(event) as Element | null
    }
    const onKeyDown = () => {
      this.virtualPress = false
      this.interactionType = 'keyboard'
    }

    return mergeCleanups(
      addEventListener(doc, 'pointerdown', onPointerDown, true),
      addEventListener(doc, 'keydown', onKeyDown, true),
    )
  }

  /**
   * Activation, while active: records the return target, focuses the initial element, marks the
   * outside under `modal`, and listens. The cleanup is the deactivation. One effect, keyed on the
   * region and `active`.
   */
  connect() {
    const params = this.getParams()
    const { region } = params
    if (!region || !params.active) {
      return undefined
    }

    if (this.pendingReturn) {
      this.pendingReturn.cancelled = true
      this.pendingReturn = null
    }

    const doc = ownerDocument(region)
    const focused = activeElement(doc)
    const session: Session = {
      region,
      doc,
      returnTarget: focused && focused !== doc.body ? focused : this.getPressedFocusable(doc),
      inside: resolveInside(params.inside),
      insideListeners: null,
      observer: null,
      lastFocused: null,
      marked: false,
      markedModal: false,
      unmark: null,
    }
    this.session = session
    addPreviouslyFocusedElement(session.returnTarget)

    this.checkActivation(session, params.modal)

    const listeners = mergeCleanups(
      addEventListener(region, 'keydown', this.handleKeyDown),
      addEventListener(region, 'compositionend', this.handleCompositionEnd),
      addEventListener(region, 'focusin', this.handleFocusIn),
      addEventListener(region, 'focusout', this.handleFocusOut),
    )
    this.listenInside(session)

    const initial = resolveFocusOption(params.initialFocus, this.interactionType)
    const sync = this.virtualPress
    this.virtualPress = false
    if (initial !== false && !this.isInside(session, focused)) {
      let target: HTMLElement | SVGElement = initial === true ? region : initial
      if (initial === true && this.interactionType !== 'touch') {
        target = getInitialFocusTarget(region, { autofocus: true, skipGuards: true })
      }
      void enqueueFocus(target, {
        sync,
        preventScroll: target === region,
        shouldFocus: () => {
          if (this.session !== session) {
            return false
          }
          // Focus the user moved meanwhile, inside or out, is kept.
          const current = activeElement(doc)
          return (
            current == null || current === doc.body || current === focused || current === target
          )
        },
      })
    }

    if (sync) {
      this.mark(session)
    } else {
      this.markFrame.request(() => this.mark(session))
    }

    return () => {
      listeners()
      this.deactivate(session)
    }
  }

  /**
   * After each commit while active: a change of `modal` or of the `inside` elements re-marks the
   * outside without moving focus, and the `inside` listeners follow the elements.
   */
  sync() {
    const session = this.session
    if (!session) {
      return
    }
    const params = this.getParams()
    const inside = resolveInside(params.inside)
    const insideChanged = !isSameList(inside, session.inside)
    if (insideChanged) {
      session.inside = inside
      this.listenInside(session)
      this.checkInside(session)
    }
    if (session.marked && (insideChanged || params.modal !== session.markedModal)) {
      this.mark(session)
    }
  }

  handleBeforeGuardFocus = (event: FocusEvent) => {
    this.handleGuardFocus(event, true)
  }

  handleAfterGuardFocus = (event: FocusEvent) => {
    this.handleGuardFocus(event, false)
  }

  // -------------------------------------------------------------------------------------------
  // Activation and deactivation
  // -------------------------------------------------------------------------------------------

  /** The closest focusable ancestor of the last pressed element: Safari does not focus a button. */
  private getPressedFocusable(doc: Document) {
    const pressed = this.pressedElement
    if (!pressed?.isConnected || ownerDocument(pressed) !== doc) {
      return null
    }
    for (let node: Element | null = pressed; node; node = node.parentElement) {
      if (isFocusable(node)) {
        return node
      }
    }
    return null
  }

  /** Marks (new marks first, then the old ones undone, so the counters never reach zero between). */
  private mark(session: Session) {
    if (this.session !== session) {
      return
    }
    const { modal } = this.getParams()
    const previous = session.unmark
    session.unmark = modal
      ? markOthersInert([session.region, ...session.inside], { shadowRoots: true })
      : null
    previous?.()
    session.marked = true
    session.markedModal = modal
  }

  private deactivate(session: Session) {
    if (this.session === session) {
      this.session = null
    }
    this.markFrame.cancel()
    this.restoreFrame.cancel()
    session.insideListeners?.()
    session.insideListeners = null
    session.observer?.disconnect()
    session.observer = null

    const params = this.getParams()
    const { doc, region } = session
    const wasModal = session.markedModal || params.modal

    const focusedAtDeactivation = activeElement(doc)
    const focusInside = this.isInside(session, focusedAtDeactivation)

    if (
      platform.engine.webkit &&
      focusInside &&
      isHTMLElement(focusedAtDeactivation) &&
      isTypeableElement(focusedAtDeactivation) &&
      contains(region, focusedAtDeactivation)
    ) {
      focusedAtDeactivation.blur()
    }

    session.unmark?.()
    session.unmark = null

    const closeType = this.interactionType
    const resolved = resolveFocusOption(params.finalFocus, closeType)
    let target: Element | null = null
    if (resolved === true) {
      target = session.returnTarget
    } else if (resolved !== false) {
      target = resolved
    }
    const shouldReturn =
      focusInside || focusedAtDeactivation == null || focusedAtDeactivation === doc.body || wasModal

    const job = { cancelled: false }
    this.pendingReturn = job
    queueMicrotask(() => {
      if (this.pendingReturn === job) {
        this.pendingReturn = null
      }
      if (job.cancelled || !shouldReturn) {
        return
      }
      const element = getFirstTabbableElement(
        resolved === true ? returnFocusIn(doc, target, null, false) : target,
      )
      if (isHTMLElement(element) && element.ownerDocument === doc) {
        focusReturnTarget(element, closeType)
      }
    })
  }

  // -------------------------------------------------------------------------------------------
  // Containers
  // -------------------------------------------------------------------------------------------

  private getContainers(session: Session) {
    return [session.region, ...session.inside]
  }

  private isInside(session: Session, node: Element | null) {
    return (
      node != null &&
      this.getContainers(session).some(
        (container) => container === node || contains(container, node),
      )
    )
  }

  private listenInside(session: Session) {
    session.insideListeners?.()
    session.insideListeners = mergeCleanups(
      ...session.inside.flatMap((element) => [
        addEventListener(element, 'keydown', this.handleKeyDown),
        addEventListener(element, 'compositionend', this.handleCompositionEnd),
      ]),
    )

    session.observer?.disconnect()
    const view = ownerWindow(session.region)
    if (typeof view.MutationObserver !== 'function') {
      session.observer = null
      return
    }
    const observer = new view.MutationObserver(() => this.handleMutation(session))
    this.getContainers(session).forEach((container) => {
      observer.observe(container, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: OBSERVED_ATTRIBUTES,
      })
    })
    session.observer = observer
  }

  // -------------------------------------------------------------------------------------------
  // Keys
  // -------------------------------------------------------------------------------------------

  private handleKeyDown = (event: KeyboardEvent) => {
    const session = this.session
    if (!session) {
      return
    }
    if (event.key === 'Tab') {
      this.handleTab(event, session)
    } else if (event.key === 'Escape') {
      this.handleEscape(event)
    }
  }

  private handleTab(event: KeyboardEvent, session: Session) {
    if (event.defaultPrevented) {
      return
    }
    const containers = this.getContainers(session)
    if (isEmptyTrapTab(event, containers)) {
      event.preventDefault()
      return
    }
    const active = getTarget(event) as Element | null
    const backward = event.shiftKey
    // The region's first child is the before guard: a Tab from the region goes to its first control.
    const next =
      !backward && active === session.region
        ? getTrapEntryTarget(containers, 0, false)
        : getTrapEdgeTarget(containers, active, backward)
    if (next && next !== active) {
      event.preventDefault()
      next.focus()
    }
  }

  private handleEscape(event: KeyboardEvent) {
    if (!isFocusTrapEscapeKey(event, this.composing)) {
      return
    }
    const details = createFocusTrapChangeDetails(event)
    this.getParams().onActiveChange(false, details)
    if (details.isCanceled) {
      return
    }
    event.preventDefault()
    if (!details.isPropagationAllowed) {
      event.stopPropagation()
    }
  }

  private handleCompositionEnd = () => {
    // Safari fires `compositionend` before `keydown`: the Escape that ends a composition is ignored.
    this.composing = true
    this.compositionTimeout.start(platform.engine.webkit ? 5 : 0, () => {
      this.composing = false
    })
  }

  // -------------------------------------------------------------------------------------------
  // Focus
  // -------------------------------------------------------------------------------------------

  private handleGuardFocus(event: FocusEvent, before: boolean) {
    const session = this.session
    if (!session) {
      return
    }
    const related = event.relatedTarget as Element | null
    // Focus that leaves a child frame comes with no related target.
    const fromInside = related
      ? this.isInside(session, related)
      : isFrameElement(session.lastFocused) && contains(session.region, session.lastFocused)
    const containers = this.getContainers(session)

    let target: HTMLElement | SVGElement | null
    if (fromInside) {
      target = before
        ? getTrapEntryTarget(containers, containers.length - 1, true)
        : getTrapEntryTarget(containers, 1 % containers.length, false)
    } else {
      const list = getTrapTabbables(session.region)
      target = (before ? list[0] : list[list.length - 1]) ?? session.region
    }
    target?.focus()
  }

  private handleFocusIn = (event: FocusEvent) => {
    const session = this.session
    const target = getTarget(event) as Element | null
    if (session && !isGuard(target)) {
      session.lastFocused = target
    }
  }

  private handleFocusOut = (event: FocusEvent) => {
    const session = this.session
    if (!session || event.relatedTarget != null) {
      return
    }
    const target = getTarget(event) as Element | null
    queueMicrotask(() => {
      if (this.session !== session) {
        return
      }
      const current = activeElement(session.doc)
      if (current && current !== session.doc.body) {
        if (contains(session.region, current)) {
          session.lastFocused = current
        }
        return
      }
      if (target && !isStillFocusable(target)) {
        this.restoreLostFocus(session)
      } else {
        session.lastFocused = null
      }
    })
  }

  /** HTML's removal fixup fires no `focusout`: a removed, hidden or disabled focus is seen here. */
  private handleMutation(session: Session) {
    if (this.session !== session) {
      return
    }
    const last = session.lastFocused
    if (!last || isStillFocusable(last)) {
      return
    }
    const current = activeElement(session.doc)
    if (current == null || current === session.doc.body || current === last) {
      this.restoreLostFocus(session)
    }
  }

  private restoreLostFocus(session: Session) {
    session.lastFocused = null
    restoreLostFocus(session.region, this.restoreFrame, { preventScroll: true })
  }

  // -------------------------------------------------------------------------------------------
  // Development warnings
  // -------------------------------------------------------------------------------------------

  private checkActivation(session: Session, modal: boolean) {
    if (process.env.NODE_ENV === 'production') {
      return
    }
    const { region } = session
    const parent = region.parentNode
    if (closest(parent, '[inert]')) {
      warn(
        '<FocusTrap> was activated inside an `inert` element, so focus cannot enter it and the ' +
          'trap holds nothing. Activate it once the ancestor is no longer inert, or move it out.',
      )
    }
    this.checkInside(session)
    if (
      modal &&
      this.getContainers(session).every(
        (container, index) => getTrapTabbables(container, index > 0).length === 0,
      )
    ) {
      warn(
        '<FocusTrap> is modal but has nothing tabbable inside, so a keyboard user has no control ' +
          'to leave by, and touch screen readers have no Escape key. Render a control that ends ' +
          'the trap inside it.',
      )
    }
  }

  private checkInside(session: Session) {
    if (process.env.NODE_ENV === 'production') {
      return
    }
    const { region } = session
    if (session.inside.some((element) => contains(element, region) || contains(region, element))) {
      warn(
        '<FocusTrap> received an `inside` element that contains the region or is inside it. ' +
          '`inside` is for parts of the trap outside its own element: pass only those.',
      )
    }
  }
}

interface FocusTrapRuntime {
  readonly controller: FocusTrapController
  region: HTMLElement | null
}

const runtimes = new WeakMap<object, FocusTrapRuntime>()

/**
 * The instance's controller, made once: a renderer that keeps a destroyed instance (StrictMode)
 * builds the api again, while the region stays bound to the controller it was given.
 */
function runtimeOf(context: Context<typeof focusTrapOptions, {}>): FocusTrapRuntime {
  let runtime = runtimes.get(context.instance)
  if (!runtime) {
    const options = () => context.options
    const made: FocusTrapRuntime = {
      region: null,
      controller: new FocusTrapController(() => ({
        region: made.region,
        active: context.state.active,
        modal: options().modal,
        inside: options().inside,
        initialFocus: options().initialFocus,
        finalFocus: options().finalFocus,
        onActiveChange: (next, details) => {
          context.change('active', next, { reason: details.reason, shared: details as never })
        },
      })),
    }
    runtime = made
    runtimes.set(context.instance, runtime)
  }
  return runtime
}

const focusTrapOptions = /* @__PURE__ */ defineOptions({
  active: /* @__PURE__ */ opt.boolean({
    controlled: true,
    default: true,
    reasons: [REASONS.escapeKey],
    doc: 'Whether the trap is active. To render an uncontrolled trap, use `defaultActive` instead.',
  }),
  modal: /* @__PURE__ */ opt.boolean({
    default: true,
    doc: 'Whether the rest of the page is `inert` while the trap is active.',
  }),
  inside: /* @__PURE__ */ opt.value<FocusTrapInside | undefined>({
    doc: 'Elements that belong to the trap though they are outside its element.',
  }),
  initialFocus: /* @__PURE__ */ opt.value<FocusOption | undefined>({
    default: true,
    doc: 'Determines the element to focus when the trap activates.',
  }),
  finalFocus: /* @__PURE__ */ opt.value<FocusOption | undefined>({
    default: true,
    doc: 'Determines the element to focus when the trap deactivates.',
  }),
})

export interface FocusTrapApi {
  /** The trap's controller: the activation, the keys, the guards and the marks. */
  readonly controller: FocusTrapController
  /** The region's element (the root's `bind`): tracks, activates while active, follows changes. */
  attach(element: HTMLElement, part: PartContext): () => void
}

const GUARD_STYLE = /* @__PURE__ */ styleToString(visuallyHidden as Record<string, unknown>)

const guard = (before: boolean) => ({
  attrs: {
    tabindex: '0',
    'aria-hidden': () => (focusGuardAria() as { 'aria-hidden'?: string })['aria-hidden'],
    role: () => (focusGuardAria() as { role?: string }).role,
    'data-base-ui-focus-guard': '',
    style: GUARD_STYLE,
  },
  present: (state: { active: boolean }) => state.active,
  on: {
    focus: (event: FocusEvent, part: PartContext<any, any, FocusTrapApi>) =>
      before
        ? part.api.controller.handleBeforeGuardFocus(event)
        : part.api.controller.handleAfterGuardFocus(event),
  },
})

/**
 * Focus Trap as a primitive (01 · The primitive, decision 54): the region (`root`), a tab stop
 * with `data-active` while active, and the two focus guards the renderer renders as its first and
 * last children while active. `FocusTrapController` is the runtime: the region's `bind` gives it
 * the element, activates it while `active` holds, and syncs `modal` and `inside` after each commit.
 */
export const focusTrapPrimitive = /* @__PURE__ */ definePrimitive({
  name: 'focus-trap',
  options: focusTrapOptions,
  api: (context): FocusTrapApi => {
    const runtime = runtimeOf(context)
    context.own(() => runtime.controller.dispose())
    return {
      controller: runtime.controller,
      attach(element, part) {
        runtime.region = element
        const stopTracking = runtime.controller.connectTracking()
        let active = false
        let deactivate: (() => void) | undefined
        const sync = () => {
          const next = Boolean((part.state as { active: boolean }).active)
          if (next !== active) {
            deactivate?.()
            active = next
            deactivate = runtime.controller.connect()
          }
          runtime.controller.sync()
        }
        sync()
        const stopProps = part.watchProps?.(sync)
        return () => {
          stopProps?.()
          deactivate?.()
          stopTracking?.()
          if (runtime.region === element) runtime.region = null
        }
      },
    }
  },
  slots: (slot) => ({
    root: slot({
      attrs: {
        tabindex: (state) => (state.active ? '-1' : undefined),
        'data-active': (state) => (state.active ? '' : undefined),
      },
      bind: (el, part) => part.api.attach(el as HTMLElement, part),
      // The region follows `modal` and `inside` after each commit: its state reads them.
      state: (state, options) => {
        void options.inside
        return { active: state.active, modal: options.modal }
      },
    }),
    beforeGuard: slot(guard(true)),
    afterGuard: slot(guard(false)),
  }),
})

/** The element each part renders as (`scripts/ui/gen-parts.ts`). */
export const focusTrapTags = { root: 'div', beforeGuard: 'span', afterGuard: 'span' } as const

export const focusTrapTree: PartTree = {
  component: 'FocusTrap',
  root: {
    part: 'FocusTrap',
    options: true,
    bind: { active: 'active' },
    handlers: { onActiveChange: 'active?' },
    children: [
      { part: 'input', props: { 'aria-label': 'Name' } },
      { part: 'button', props: { type: 'button' }, children: ['Close'] },
    ],
  },
}
