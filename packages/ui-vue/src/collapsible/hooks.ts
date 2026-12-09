import { computed, inject, onBeforeUnmount, shallowRef, watch } from 'vue'
import type { ComputedRef, InjectionKey, Ref } from 'vue'
import {
  EMPTY_PANEL_DIMENSIONS,
  getCollapsiblePanelProps,
  getCollapsiblePanelRenderState,
  registerCollapsiblePanelId,
  resolveCollapsiblePanelId,
  toggleCollapsible,
  unregisterCollapsiblePanelId,
} from '@hamur/ui-core'
import type { CollapsibleChangeEventDetails, PanelDimensions } from '@hamur/ui-core'
import { CollapsiblePanelController } from '@hamur/ui-dom'
import type { CollapsiblePanelParams, CollapsiblePanelSnapshot } from '@hamur/ui-dom'
import { useAnimationsFinished, useOpenChangeComplete } from '../animations'
import { useBaseUiId, useEffectOn, useIdleTransitionStatus } from '../internals'
import type { IdleTransitionStatus } from '../internals'
import { isServerRendering } from '../server'

export interface CollapsibleRootState {
  open: boolean
  disabled: boolean
  transitionStatus: IdleTransitionStatus
}

export interface CollapsibleContext {
  defaultPanelId: string
  disabled: ComputedRef<boolean>
  handleTrigger(event: Event): void
  mounted: Ref<boolean>
  open: ComputedRef<boolean>
  panelId: ComputedRef<string | undefined>
  setMounted(mounted: boolean): void
  setOpen(open: boolean): void
  setPanelIdState(update: (current: string | null | undefined) => string | null | undefined): void
  transitionStatus: Ref<IdleTransitionStatus>
  onOpenChange(open: boolean, details: CollapsibleChangeEventDetails): void
  state: ComputedRef<CollapsibleRootState>
}

export const CollapsibleKey: InjectionKey<CollapsibleContext> = Symbol('CollapsibleRoot')

export function useCollapsibleRootContext() {
  const context = inject(CollapsibleKey, undefined)
  if (context === undefined) {
    throw new Error(
      'Base UI: CollapsibleRootContext is missing. Collapsible parts must be placed within <Collapsible.Root>.',
    )
  }
  return context
}

/**
 * The state of a collapsible: upstream's `useCollapsibleRoot`. `open` is the committed state, and
 * `setOpen` stores a change (a no-op for an owner of the state, such as an accordion item).
 */
export function useCollapsibleRoot(options: {
  open: ComputedRef<boolean>
  disabled: ComputedRef<boolean>
  onOpenChange(open: boolean, details: CollapsibleChangeEventDetails): void
  setOpen(open: boolean): void
}): CollapsibleContext {
  const { open, disabled, onOpenChange, setOpen } = options
  const { mounted, setMounted, transitionStatus } = useIdleTransitionStatus(() => open.value)

  const defaultPanelId = useBaseUiId().value
  // `undefined` uses the initial generated fallback; `null` means the panel unmounted.
  const registeredPanelId = shallowRef<string | null | undefined>()
  const panelId = computed(() => resolveCollapsiblePanelId(registeredPanelId.value, defaultPanelId))

  const state = computed<CollapsibleRootState>(() => ({
    open: open.value,
    disabled: disabled.value,
    transitionStatus: transitionStatus.value,
  }))

  return {
    defaultPanelId,
    disabled,
    handleTrigger(event) {
      toggleCollapsible({ open: open.value, event, onOpenChange, setOpen })
    },
    mounted,
    open,
    panelId,
    setMounted,
    setOpen,
    setPanelIdState(update) {
      registeredPanelId.value = update(registeredPanelId.value)
    },
    transitionStatus,
    onOpenChange,
    state,
  }
}

/**
 * The motion, measuring and style handling of a collapsible panel: upstream's
 * `useCollapsiblePanel`. The caller renders the element with `setRef` and passes the inline style
 * through `setStyle`.
 */
