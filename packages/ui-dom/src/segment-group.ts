import type { PartTree } from '@hamur/ui-core/primitive/index'
import {
  REASONS,
  createChangeEventDetails,
  getSegmentIndicatorRenderState,
  getSegmentIndicatorTransition,
  serializeValue,
} from '@hamur/ui-core'
import type {
  SegmentGroupChangeEventDetails,
  SegmentGroupOrientation,
  SegmentIndicatorActivationDirection,
  SegmentIndicatorMeasureCause,
  TabIndicatorGeometry,
  TextDirection,
} from '@hamur/ui-core'
import { defineOptions, extend, opt } from '@hamur/ui-core/primitive/index'
import type {
  AnyInstance,
  Behavior,
  OptionDescriptor,
  PartContext,
  SlotDef,
} from '@hamur/ui-core/primitive/index'
import { ownerDocument } from '@hamur/ui-utils/owner'
import { closest, getTarget } from '@hamur/ui-utils/shadowDom'
import { AnimationFrame } from '@hamur/ui-utils/useAnimationFrame'
import { warn } from '@hamur/ui-utils/warn'
import { Timeout } from './popups/timeout'
import { radioPrimitive, radioTags } from './radio'
import type { RadioView } from './radio'
import { radioGroupPrimitive, radioGroupTags } from './radio-group'
import type { RadioGroupApi, RadioGroupFlags, RadioGroupView } from './radio-group'
import { TabsListObserver, computeTabActivationDirection, getTabIndicatorGeometry } from './tabs'

export interface SegmentGroupControllerParams {
  value: unknown
  defaultValue: unknown
  orientation: SegmentGroupOrientation
  direction: TextDirection
  form: string | undefined
  readOnly: boolean
  controlled: boolean
  hasValueChangeHandler: boolean
  setValue(value: unknown, eventDetails: SegmentGroupChangeEventDetails): void
}

export interface SegmentGroupSnapshot {
  version: number
  geometry: TabIndicatorGeometry | null
  activationDirection: SegmentIndicatorActivationDirection
  resizing: boolean
}

interface ItemEntry {
  value: unknown
}

type MeasureCause = SegmentIndicatorMeasureCause | 'first'

const INITIAL_SNAPSHOT: SegmentGroupSnapshot = {
  version: 0,
  geometry: null,
  activationDirection: 'none',
  resizing: false,
}

function sameGeometry(a: TabIndicatorGeometry | null, b: TabIndicatorGeometry | null) {
  if (a === null || b === null) {
    return a === b
  }
  return (
    a.left === b.left &&
    a.right === b.right &&
    a.top === b.top &&
    a.bottom === b.bottom &&
    a.width === b.width &&
    a.height === b.height
  )
}

function getHiddenInput(item: Element) {
  const sibling = item.nextElementSibling
  return sibling?.tagName === 'INPUT' && (sibling as HTMLInputElement).type === 'radio'
    ? (sibling as HTMLInputElement)
    : null
}

function getMeasuredGeometry(item: HTMLElement, root: HTMLElement) {
  const geometry = getTabIndicatorGeometry(item, root)
  return geometry.width > 0 && geometry.height > 0 ? geometry : null
}

function hasName(element: Element) {
  return Boolean(
    element.getAttribute('aria-label')?.trim() || element.getAttribute('aria-labelledby')?.trim(),
  )
}

export class SegmentGroupController {
  private snapshot: SegmentGroupSnapshot = INITIAL_SNAPSHOT
  private readonly listeners = new Set<() => void>()
  private readonly items = new Map<HTMLElement, ItemEntry>()
  private readonly indicators = new Set<HTMLElement>()
  private readonly observer = new TabsListObserver()
  private readonly resetTimeout = new Timeout()
  private readonly warningTimeout = new Timeout()
  private readonly itemWarningTimeout = new Timeout()
  private readonly resizingFrame = AnimationFrame.create()
  private readonly pendingNameChecks = new Set<HTMLElement>()
  private readonly warned = new Set<string>()
  private root: HTMLElement | null = null
  private mounted = false
  private ticked = false
  private disconnectObserver: (() => void) | undefined
  private removeUpdateListener: (() => void) | undefined
  private formElement: HTMLFormElement | null = null
  private formId: string | undefined
  private resetPending = false
  private itemsChanged = false
  private lastValue: unknown
  private lastOrientation: SegmentGroupOrientation
  private lastDirection: TextDirection
  private readonly initialValue: unknown

