<script lang="ts" module>
  import { getContext, setContext } from 'svelte'

  export interface FocusManagerState {
    modal: boolean
    open: boolean
    closeOnFocusOut: boolean
    domReference: Element | null
    onOpenChange(open: boolean, details: unknown): void
  }

  export interface PortalContext {
    readonly portalNode: HTMLElement | null
    beforeInsideRef: { current: HTMLElement | null }
    afterInsideRef: { current: HTMLElement | null }
    beforeOutsideRef: { current: HTMLElement | null }
    afterOutsideRef: { current: HTMLElement | null }
    setFocusManagerState(state: FocusManagerState | null): void
  }

  const PortalKey = Symbol('Portal')

  const delegatedRoots = new WeakSet<ShadowRoot>()

  /**
   * Svelte delegates `click`, `keydown` and similar events to the document and the mount target. A
   * node moved into a shadow root is outside the mount target, and the document only sees the
   * shadow host as the target of an event from a closed one. Mounting an empty root on the shadow
   * root registers the delegated listeners on it, as React does for a portal container.
   */
  export function delegateEventsIn(target: Element) {
    const root = target.getRootNode()
    if (isShadowRoot(root) && !delegatedRoots.has(root)) {
      delegatedRoots.add(root)
      mount(EventRoot, { target: root })
    }
  }

  export const providePortal = (context: PortalContext) => setContext(PortalKey, context)

  export const usePortalContext = () => getContext<PortalContext | undefined>(PortalKey) ?? null
</script>

