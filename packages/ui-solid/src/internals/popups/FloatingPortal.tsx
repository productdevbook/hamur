import {
  createContext,
  createMemo,
  createSignal,
  merge,
  omit,
  Show,
  untrack,
  useContext,
} from 'solid-js'
import type { JSX } from '@solidjs/web'
import { isServer, Portal } from '@solidjs/web'
import { createChangeEventDetails, REASONS, styleToString } from '@hamur/ui-core'
import { addEventListener } from '@hamur/ui-utils/addEventListener'
import { mergeCleanups } from '@hamur/ui-utils/mergeCleanups'
import { ownerVisuallyHidden } from '@hamur/ui-dom/popups/portalOwner'
import {
  disableFocusInside,
  enableFocusInside,
  getNextTabbable,
  getPreviousTabbable,
  isOutsideEvent,
} from '@hamur/ui-dom/popups/tabbable'
import { Element } from '../Element'
import type { PartProps } from '../Element'
import { useBaseUiId } from '../ids'
import { createEffectOn, watchPre } from './effects'
import { FocusGuard, placePortalInDeclaringElement } from './FocusGuard'
import { usePortalBubbling } from './bubbling'

export interface FocusManagerState {
  modal: boolean
  open: boolean
  closeOnFocusOut: boolean
  domReference: Element | null
  onOpenChange(open: boolean, details: unknown): void
}

export interface PortalContextValue {
  readonly portalNode: HTMLElement | null
  beforeInsideRef: { current: HTMLElement | null }
  afterInsideRef: { current: HTMLElement | null }
  beforeOutsideRef: { current: HTMLElement | null }
  afterOutsideRef: { current: HTMLElement | null }
  setFocusManagerState(state: FocusManagerState | null): void
}

export const PortalContext = createContext<PortalContextValue | null>(null)

export const usePortalContext = () => useContext(PortalContext)

/** The context of a portal that only gives nested portals its node. */
export function nodePortalContext(node: () => HTMLElement | null): PortalContextValue {
  return {
    get portalNode() {
      return node()
    },
    beforeInsideRef: { current: null },
    afterInsideRef: { current: null },
    beforeOutsideRef: { current: null },
    afterOutsideRef: { current: null },
    setFocusManagerState() {},
  }
}

export interface FloatingPortalProps extends PartProps<Record<string, never>> {
  /**
   * The container to render the portal into: an element, a shadow root, `{ current }` of either,
   * or `null` to render nothing. Defaults to the parent portal's node or `document.body`.
   */
  container?: any
  portalOwnerRole?: string | undefined
  /**
   * Renders the portal node only, like upstream's `FloatingPortalLite`: no focus guards, no
   * context for portals below it, and elements inside stay tabbable.
   */
  lite?: boolean | undefined
  [attribute: string]: any
}

const CONSUMED = ['container', 'portalOwnerRole', 'lite']
const state = {} as Record<string, never>

/**
 * Renders its children into a `div[data-base-ui-portal]` in the container (Solid's `Portal`, which
 * adds only empty text markers), with the focus guards and the `aria-owns` owner after it while a
 * non-modal popup is open. Children render once the node exists, as in upstream.
 */