  constructor(private readonly getParams: () => SegmentGroupControllerParams) {
    const params = getParams()
    this.initialValue = params.value
    this.lastValue = params.value
    this.lastOrientation = params.orientation
    this.lastDirection = params.direction
  }

  subscribe = (listener: () => void) => {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  getSnapshot = (): SegmentGroupSnapshot => this.snapshot

  mount(root: HTMLElement | null) {
    this.root = root
    this.mounted = true
    this.disconnectObserver = this.observer.connect(root)
    this.removeUpdateListener = this.observer.registerIndicatorUpdateListener(() =>
      this.measure('resize'),
    )
    this.attachForm()
    this.checkControlled()
    this.items.forEach((_, element) => this.checkWrapper(element))
    this.warningTimeout.start(0, () => {
      this.ticked = true
      this.checkGroupName()
      this.items.forEach((_, element) => this.checkItemName(element))
    })
    this.measure('first')
  }

  registerItem(element: HTMLElement, value: unknown) {
    const entry: ItemEntry = { value }
    this.checkDuplicateValue(element, value)
    this.items.set(element, entry)
    this.itemsChanged = true
    const unobserve = this.observer.registerTabResizeObserverElement(element)
    if (this.mounted) {
      this.checkWrapper(element)
    }
    if (this.ticked) {
      this.pendingNameChecks.add(element)
      this.itemWarningTimeout.start(0, () => {
        this.pendingNameChecks.forEach((pending) => this.checkItemName(pending))
        this.pendingNameChecks.clear()
      })
    }
    return () => {
      unobserve()
      this.pendingNameChecks.delete(element)
      if (this.items.get(element) === entry) {
        this.items.delete(element)
        this.itemsChanged = true
      }
    }
  }

  registerIndicator(element: HTMLElement) {
    this.indicators.add(element)
    if (this.indicators.size > 1) {
      this.warnOnce('indicators', INDICATORS_WARNING)
    } else {
      this.resizingFrame.cancel()
      this.publish(INITIAL_SNAPSHOT)
      if (this.mounted) {
        this.measure('first')
      }
    }
    return () => {
      this.indicators.delete(element)
      if (this.indicators.size === 0) {
        this.resizingFrame.cancel()
        this.publish(INITIAL_SNAPSHOT)
      }
    }
  }

  sync() {
    const params = this.getParams()
    if (params.form !== this.formId && this.mounted) {
      this.attachForm()
    }
    if (this.resetPending) {
      this.resetPending = false
      this.syncInputs()
    }
    if (!this.mounted) {
      return
    }
    if (!Object.is(params.value, this.lastValue)) {
      this.measure('value')
    } else if (
      params.orientation !== this.lastOrientation ||
      params.direction !== this.lastDirection ||
      this.itemsChanged
    ) {
      this.measure('resize')
    }
  }

  dispose() {
    this.mounted = false
    this.ticked = false
    this.disconnectObserver?.()
    this.disconnectObserver = undefined
    this.removeUpdateListener?.()
    this.removeUpdateListener = undefined
    this.detachForm()
    this.resetTimeout.clear()
    this.warningTimeout.clear()
    this.itemWarningTimeout.clear()
    this.pendingNameChecks.clear()
    this.resizingFrame.cancel()
    this.resetPending = false
    if (this.snapshot.resizing) {
      this.snapshot = { ...this.snapshot, resizing: false }
    }
  }

  private measure(cause: MeasureCause) {
    const params = this.getParams()
    const previousValue = this.lastValue
    this.lastValue = params.value
    this.lastOrientation = params.orientation
    this.lastDirection = params.direction
    this.itemsChanged = false

    const root = this.root
    if (!this.mounted || !root || this.indicators.size === 0) {
      return
    }

    const checked = this.getCheckedItem()
    const geometry = checked ? getMeasuredGeometry(checked, root) : null
    const previous = this.snapshot

    if (geometry === null || previous.geometry === null || cause === 'first') {
      this.resizingFrame.cancel()
      this.publish({ ...previous, geometry, activationDirection: 'none', resizing: false })
      return
    }

    const transition = getSegmentIndicatorTransition(
      previousValue,
      params.value,
      cause === 'value' ? 'value' : 'resize',
    )

    if (transition === 'move') {
      this.resizingFrame.cancel()
      this.publish({
        ...previous,
        geometry,
        activationDirection: computeTabActivationDirection(
          previousValue,
          params.value,
          params.orientation,
          this.items,
        ),
        resizing: false,
      })
      return
    }

    if (sameGeometry(previous.geometry, geometry)) {
      return
    }

    this.publish({ ...previous, geometry, activationDirection: 'none', resizing: true })
    this.resizingFrame.request(() => {
      this.publish({ ...this.snapshot, resizing: false })
    })
  }

  private getCheckedItem() {
    const { value } = this.getParams()
    for (const [element, entry] of this.items) {
      if (element.isConnected && value != null && Object.is(entry.value, value)) {
        return element
      }
    }
    for (const element of this.items.keys()) {
      if (element.isConnected && element.hasAttribute('data-checked')) {
        return element
      }
    }
    return null
  }

  private publish(next: SegmentGroupSnapshot) {
    const current = this.snapshot
    if (
      sameGeometry(current.geometry, next.geometry) &&
      current.activationDirection === next.activationDirection &&
      current.resizing === next.resizing
    ) {
      return
    }
    this.snapshot = { ...next, version: current.version + 1 }
    this.listeners.forEach((listener) => listener())
  }

  private attachForm() {
    this.detachForm()
    const params = this.getParams()
    this.formId = params.form
    const root = this.root
    if (!root) {
      return
    }
    let form: Element | null = null
    if (params.form) {
      const scope = root.getRootNode() as Document | ShadowRoot
      form =
        typeof scope.getElementById === 'function'
          ? scope.getElementById(params.form)
          : ownerDocument(root).getElementById(params.form)
    } else {
      form = closest(root, 'form')
    }
    if (form?.tagName !== 'FORM') {
      return
    }
    this.formElement = form as HTMLFormElement
    this.formElement.addEventListener('reset', this.handleReset)
  }

  private detachForm() {
    this.formElement?.removeEventListener('reset', this.handleReset)
    this.formElement = null
  }

  private handleReset = (event: Event) => {
    if (getTarget(event) !== this.formElement) {
      return
    }
    this.resetTimeout.start(0, () => {
      if (event.defaultPrevented || !this.mounted) {
        return
      }
      const { value, defaultValue, setValue } = this.getParams()
      const next = (defaultValue === undefined ? this.initialValue : defaultValue) ?? null
      if (!Object.is(next, value ?? null)) {
        setValue(next, createChangeEventDetails(REASONS.none, event))
      }
      this.resetPending = true
      this.syncInputs()
    })
  }

  private syncInputs() {
    this.items.forEach((_, element) => {
      const input = getHiddenInput(element)
      if (input) {
        input.checked = element.hasAttribute('data-checked')
      }
    })
  }

  private warnOnce(key: string, message: string) {
    if (process.env.NODE_ENV === 'production' || this.warned.has(key)) {
      return
    }
    this.warned.add(key)
    warn(message)
  }

  private checkControlled() {
    const { controlled, hasValueChangeHandler, readOnly } = this.getParams()
    if (controlled && !hasValueChangeHandler && !readOnly) {
      this.warnOnce('controlled', CONTROLLED_WARNING)
    }
  }

  private checkGroupName() {
    const root = this.root
    if (root && !hasName(root)) {
      this.warnOnce('name', GROUP_NAME_WARNING)
    }
  }

  private checkItemName(element: HTMLElement) {
    if (!element.isConnected || element.textContent?.trim() || hasName(element)) {
      return
    }
    const value = serializeValue(this.items.get(element)?.value)
    this.warnOnce(`item-name:${value}`, getItemNameWarning(value))
  }

  private checkDuplicateValue(element: HTMLElement, value: unknown) {
    for (const [other, entry] of this.items) {
      if (other !== element && Object.is(entry.value, value)) {
        const serialized = serializeValue(value)
        this.warnOnce(`duplicate:${serialized}`, getDuplicateValueWarning(serialized))
        return
      }
    }
  }

  private checkWrapper(element: HTMLElement) {
    const root = this.root
    let node = element.parentElement
    while (node && node !== root) {
      if (node.hasAttribute('role')) {
        this.warnOnce('wrapper', WRAPPER_WARNING)
        return
      }
      node = node.parentElement
    }
  }
}

const GROUP_NAME_WARNING =
  'SegmentGroup: the group has no accessible name, so a screen reader announces its options ' +
  'without saying what they choose. Wrap it in a Field with a Field.Label, place it in a ' +
  'Fieldset with a Fieldset.Legend, or pass `aria-label` or `aria-labelledby` to ' +
  'SegmentGroup.Root.'

const INDICATORS_WARNING =
  'SegmentGroup: more than one SegmentGroup.Indicator is rendered in one Root, so several pills ' +
  'are drawn on the checked Item. Render at most one SegmentGroup.Indicator per Root.'

const CONTROLLED_WARNING =
  'SegmentGroup: `value` is set without `onValueChange`, so the choice of the user is lost and ' +
  'the group never changes. Pass `onValueChange` to SegmentGroup.Root to update the value, use ' +
  '`defaultValue` for an uncontrolled group, or set `readOnly`.'

const WRAPPER_WARNING =
  'SegmentGroup: an element with a `role` stands between a SegmentGroup.Item and ' +
  'SegmentGroup.Root, so some screen readers no longer count the Item as part of the group. ' +
  'Remove the `role`, or use an element without one as the wrapper.'

function getItemNameWarning(value: string) {
  return (
    `SegmentGroup: the Item with the value "${value}" has no accessible name, so a screen ` +
    'reader announces it as an unnamed radio. Give it text content, or pass `aria-label` or ' +
    '`aria-labelledby` to an icon-only SegmentGroup.Item.'
  )
}

function getDuplicateValueWarning(value: string) {
  return (
    `SegmentGroup: two Items share the value "${value}", so checking one checks both and the ` +
    'Indicator follows only one of them. Give every SegmentGroup.Item a unique `value`.'
  )
}

const segmentGroupOptions = /* @__PURE__ */ defineOptions({
  orientation: /* @__PURE__ */ opt.enum(['horizontal', 'vertical'], {
    default: 'horizontal',
    doc: 'The layout direction of the segments.',
  }),
  hasValueChangeHandler: /* @__PURE__ */ opt.boolean({ internal: true }),
})

export interface SegmentGroupFlags extends RadioGroupFlags {
  readonly orientation: SegmentGroupOrientation
  readonly hasValueChangeHandler: boolean | undefined
  readonly defaultValue?: unknown
}
export interface SegmentGroupView extends RadioGroupView {
  readonly rtl: boolean
  readonly indicator: SegmentGroupSnapshot
}

export interface SegmentGroupApi {
  /** The group's measuring and checks (`SegmentGroupController`), one per instance. */
  readonly controller: SegmentGroupController
  /** The Root's element (its `bind`): mounts the controller and syncs it after each commit. */
  attachSegmentRoot(element: HTMLElement, part: PartContext): () => void
}

const controllers = new WeakMap<AnyInstance, SegmentGroupController>()
/** The instance's controller, kept across a rebuilt api (StrictMode). */
function controllerOf(instance: AnyInstance) {
  let controller = controllers.get(instance)
  if (!controller) {
    controller = new SegmentGroupController(() => {
      const state = instance.state as unknown as SegmentGroupView
      const options = instance.options as unknown as SegmentGroupFlags
      return {
        value: state.value ?? null,
        defaultValue: options.defaultValue,
        orientation: options.orientation,
        direction: state.rtl ? 'rtl' : 'ltr',
        form: options.form,
        readOnly: options.readOnly,
        controlled: options.value !== undefined,
        hasValueChangeHandler: Boolean(options.hasValueChangeHandler || options.valueChangeAction),
        setValue: (value, details) =>
          (instance.api as unknown as RadioGroupApi).setValue(value, details),
      }
    })
    controllers.set(instance, controller)
  }
  return controller
}

const flag = (value: boolean) => (value ? '' : undefined)
const orientationOf = (_: unknown, options: SegmentGroupFlags) => options.orientation
const indicatorOf = (state: SegmentGroupView) =>
  getSegmentIndicatorRenderState(state.indicator.geometry)
export interface SegmentGroupIndicatorState {
  /** The checked value. */
  value: unknown
  /** The layout direction of the segments. */
  orientation: SegmentGroupOrientation
  /** The direction of the last move, `none` for the first measure and a resize. */
  activationDirection: SegmentIndicatorActivationDirection
  /** Whether the current geometry comes from a resize, until the next animation frame. */
  resizing: boolean
  /** Whether a `valueChangeAction` run is pending or waiting. */
  pending: boolean
  /** The reason the last `valueChangeAction` run failed, until the next change starts. */
  actionError: unknown
}

/** The slot the behavior adds: the Indicator, with its props and state. */
export interface SegmentGroupSlots {
  indicator: SlotDef<
    any,
    any,
    any,
    { readonly renderBeforeHydration: OptionDescriptor<boolean> },
    SegmentGroupIndicatorState,
    any
  >
}

const indicatorState = (
  state: SegmentGroupView,
  options: SegmentGroupFlags,
): SegmentGroupIndicatorState => ({
  value: state.value ?? null,
  orientation: options.orientation,
  activationDirection: state.indicator.activationDirection,
  resizing: state.indicator.resizing,
  pending: state.pending === true,
  actionError: state.actionError,
})

// Not a literal in the behavior: `root` extends RadioGroup's slot, which the type leaves as it is.
const segmentGroupSlots = {
  root: {
    attrs: { 'aria-orientation': orientationOf, 'data-orientation': orientationOf },
    bind: (el: Element, part: PartContext) =>
      (part.api as SegmentGroupApi).attachSegmentRoot(el as HTMLElement, part),
    state: (state: SegmentGroupView, options: SegmentGroupFlags) => ({
      value: state.value ?? null,
      orientation: options.orientation,
    }),
  },
  indicator: {
    props: {
      renderBeforeHydration: /* @__PURE__ */ opt.boolean({
        default: false,
        doc: "Whether to render itself before React hydrates.\nThis minimizes the time that the indicator isn't visible after server-side rendering.",
      }),
    },
    attrs: {
      role: 'presentation',
      hidden: (state: SegmentGroupView) => flag(indicatorOf(state).hidden),
      style: (state: SegmentGroupView) => {
        const { style } = indicatorOf(state)
        return style
          ? Object.entries(style)
              .map(([name, length]) => `${name}:${length}`)
              .join(';')
          : undefined
      },
      'data-orientation': orientationOf,
      'data-activation-direction': (state: SegmentGroupView) => state.indicator.activationDirection,
      'data-resizing': (state: SegmentGroupView) => flag(state.indicator.resizing),
      'data-pending': (state: SegmentGroupView) => flag(state.pending === true),
    },
    present: (state: SegmentGroupView) => state.value != null,
    bind: (el: Element, part: PartContext) =>
      (part.api as SegmentGroupApi).controller.registerIndicator(el as HTMLElement),
    state: indicatorState,
  },
}

const segmentGroup: Behavior<
  typeof segmentGroupOptions,
  { indicator: SegmentGroupSnapshot },
  SegmentGroupApi,
  SegmentGroupSlots
> = {
  name: 'segmentGroup',
  options: segmentGroupOptions,
  state: () => ({ indicator: INITIAL_SNAPSHOT }),
  api: (context) => {
    const controller = controllerOf(context.instance)
    return {
      controller,
      attachSegmentRoot(element, part) {
        const unsubscribe = controller.subscribe(() =>
          context.set('indicator' as never, controller.getSnapshot() as never),
        )
        controller.mount(element)
        const stop = part.watchProps?.(() => controller.sync())
        return () => {
          stop?.()
          unsubscribe()
          controller.dispose()
        }
      },
    }
  },
  slots: segmentGroupSlots,
}

/**
 * SegmentGroup as a primitive (01 · The primitive): RadioGroup's primitive extended (`extend`)
 * with an orientation and an Indicator. The Root is the radio group (its value, roving focus and
 * Field); `SegmentGroupController` is its runtime, mounted by the Root's `bind` and synced after
 * each commit of the Root: it measures the checked Item for the Indicator, resets on a form reset
 * and runs the development checks. The Indicator renders the snapshot it publishes.
 */
export const segmentGroupPrimitive = /* @__PURE__ */ extend(
  radioGroupPrimitive,
  [segmentGroup],
  'segment-group',
)

/** The element each part renders as (`scripts/ui/gen-parts.ts`). */
export const segmentGroupTags = { ...radioGroupTags, indicator: 'span' } as const

const groupOf = (state: RadioView) =>
  state.group as unknown as { instance: AnyInstance; options: SegmentGroupFlags } | undefined

const segmentGroupItem: Behavior = {
  name: 'segmentGroupItem',
  slots: {
    root: {
      attrs: {
        'data-orientation': (state: RadioView) => groupOf(state)?.options.orientation,
      },
      bind(el: Element, part: PartContext) {
        let controller: SegmentGroupController | undefined
        let value: unknown
        let release: (() => void) | undefined
        const sync = () => {
          const group = groupOf(part.state as RadioView)
          const next = group && controllerOf(group.instance)
          const nextValue = (part.options as { value?: unknown }).value
          if (next === controller && Object.is(nextValue, value)) return
          release?.()
          controller = next
          value = nextValue
          release = controller?.registerItem(el as HTMLElement, value)
        }
        sync()
        const stop = part.watchProps?.(sync)
        return () => {
          stop?.()
          release?.()
        }
      },
      state: (state: RadioView) => ({
        orientation: groupOf(state)?.options.orientation ?? 'horizontal',
      }),
    },
  },
}

/**
 * A SegmentGroup.Item: Radio's primitive extended with the group's orientation, registered with
 * the group's controller so the Indicator can find the checked Item. It links its group as a Radio
 * does (`setGroup`), with the SegmentGroup's instance.
 */
export const segmentGroupItemPrimitive = /* @__PURE__ */ extend(
  radioPrimitive,
  [segmentGroupItem],
  'segment-group-item',
)

/** The element each part renders as (`scripts/ui/gen-parts.ts`); the input is the renderer's. */
export const segmentGroupItemTags = { root: radioTags.root } as const

/** The values the server HTML state space renders (`scripts/ui/ssr-html/ssr-html-derive.ts`). */
export const segmentGroupSamples = {
  value: ['a', null],
  defaultValue: [undefined, 'b'],
  name: [undefined, 'view'],
}

export const segmentGroupTree: PartTree = {
  component: 'SegmentGroup',
  root: {
    part: 'Field.Root',
    when: 'field',
    children: [
      {
        part: 'Field.Label',
        props: { nativeLabel: false },
        render: { element: 'div' },
        children: ['View'],
      },
      {
        part: 'Root',
        keep: true,
        options: true,
        bind: {
          'aria-label': { when: '!field', value: 'View' },
          orientation: {
            from: 'orientation',
            default: { when: 'vertical', value: 'vertical', otherwise: 'horizontal' },
          },
        },
        handlers: { onValueChange: true },
        children: [
          { part: 'Indicator', bind: { renderBeforeHydration: 'prehydrate' } },
          { part: 'Item', props: { value: 'a' }, children: ['A'] },
          {
            part: 'Item',
            props: { value: 'b' },
            bind: { disabled: 'itemDisabled' },
            children: ['B'],
          },
        ],
      },
      { part: 'Field.Description', children: ['Pick one'] },
    ],
  },
}