<script lang="ts">
  import { mount, untrack } from 'svelte'
  import { isShadowRoot } from '@floating-ui/utils/dom'
  import type { Snippet } from 'svelte'
  import { ownerVisuallyHidden, placeAfterPortalNode } from '@hamur/ui-dom/popups/portalOwner'
  import { createChangeEventDetails, REASONS } from '@hamur/ui-core'
  import {
    disableFocusInside,
    enableFocusInside,
    getNextTabbable,
    getPreviousTabbable,
    isOutsideEvent,
  } from '@hamur/ui-dom/popups/tabbable'
  import { addEventListener } from '@hamur/ui-utils/addEventListener'
  import { mergeCleanups } from '@hamur/ui-utils/mergeCleanups'
  import { styleToString } from '@hamur/ui-core'
  import RenderElement from './Element.svelte'
  import type { RenderSnippet } from './Element.svelte'
  import EventRoot from './EventRoot.svelte'
  import FocusGuard from './FocusGuard.svelte'
  import { useEffectOn, watchPre } from './effects.svelte'
  import { useBaseUiId, useIdScope, useIsHydrating } from './internals.svelte'
  import { usePortalBubbling } from './portal-bubbling'

  const uid = $props.id()
  useIdScope(uid)
  // The server renders no portal (it has no container), so a hydration renders none either and
  // the effect below mounts it, as upstream's portal appears after its first effect.
  const hydrating = useIsHydrating(uid).value

  let {
    container,
    render,
    portalOwnerRole,
    lite = false,
    ref = $bindable(null),
    children,
    ...rest
  }: {
    container?: any
    render?: RenderSnippet<any> | undefined
    portalOwnerRole?: string | undefined
    /**
     * Renders the portal node only, like upstream's `FloatingPortalLite`: no focus guards, no
     * context for portals below it, and elements inside stay tabbable.
     */
    lite?: boolean | undefined
    ref?: HTMLElement | null
    children?: Snippet | undefined
    [key: string]: any
  } = $props()

  const parent = usePortalContext()
  const uniqueId = useBaseUiId().value
  // The element renders in place, so it keeps the component tree's context, and is moved into
  // the container once it exists.
  let nodeElement = $state.raw<HTMLElement | null>(null)
  let portalNode = $state.raw<HTMLElement | null>(null)
  let containerElement = $state.raw<Element | null>(null)
  let focusManagerState = $state.raw<FocusManagerState | null>(null)
  const focusInsideDisabledRef = { current: false }

  const beforeOutside = { current: null as HTMLElement | null }
  const afterOutside = { current: null as HTMLElement | null }
  const context: PortalContext = {
    get portalNode() {
      return portalNode
    },
    beforeInsideRef: { current: null },
    afterInsideRef: { current: null },
    beforeOutsideRef: beforeOutside,
    afterOutsideRef: afterOutside,
    setFocusManagerState(state) {
      focusManagerState = state
    },
  }
  // svelte-ignore state_referenced_locally
  if (!lite) {
    providePortal(context)
  }
  usePortalBubbling(() => portalNode)

  function resolveContainer(): Element | null {
    let value = container
    if (value === null) {
      return null
    }
    if (typeof value === 'function') {
      value = value()
    }
    const resolved = value && typeof value === 'object' && 'current' in value ? value.current : value
    return resolved ?? parent?.portalNode ?? document.body
  }

  // Mounting into a known container in the first pass attaches the portal node with the Root's
  // own refs. An empty container ref waits for the effect below, as ancestors attach later.
  untrack(() => {
    if (
      typeof document !== 'undefined' &&
      !hydrating &&
      !(container && typeof container === 'object' && 'current' in container && container.current === null)
    ) {
      containerElement = resolveContainer()
    }
  })

  // Refs of ancestors and later siblings attach after setup. A replaced container element moves
  // the node.
  $effect(() => {
    const next = resolveContainer()
    void parent?.portalNode
    if (next !== containerElement) {
      containerElement = next
    }
  })

  // Moves the node into the container. The node is not a boundary of the block that renders it,
  // so Svelte does not walk its siblings when the block goes away. Like a React portal, the node
  // goes to the container's end when it mounts, also when it rendered in place in the container:
  // a hidden input after the Portal in the same parent stays before it.
  let appended: { element: HTMLElement; target: Element } | null = null
  $effect(() => {
    const element = nodeElement
    const target = containerElement
    if (!element || !target) {
      return
    }
    if (
      element.parentNode !== target ||
      appended?.element !== element ||
      appended.target !== target
    ) {
      target.append(element)
      appended = { element, target }
    }
    delegateEventsIn(target)
    portalNode = element
  })

  useEffectOn(
    () => [portalNode, focusManagerState?.modal],
    () => {
      const node = portalNode
      if (!node || lite || focusManagerState?.modal) {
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
    () => [focusManagerState?.open, portalNode] as const,
    ([open, node]) => {
      if (node && open === true && focusInsideDisabledRef.current) {
        enableFocusInside(node)
        focusInsideDisabledRef.current = false
      }
    },
  )

  const guards = $derived(
    focusManagerState != null &&
      !focusManagerState.modal &&
      focusManagerState.open &&
      portalNode != null,
  )

  // Upstream's guards and owner render where the Portal is declared: React inserts them before the
  // next node in its tree, or appends them to the parent when none follows. In the second case a
  // portal node in the same parent comes before them; the Svelte block anchors them in place, so
  // `placeAfterPortalNode` moves them after it then.
  let ownerElement = $state.raw<HTMLElement | null>(null)
  $effect(() => {
    if (guards && portalNode) {
      placeAfterPortalNode(portalNode, [beforeOutside.current, ownerElement, afterOutside.current])
    }
  })

  // An owner moved after a portal node at the container's end is outside this component's DOM
  // range, which is what Svelte removes when the component goes away (`FocusGuard` removes itself).
  const removeWhenDestroyed = (node: Element) => () => node.remove()

  function setNode(element: HTMLElement | null) {
    if (!element) {
      // The block that rendered the node removes the nodes it knows of; this one was moved.
      nodeElement?.remove()
    }
    nodeElement = element
  }
</script>

{#if guards}
  <FocusGuard
    data-type="outside"
    onElement={(value: HTMLElement | null) => (beforeOutside.current = value)}
    onfocus={(event: FocusEvent) => {
      if (isOutsideEvent(event, portalNode!)) {
        context.beforeInsideRef.current?.focus()
      } else {
        getPreviousTabbable(focusManagerState!.domReference)?.focus()
      }
    }}
  />
{/if}<!--
-->{#if guards}
  <span bind:this={ownerElement} {@attach removeWhenDestroyed} role={portalOwnerRole} aria-owns={portalNode!.id || undefined} style={styleToString(ownerVisuallyHidden as Record<string, unknown>)}></span>
{/if}<!--
-->{#if containerElement}
  <RenderElement
    tag="div"
    attrs={rest}
    {render}
    bind:ref
    props={[{ id: uniqueId, 'data-base-ui-portal': '' }]}
    refs={[setNode]}
  >
    {#if portalNode}
      {@render children?.()}
    {/if}
  </RenderElement>
{/if}<!--
-->{#if guards}
  <FocusGuard
    data-type="outside"
    onElement={(value: HTMLElement | null) => (afterOutside.current = value)}
    onfocus={(event: FocusEvent) => {
      if (isOutsideEvent(event, portalNode!)) {
        context.afterInsideRef.current?.focus()
      } else {
        const state = focusManagerState!
        getNextTabbable(state.domReference)?.focus()
        if (state.closeOnFocusOut) {
          state.onOpenChange(false, createChangeEventDetails(REASONS.focusOut, event))
        }
      }
    }}
  />
{/if}