export function FloatingPortal(props: FloatingPortalProps) {
  const parent = usePortalContext()
  const lite = untrack(() => props.lite)
  const uniqueId = useBaseUiId()
  const [portalNode, setPortalNode] = createSignal<HTMLElement | null>(null)
  // Written by the focus manager while it is created (upstream's layout effect).
  const [focusManagerState, setFocusManagerState] = createSignal<FocusManagerState | null>(null, {
    ownedWrite: true,
  })
  const focusInsideDisabledRef = { current: false }

  const beforeOutside = { current: null as HTMLElement | null }
  const afterOutside = { current: null as HTMLElement | null }
  const context: PortalContextValue = {
    get portalNode() {
      return portalNode()
    },
    beforeInsideRef: { current: null },
    afterInsideRef: { current: null },
    beforeOutsideRef: beforeOutside,
    afterOutsideRef: afterOutside,
    setFocusManagerState(next) {
      setFocusManagerState(() => next)
    },
  }
  usePortalBubbling(portalNode)

  const resolveContainer = (): Element | null => {
    const value = props.container
    if (value === null) {
      return null
    }
    const resolved =
      value && typeof value === 'object' && 'current' in value ? value.current : value
    return resolved ?? parent?.portalNode ?? document.body
  }

  // Mounting into a known container in the first pass attaches the portal node with the Root's
  // own refs. An empty container ref waits for the effect below, as ancestors attach later. The
  // server renders no portal (it has no container), as upstream's portal appears after its
  // first effect.
  const [container, setContainer] = createSignal<Element | null>(
    untrack(() => {
      const value = props.container
      if (
        isServer ||
        typeof document === 'undefined' ||
        (value && typeof value === 'object' && 'current' in value && value.current === null)
      ) {
        return null
      }
      return resolveContainer()
    }),
  )

  // Refs of ancestors and later siblings attach after the body ran; a replaced container moves
  // the node.
  const syncContainer = () => {
    const next = resolveContainer()
    if (next !== container()) {
      setContainer(() => next)
    }
  }
  createEffectOn(() => [props.container, parent?.portalNode], syncContainer)

  createEffectOn(
    () => [portalNode(), focusManagerState()?.modal, props.lite],
    () => {
      const node = portalNode()
      if (!node || props.lite || focusManagerState()?.modal) {
        return undefined
      }
      // Elements inside are tabbable only once the portal has been focused.
      const onFocus = (event: FocusEvent) => {
        if (event.relatedTarget && isOutsideEvent(event)) {
          if (event.type === 'focusin') {
            if (focusInsideDisabledRef.current) {
              enableFocusInside(node)
              focusInsideDisabledRef.current = false
            }
          } else {
            disableFocusInside(node)
            focusInsideDisabledRef.current = true
          }
        }
      }
      return mergeCleanups(
        addEventListener(node, 'focusin', onFocus, true),
        addEventListener(node, 'focusout', onFocus, true),
      )
    },
  )

  watchPre(
    () => [focusManagerState()?.open, portalNode()] as const,
    ([open, node]) => {
      if (node && open === true && focusInsideDisabledRef.current) {
        enableFocusInside(node)
        focusInsideDisabledRef.current = false
      }
    },
  )

  const guards = createMemo(() => {
    const focusState = focusManagerState()
    return focusState != null && !focusState.modal && focusState.open && portalNode() != null
  })

  const part = merge(omit(props, ...CONSUMED, 'children'), {
    get children() {
      return <Show when={portalNode()}>{props.children as JSX.Element}</Show>
    },
  }) as PartProps<Record<string, never>> & Record<string, any>

  const nodeElement = () => (
    <Element
      tag="div"
      state={state}
      part={part}
      refs={[(element) => element && setPortalNode(() => element)]}
      props={() => [{ id: uniqueId(), 'data-base-ui-portal': '' }]}
    />
  )

  // The outside guards and the owner render where the portal is declared, as upstream's do; only
  // the node goes into the container.
  let ownerElement: HTMLElement | null = null
  const guardElements = () => (
    <Show when={guards()}>
      <FocusGuard
        data-type="outside"
        onElement={(value) => (beforeOutside.current = value)}
        onFocus={(event) => {
          const node = portalNode()!
          if (isOutsideEvent(event, node)) {
            context.beforeInsideRef.current?.focus()
          } else {
            getPreviousTabbable(focusManagerState()!.domReference)?.focus()
          }
        }}
      />
      <span
        ref={(element) => (ownerElement = element)}
        role={props.portalOwnerRole as any}
        aria-owns={portalNode()!.id || undefined}
        style={styleToString(ownerVisuallyHidden as Record<string, unknown>)}
      />
      <FocusGuard
        data-type="outside"
        onElement={(value) => (afterOutside.current = value)}
        onFocus={(event) => {
          const node = portalNode()!
          if (isOutsideEvent(event, node)) {
            context.afterInsideRef.current?.focus()
          } else {
            const focusState = focusManagerState()!
            getNextTabbable(focusState.domReference)?.focus()
            if (focusState.closeOnFocusOut) {
              focusState.onOpenChange(false, createChangeEventDetails(REASONS.focusOut, event))
            }
          }
        }}
      />
    </Show>
  )
  const track = placePortalInDeclaringElement(portalNode, container, guards, () => [
    beforeOutside.current,
    ownerElement,
    afterOutside.current,
  ])

  // Created inside the provider: the children read the context when they are created.
  const portal = () => (
    <>
      <Show when={container()}>
        {(mount) => {
          const marker = (
            <Portal mount={mount() as globalThis.Element}>{nodeElement()}</Portal>
          ) as unknown as Node
          return track(marker)
        }}
      </Show>
      {lite ? null : guardElements()}
    </>
  )
  return lite ? portal() : <PortalContext value={context}>{portal()}</PortalContext>
}