export function useCollapsiblePanel(
  context: CollapsibleContext,
  options: {
    hiddenUntilFound: () => boolean
    keepMounted: () => boolean
    registeredId: () => string | undefined
  },
) {
  const { mounted, open, setMounted, setOpen, transitionStatus, onOpenChange } = context
  const hiddenUntilFound = computed(options.hiddenUntilFound)
  const keepMounted = computed(options.keepMounted)
  const registeredId = computed(options.registeredId)

  watch(
    registeredId,
    (registered, _previous, onCleanup) => {
      context.setPanelIdState(registerCollapsiblePanelId(registered))
      onCleanup(() => context.setPanelIdState(unregisterCollapsiblePanelId(registered)))
    },
    { immediate: true, flush: 'sync' },
  )

  const panelRef = { current: null as HTMLElement | null }
  const panelElement = shallowRef<HTMLElement | null>(null)
  const dimensions = shallowRef<PanelDimensions>(EMPTY_PANEL_DIMENSIONS)
  // Some open paths intentionally bypass motion, but the shared root transition status still
  // advances asynchronously. Overrides the panel to idle so its data attributes and dimension
  // cleanup reflect the immediate open state.
  const forcePanelIdle = shallowRef(false)
  // Only used to handle panel close.
  const runOnceCloseAnimationsFinish = useAnimationsFinished(() => panelRef.current)

  const controller = new CollapsiblePanelController(open.value, (): CollapsiblePanelParams => ({
    getLatestOpen: () => open.value,
    setDimensions(next) {
      dimensions.value = next
    },
    setMounted,
    setOpen,
    setForcePanelIdle(forced) {
      forcePanelIdle.value = forced
    },
    onOpenChange,
    runOnceCloseAnimationsFinish,
  }))

  // The controller fields are only written from committed effect paths and expose the last
  // committed motion snapshot, so they are safe to read while rendering.
  const renderState = computed(() =>
    getCollapsiblePanelRenderState({
      open: open.value,
      mounted: mounted.value,
      hiddenUntilFound: hiddenUntilFound.value,
      keepMounted: keepMounted.value,
      transitionStatus: transitionStatus.value,
      forcePanelIdle: forcePanelIdle.value,
      dimensions: dimensions.value,
      lastMeasuredDimensions: controller.lastMeasuredDimensions,
      animationType: controller.animationType,
      preventMountAnimation: controller.preventMountAnimation,
      preventActivityResumeAnimation: controller.preventActivityResumeAnimation,
    }),
  )
  const panelTransitionStatus = computed(
    () => renderState.value.transitionStatus as IdleTransitionStatus,
  )
  const snapshot = (): CollapsiblePanelSnapshot => ({
    open: open.value,
    mounted: mounted.value,
    transitionStatus: transitionStatus.value,
    panelTransitionStatus: panelTransitionStatus.value,
    shouldPreventOpenAnimation: renderState.value.shouldPreventOpenAnimation,
  })

  // `forcePanelIdle` is only a temporary override for open paths that skip motion. Keep it
  // active while the shared root still reports `starting`, then drop it.
  useEffectOn(
    () => [forcePanelIdle.value, transitionStatus.value],
    () => {
      if (forcePanelIdle.value && transitionStatus.value !== 'starting') {
        forcePanelIdle.value = false
      }
      return undefined
    },
  )

  onBeforeUnmount(() => {
    controller.dispose({ open: open.value, mounted: mounted.value })
  })

  useEffectOn(
    () => [
      mounted.value,
      open.value,
      renderState.value.shouldPreventOpenAnimation,
      transitionStatus.value,
    ],
    () => controller.syncLayout(panelRef.current, snapshot()),
  )

  useOpenChangeComplete({
    enabled: () => open.value && mounted.value && panelTransitionStatus.value === 'idle',
    open: () => true,
    element: panelRef,
    onComplete() {
      controller.handleOpenComplete(open.value)
    },
  })

  // Closing panels need extra sequencing beyond `useOpenChangeComplete`; this runs after the
  // `ending` render has committed.
  useEffectOn(
    () => [mounted.value, open.value, panelTransitionStatus.value],
    () => controller.syncClosing(panelRef.current, snapshot()),
  )

  useEffectOn(
    () => [renderState.value.hidden, hiddenUntilFound.value],
    () => {
      controller.syncHiddenUntilFound(
        panelRef.current,
        hiddenUntilFound.value,
        renderState.value.hidden,
      )
      return undefined
    },
  )

  useEffectOn(
    () => [panelElement.value],
    () => controller.registerBeforeMatch(panelRef.current),
  )

  // The inline style is applied here, a property at a time and only when it changed, as React
  // does: Vue sets every property of a style object again on each patch, which would overwrite
  // the temporary overrides the controller puts on the element (`justify-content`,
  // `transition-duration`, `animation-name`) when the consumer set the same property.
  let desiredStyle: Record<string, unknown> = {}
  let appliedStyle: Record<string, unknown> | undefined
  const applyStyle = () => {
    const element = panelRef.current
    if (!element) {
      return
    }
    const previous = appliedStyle ?? {}
    for (const key of Object.keys(previous)) {
      if (!(key in desiredStyle)) {
        setStyleProperty(element, key, '')
      }
    }
    for (const [key, value] of Object.entries(desiredStyle)) {
      if (appliedStyle === undefined || previous[key] !== value) {
        setStyleProperty(element, key, value)
      }
    }
    appliedStyle = desiredStyle
  }
  const setRef = (element: HTMLElement | null) => {
    // Vue calls a function ref on every patch.
    if (element === panelRef.current) {
      return
    }
    panelRef.current = element
    panelElement.value = element
    // A new element has none of the style yet.
    appliedStyle = undefined
    applyStyle()
  }

  // A close measures the panel and stores its size in pixels; the exit transition starts from the
  // style the browser last computed. Vue applies the pixels in the same task that `ending` follows
  // in, so without a style recalculation in between that style would still be `auto`, which cannot
  // transition. Reading the layout here makes the browser compute the pixel style first.
  watch(
    dimensions,
    () => {
      void panelRef.current?.offsetHeight
    },
    { flush: 'post' },
  )

  // The caller's inline style: applied a property at a time, and kept apart from the controller's.
  // The server has no element to apply it to, so it is rendered there (returned to the caller);
  // hydration leaves it in place, as no rendered style asks to patch it.
  const serverRendering = isServerRendering()
  const setStyle = (style: Record<string, unknown>) => {
    desiredStyle = style
    applyStyle()
    return serverRendering ? style : undefined
  }

  // The panel's `hidden`, `id` and `data-starting-style`. A `hiddenUntilFound` panel that has been
  // closed since its first render renders `hidden="until-found"`, the value the controller puts on
  // the element once mounted, instead of the boolean `hidden` React is limited to. Vue renders any
  // value, and a first render left at `true` would differ from the hydrated element, which Chromium
  // reads back as `"until-found"`. The server still writes a bare `hidden` (Vue's boolean
  // attribute), and the controller turns it into `until-found`, as upstream does.
  // A panel that closes after being shown keeps upstream's boolean: the patch to `hidden=""`
  // (`display: none`) lands before the controller's `until-found`, which drops the close's
  // transition the way upstream's commit does. `until-found` keeps the box (it only hides the
  // content), so patching it in directly would leave that transition running.
  let shown = false
  const panelProps = (id: string | undefined) => {
    const panel = getCollapsiblePanelProps(renderState.value, id)
    if (!renderState.value.hidden) {
      shown = true
      return panel
    }
    return hiddenUntilFound.value && !shown ? { ...panel, hidden: 'until-found' } : panel
  }

  return { panelProps, panelRef, panelTransitionStatus, renderState, setRef, setStyle }
}

function setStyleProperty(element: HTMLElement, key: string, value: unknown) {
  const text = value == null ? '' : String(value)
  if (key.includes('-')) {
    // A custom property or a hyphenated name.
    if (text === '') {
      element.style.removeProperty(key)
    } else {
      element.style.setProperty(key, text)
    }
    return
  }
  ;(element.style as unknown as Record<string, string>)[key] = text
}
