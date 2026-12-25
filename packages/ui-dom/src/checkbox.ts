import { getDefaultFormSubmitter } from '@hamur/ui-utils/getDefaultFormSubmitter'
import { ownerWindow } from '@hamur/ui-utils/owner'
import { getCheckboxInputValue } from '@hamur/ui-core/checkbox'
import {
  getCheckboxGroupControls,
  getCheckboxGroupParentState,
  getNextCheckboxGroupValue,
  isCheckboxGroupDisabled,
} from '@hamur/ui-core/checkbox-group'
import type { CheckboxGroupApi, checkboxGroupPrimitive } from '@hamur/ui-core/checkbox-group'
import type { ChangeAction } from '@hamur/ui-core/action'
import { dispatchClickWithModifiers, REASONS } from '@hamur/ui-core/events'
import {
  defineOptions,
  definePrimitive,
  fieldControl,
  hiddenInput,
  linked,
  opt,
  pressable,
} from '@hamur/ui-core/primitive/index'
import type {
  AnyInstance,
  Behavior,
  ChangeDetails,
  FieldState,
  Linked,
  PartContext,
  ResolvedOptions,
} from '@hamur/ui-core/primitive/index'
import { createAnimationsFinished, getAnimationsBatched } from './popups/animations'
import { Frame } from './popups/timeout'
import type { PartTree } from '@hamur/ui-core/primitive/index'

/**
 * Keeps the hidden input's `indeterminate` property in line with the state. Call it after every
 * change of `checked` too: clicking the input natively resets `indeterminate`.
 */
export function syncCheckboxIndeterminate(input: HTMLInputElement | null, indeterminate: boolean) {
  if (input) {
    input.indeterminate = indeterminate
  }
}

/**
 * The root's `keydown` handler. Enter does not tick the checkbox; like on a native one, it submits
 * the form through its default submitter, unless a handler up the tree calls `preventDefault()`.
 */
export function handleCheckboxKeyDown(event: any, getInput: () => HTMLInputElement | null) {
  if (event.key !== 'Enter') {
    return
  }

  // Let consumer `preventDefault()` handlers opt out while defensively stopping
  // any remaining Base UI Enter handling from treating the checkbox as a button.
  event.preventBaseUIHandler?.()

  if (event.defaultPrevented) {
    return
  }

  const formToSubmit = getInput()?.form ?? null
  const currentTarget = event.currentTarget as Element
  // React hands over a synthetic event; other frameworks pass the native one.
  const nativeEvent = (event.nativeEvent ?? event) as Event
  const originalPreventDefault = event.preventDefault
  const originalNativePreventDefault = nativeEvent.preventDefault
  let preventDefaultCalledAfterPropagation = false

  event.preventDefault = () => {
    preventDefaultCalledAfterPropagation = true
    originalPreventDefault.call(event)
  }
  nativeEvent.preventDefault = () => {
    preventDefaultCalledAfterPropagation = true
    originalNativePreventDefault.call(nativeEvent)
  }

  // Enter should not activate/toggle the checkbox. Cancel the native button behavior
  // without setting React's synthetic `defaultPrevented`, so ancestor React handlers
  // can still opt out by calling `preventDefault()` during propagation.
  const win = ownerWindow(currentTarget)
  const { stopPropagation, stopImmediatePropagation } = nativeEvent
  const cancelActivation = () => {
    win.removeEventListener(nativeEvent.type, cancelActivation)
    originalNativePreventDefault.call(nativeEvent)
  }
  if (nativeEvent === event) {
    // A native event reaches a React root after this handler: it is canceled once its propagation
    // ends, so that React's event is not created already prevented.
    win.addEventListener(nativeEvent.type, cancelActivation)
    nativeEvent.stopPropagation = () => {
      cancelActivation()
      stopPropagation.call(nativeEvent)
    }
    nativeEvent.stopImmediatePropagation = () => {
      cancelActivation()
      stopImmediatePropagation.call(nativeEvent)
    }
  } else {
    cancelActivation()
  }

  win.queueMicrotask(() => {
    win.removeEventListener(nativeEvent.type, cancelActivation)
    event.preventDefault = originalPreventDefault
    nativeEvent.preventDefault = originalNativePreventDefault
    nativeEvent.stopPropagation = stopPropagation
    nativeEvent.stopImmediatePropagation = stopImmediatePropagation

    if (!preventDefaultCalledAfterPropagation) {
      getDefaultFormSubmitter(formToSubmit)?.click()
    }
  })
}
const checkboxOptions = /* @__PURE__ */ defineOptions({
  id: /* @__PURE__ */ opt.id({ doc: 'The id of the input element.' }),
  name: /* @__PURE__ */ opt.string({ doc: 'Identifies the field when a form is submitted.' }),
  form: /* @__PURE__ */ opt.string({ doc: 'Identifies the form that owns the hidden input.' }),
  checked: /* @__PURE__ */ opt.action(
    /* @__PURE__ */ opt.boolean({
      controlled: true,
      default: false,
      reasons: [REASONS.none],
      doc: 'Whether the checkbox is currently ticked.',
    }),
  ),
  checkedChangeAction: /* @__PURE__ */ opt.value<
    ChangeAction<boolean, ChangeDetails<typeof REASONS.none>>
  >({
    action: true,
    doc: 'An async function run after `onCheckedChange` with the new value and its details, which carry a `signal`. While its promise is pending, the checkbox shows the new value and its parts have `data-pending`; when it rejects, the checkbox shows the last confirmed value again.',
  }),
  onActionError: /* @__PURE__ */ opt.value<
    (error: unknown, details: ChangeDetails<typeof REASONS.none>) => void
  >({
    doc: 'Called with the reason when `checkedChangeAction` fails. Without it, the error is reported with `reportError`.',
  }),
  disabled: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether the component should ignore user interaction.',
  }),
  readOnly: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether the user should be unable to tick or untick the checkbox.',
  }),
  required: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether the user must tick the checkbox before submitting a form.',
  }),
  indeterminate: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether the checkbox is in a mixed state: neither ticked, nor unticked.',
  }),
  parent: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether the checkbox controls a group of child checkboxes.',
  }),
  uncheckedValue: /* @__PURE__ */ opt.string({
    doc: 'The value submitted with the form when the checkbox is unchecked.',
  }),
  value: /* @__PURE__ */ opt.string({
    doc: "The checkbox's value. Identifies it within a Checkbox Group, falling back to `name`.",
  }),
  nativeButton: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether the component renders a native `<button>` element when replacing it via the `render` prop.',
  }),
})

type CheckboxFlags = ResolvedOptions<typeof checkboxOptions>
type Group = Linked<typeof checkboxGroupPrimitive>
export type CheckboxTransitionStatus = 'starting' | 'ending' | undefined

const checkboxState = (options: CheckboxFlags & { defaultChecked?: boolean | undefined }) => ({
  group: /* @__PURE__ */ linked<typeof checkboxGroupPrimitive>(),
  /** The Field.Item's `disabled`. */
  itemDisabled: false,
  /** The Indicator's mount, which outlasts the tick by its exit. */
  indicatorMounted: Boolean(options.checked ?? options.defaultChecked) || options.indeterminate,
  transitionStatus: undefined as CheckboxTransitionStatus,
  indicatorElement: undefined as HTMLElement | undefined,
})

export interface CheckboxView {
  readonly checked: boolean
  readonly pending?: boolean
  readonly actionError?: unknown
  readonly group: Group | undefined
  readonly itemDisabled: boolean
  readonly field: FieldState
  readonly indicatorMounted: boolean
  readonly transitionStatus: CheckboxTransitionStatus
  readonly indicatorElement: HTMLElement | undefined
  readonly inputElement: HTMLInputElement | undefined
}

const present = (on: boolean) => (on ? '' : undefined)
/** The value that identifies the checkbox in its group: its `value`, else its name. */
const itemValue = (state: CheckboxView, options: CheckboxFlags) =>
  options.value ?? state.field.name ?? options.name
const isDisabled = (state: CheckboxView, options: CheckboxFlags) => {
  const { group } = state
  return Boolean(
    state.field.disabled ||
    state.itemDisabled ||
    (group && isCheckboxGroupDisabled(group.state, group.options)) ||
    options.disabled,
  )
}
/** Whether a parent checkbox drives the group: it has `allValues`. */
const withParent = (group: Group | undefined): group is Group =>
  group !== undefined && group.options.allValues !== undefined
/** The tick the group gives the checkbox, if it gives one. */
const groupChecked = (state: CheckboxView, options: CheckboxFlags) => {
  const { group } = state
  if (!group) return undefined
  const value = itemValue(state, options)
  if (!options.parent && value !== undefined) return group.state.value.includes(value)
  if (options.parent && withParent(group)) {
    return getCheckboxGroupParentState(group.state, group.options).checked
  }
  return undefined
}
/** The hidden input's tick: the group's, else the checkbox's own. */
const inputChecked = (state: CheckboxView, options: CheckboxFlags) =>
  groupChecked(state, options) ?? state.checked
/** The tick the parts render: with a parent, only the group's (else the `checked` prop). */
const isChecked = (state: CheckboxView, options: CheckboxFlags) =>
  withParent(state.group)
    ? (groupChecked(state, options) ?? Boolean(options.checked))
    : inputChecked(state, options)
const isIndeterminate = (state: CheckboxView, options: CheckboxFlags) => {
  const { group } = state
  return Boolean(
    options.indeterminate ||
    (options.parent &&
      withParent(group) &&
      getCheckboxGroupParentState(group.state, group.options).indeterminate),
  )
}
const isIndicatorRendered = (state: CheckboxView, options: CheckboxFlags) =>
  isChecked(state, options) || isIndeterminate(state, options)

const styleHooks = {
  'data-checked': (state: CheckboxView, options: CheckboxFlags) =>
    present(isChecked(state, options) && !isIndeterminate(state, options)),
  'data-unchecked': (state: CheckboxView, options: CheckboxFlags) =>
    present(!isChecked(state, options) && !isIndeterminate(state, options)),
  'data-indeterminate': (state: CheckboxView, options: CheckboxFlags) =>
    present(isIndeterminate(state, options)),
  'data-disabled': (state: CheckboxView, options: CheckboxFlags) =>
    present(isDisabled(state, options)),
  'data-readonly': (_: CheckboxView, options: CheckboxFlags) => present(options.readOnly),
  'data-required': (_: CheckboxView, options: CheckboxFlags) => present(options.required),
  'data-pending': (state: CheckboxView) => present(state.pending === true),
}
const partState = (state: CheckboxView, options: CheckboxFlags) => ({
  checked: isChecked(state, options),
  disabled: isDisabled(state, options),
  readOnly: options.readOnly,
  required: options.required,
  indeterminate: isIndeterminate(state, options),
  pending: state.pending === true,
  actionError: state.actionError,
})

export interface CheckboxApi {
  /** Writes the renderer's group instance and Field.Item `disabled`; equal values write nothing. */
  setParent(group: AnyInstance | undefined, itemDisabled: boolean): void
  /** The hidden input's change: `onCheckedChange`, then the group's change, then the write. */
  changeHiddenInput(checked: unknown, event: Event): void
  /** The root's element (its `bind`): the group's child registry and the Indicator's motion. */
  attachRoot(element: Element, part: PartContext): () => void
  /** The Indicator's element (its `bind`); returns the detach. */
  attachIndicator(element: Element): () => void
  /** Keeps the hidden input's `indeterminate` property in line with the state (its `bind`). */
  attachInput(element: HTMLInputElement): () => void
}

/**
 * The child's side of its group, after each change of what it reads: the rendered id for the
 * parent's `aria-controls` and the disabled state the parent's press keeps, as upstream's effects
 * kept them.
 */
function bindGroupChild(instance: AnyInstance, element: Element, part: PartContext) {
  let id: [key: unknown[], release: () => void] | undefined
  let disabled: [key: unknown[], release: () => void] | undefined
  const sync = (key: unknown[], last: typeof id, run: () => () => void) => {
    if (last && last[0].every((value, index) => Object.is(value, key[index]))) return last
    last?.[1]()
    return [key, key[0] ? run() : () => {}] as typeof id
  }
  let current: { group: Group | undefined; value: string | undefined; parent: boolean } = {
    group: undefined,
    value: undefined,
    parent: false,
  }
  const register = (off: boolean) => {
    const { group, value, parent } = current
    const api = group?.instance.api as CheckboxGroupApi | undefined
    const own = !off && withParent(group) && value !== undefined
    id = sync([own && !parent && element.id ? api : undefined, value, element.id], id, () =>
      api!.registerChild(value!, element.id),
    )
    const flag =
      isDisabled(instance.state as never, instance.options as never) ||
      Boolean((instance.options as CheckboxFlags).readOnly)
    disabled = sync([own ? api : undefined, value, flag], disabled, () =>
      api!.setChildDisabled(value!, flag),
    )
  }
  const stop = instance.watch((tracker) => {
    const { state, options } = instance.view(tracker) as unknown as {
      state: CheckboxView
      options: CheckboxFlags
    }
    current = { group: state.group, value: itemValue(state, options), parent: options.parent }
    isDisabled(state, options)
    void options.readOnly
    register(false)
  })
  const stopProps = part.watchProps?.(() => register(false))
  return () => {
    stop()
    stopProps?.()
    register(true)
  }
}

/**
 * The Indicator's enter and exit, as upstream's `useTransitionStatus` and its exit wait: mounted
 * with `starting` for a frame when the checkbox is ticked, `ending` until the element's animations
 * finish when it is unticked, then unmounted.
 */
function bindIndicatorMotion(instance: AnyInstance, set: (key: string, value: unknown) => void) {
  const frame = new Frame()
  const read = () => instance.state as unknown as CheckboxView
  const exit = createAnimationsFinished({
    getElement: () => read().indicatorElement,
    batch: getAnimationsBatched,
  })
  let abort: AbortController | undefined
  let first = true
  const end = () =>
    instance.batch(() => {
      set('indicatorMounted', false)
      set('transitionStatus', undefined)
    })
  const stop = instance.watch((tracker) => {
    const view = instance.view(tracker) as unknown as {
      state: CheckboxView
      options: CheckboxFlags
    }
    const { state } = view
    const rendered = isIndicatorRendered(state, view.options)
    const mounted = state.indicatorMounted
    const status = state.transitionStatus
    if (first) {
      first = false
      // The server and the first render mounted the indicator from the tick, with no motion.
      if (status === undefined && mounted !== rendered) {
        set('indicatorMounted', rendered)
        return
      }
    }
    if (rendered) {
      abort?.abort()
      abort = undefined
      if (!mounted) {
        instance.batch(() => {
          set('indicatorMounted', true)
          set('transitionStatus', 'starting')
        })
      } else if (status !== undefined) {
        frame.request(() => set('transitionStatus', undefined))
      }
    } else if (mounted && status !== 'ending') {
      frame.cancel()
      set('transitionStatus', 'ending')
      abort = new AbortController()
      if (state.indicatorElement) exit.run(end, abort.signal)
      else end()
    }
  })
  return () => {
    stop()
    frame.cancel()
    exit.cancel()
    abort?.abort()
  }
}

// The Indicator's enter and exit are the primitive's state: the binding runtime adds no presence.
const indicatorCapability: Behavior = {
  name: 'checkboxIndicator',
  capability: { name: 'checkboxIndicator', slots: ['indicator'] },
}

/**
 * Checkbox as a primitive (01 · The primitive): a root that forwards its press to the hidden input,
 * whose `change` commits, and an Indicator present while the checkbox is ticked or mixed, with its
 * enter and exit. The hidden input and the Field come from the `hiddenInput` and `fieldControl`
 * behaviors, as Switch's. In a CheckboxGroup (its `group` key, which the renderer writes with
 * `setParent`) the tick is the group's value, and a parent checkbox's is the group's state.
 */
export const checkboxPrimitive = /* @__PURE__ */ definePrimitive({
  name: 'checkbox',
  options: checkboxOptions,
  uses: [
    /* @__PURE__ */ fieldControl({
      input: 'input',
      parts: ['indicator'],
      value: (state: CheckboxView, options: CheckboxFlags) =>
        state.group ? state.group.state.value : inputChecked(state, options),
      labelable: (options: CheckboxFlags) => (options.nativeButton ? 'root' : 'input'),
      disabled: isDisabled,
      grouped: (state: CheckboxView) => state.group !== undefined,
      ownsControlId: (state: CheckboxView, scope: unknown) => state.group?.state.scope !== scope,
      registration: (state: CheckboxView, options: CheckboxFlags) =>
        options.parent ? undefined : { value: state.group ? itemValue(state, options) : undefined },
    }),
    /* @__PURE__ */ hiddenInput({
      type: 'checkbox',
      key: 'checked',
      checked: inputChecked,
      name: (state: CheckboxView, options: CheckboxFlags) => state.field.name ?? options.name,
      value: (state: CheckboxView, options: CheckboxFlags) =>
        getCheckboxInputValue({
          value: options.value,
          grouped: state.group !== undefined,
          checked: inputChecked(state, options),
        }),
      uncheckedValue: (state: CheckboxView, options: CheckboxFlags) =>
        state.group || options.parent ? undefined : options.uncheckedValue,
      readOnly: (options: CheckboxFlags) => options.readOnly,
    }),
    /* @__PURE__ */ pressable({
      disabled: isDisabled,
      native: (options: CheckboxFlags) => options.nativeButton,
    }),
    indicatorCapability,
  ],
  state: checkboxState,
  api: (context): CheckboxApi => {
    const { instance } = context
    const state = context.state as unknown as CheckboxView
    const set = context.set as (key: string, value: unknown) => void
    return {
      setParent(group, itemDisabled) {
        if (state.group?.instance !== group) set('group', group)
        set('itemDisabled', itemDisabled)
      },
      changeHiddenInput(value, event) {
        const checked = Boolean(value)
        const options = context.options as CheckboxFlags
        const { group } = state
        const item = itemValue(state, options)
        context.change('checked', checked, {
          reason: REASONS.none,
          event,
          beforeWrite(details) {
            const api = group?.instance.api as CheckboxGroupApi | undefined
            if (!api || (options.parent && !withParent(group))) return
            if (options.parent) api.toggleParent(details as never)
            else if (item !== undefined && withParent(group)) {
              api.toggleChild(item, checked, details as never)
            } else if (item !== undefined) {
              api.setValue(
                getNextCheckboxGroupValue(group!.state.value, item, checked),
                details as never,
              )
            }
          },
        })
      },
      attachRoot(element, part) {
        const child = bindGroupChild(instance, element, part)
        const motion = bindIndicatorMotion(instance, set)
        return () => {
          child()
          motion()
        }
      },
      attachIndicator(element) {
        set('indicatorElement', element)
        return () => {
          if (state.indicatorElement === element) set('indicatorElement', undefined)
        }
      },
      attachInput(element) {
        return instance.watch((tracker) => {
          const view = instance.view(tracker) as unknown as {
            state: CheckboxView
            options: CheckboxFlags
          }
          inputChecked(view.state, view.options)
          element.indeterminate = isIndeterminate(view.state, view.options)
        })
      },
    }
  },
  agent: { actions: ['checked'] },
  slots: (slot) => ({
    root: slot({
      attrs: {
        role: 'checkbox',
        'aria-checked': (state, options) =>
          isIndeterminate(state, options) ? 'mixed' : String(isChecked(state, options)),
        'aria-readonly': (_, options) => (options.readOnly ? 'true' : undefined),
        'aria-required': (_, options) => (options.required ? 'true' : undefined),
        'data-parent': (_, options) => present(options.parent),
        'aria-controls': (state, options) =>
          options.parent && withParent(state.group)
            ? getCheckboxGroupControls(state.group.state, state.group.options)
            : undefined,
        ...styleHooks,
      },
      on: {
        keydown(event, { state }) {
          handleCheckboxKeyDown(event, () => state.inputElement ?? null)
        },
      },
      press({ state, options }, event) {
        if (options.readOnly || isDisabled(state, options)) return
        // The input dispatches `change`; a wrapping label must not activate it a second time.
        event.preventDefault()
        if (state.inputElement) dispatchClickWithModifiers(state.inputElement, event as MouseEvent)
      },
      bind: (el, part) => part.api.attachRoot(el, part),
      state: partState,
    }),
    indicator: slot({
      props: {
        keepMounted: /* @__PURE__ */ opt.boolean({
          default: false,
          doc: 'Whether to keep the element in the DOM when the checkbox is not checked.',
        }),
      },
      attrs: {
        ...styleHooks,
        'data-starting-style': (state) => present(state.transitionStatus === 'starting'),
        'data-ending-style': (state) => present(state.transitionStatus === 'ending'),
      },
      present: (state, options, props) =>
        Boolean(props.keepMounted) || state.indicatorMounted || isIndicatorRendered(state, options),
      bind: (el, { api }) => api.attachIndicator(el),
      state: (state, options) => ({
        ...partState(state, options),
        transitionStatus: state.transitionStatus,
      }),
    }),
    input: slot({
      attrs: {
        disabled: (state, options) => present(isDisabled(state, options)),
        required: (_, options) => present(options.required),
        form: (_, options) => options.form,
        // A parent checkbox submits nothing; its style still follows the name.
        name: (state, options) => (options.parent ? undefined : (state.field.name ?? options.name)),
      },
      bind: (el, { api }) => api.attachInput(el as HTMLInputElement),
    }),
    uncheckedInput: slot({
      attrs: {
        disabled: (state, options) => present(isDisabled(state, options)),
        form: (_, options) => options.form,
      },
    }),
  }),
})

/** The element each part renders as (`scripts/ui/gen-parts.ts`); the inputs are the renderer's. */
export const checkboxTags = { root: 'span', indicator: 'span' } as const

/** Whether the checkbox ignores user interaction: its own, its Field's, Field.Item's or group's. */
export const isCheckboxDisabled = (instance: AnyInstance) =>
  isDisabled(instance.state as never, instance.options as never)

/** The text of the docs data (`scripts/ui/docs/primitive.ts`): what the descriptors cannot hold. */
export const checkboxDocs = {
  component: 'Checkbox',
  source: 'packages/ui-dom/src/checkbox.ts',
  parts: {
    Indicator: {
      slot: 'indicator',
      export: 'CheckboxIndicator',
      description: 'Indicates whether the checkbox is ticked.\nRenders a `<span>` element.',
      attributes: {
        'data-checked': 'Present when the checkbox is checked.',
        'data-unchecked': 'Present when the checkbox is not checked.',
        'data-indeterminate': 'Present when the checkbox is in an indeterminate state.',
        'data-disabled': 'Present when the checkbox is disabled.',
        'data-readonly': 'Present when the checkbox is readonly.',
        'data-required': 'Present when the checkbox is required.',
        'data-starting-style': 'Present when the checkbox indicator begins animating in.',
        'data-ending-style': 'Present when the checkbox indicator is animating out.',
        'data-valid': 'Present when the checkbox is in a valid state (when wrapped in Field.Root).',
        'data-invalid':
          'Present when the checkbox is in an invalid state (when wrapped in Field.Root).',
        'data-touched': 'Present when the checkbox has been touched (when wrapped in Field.Root).',
        'data-dirty': "Present when the checkbox's value has changed (when wrapped in Field.Root).",
        'data-filled': 'Present when the checkbox is checked (when wrapped in Field.Root).',
        'data-focused': 'Present when the checkbox is focused (when wrapped in Field.Root).',
        'data-pending': 'Present while a `checkedChangeAction` run is pending or waiting.',
      },
    },
    Root: {
      slot: 'root',
      export: 'CheckboxRoot',
      description:
        'Represents the checkbox itself.\nRenders a `<span>` element and a hidden `<input>` beside.',
      options: true,
      attributes: {
        'data-checked': 'Present when the checkbox is checked.',
        'data-unchecked': 'Present when the checkbox is not checked.',
        'data-indeterminate': 'Present when the checkbox is in an indeterminate state.',
        'data-disabled': 'Present when the checkbox is disabled.',
        'data-readonly': 'Present when the checkbox is readonly.',
        'data-required': 'Present when the checkbox is required.',
        'data-valid': 'Present when the checkbox is in a valid state (when wrapped in Field.Root).',
        'data-invalid':
          'Present when the checkbox is in an invalid state (when wrapped in Field.Root).',
        'data-touched': 'Present when the checkbox has been touched (when wrapped in Field.Root).',
        'data-dirty': "Present when the checkbox's value has changed (when wrapped in Field.Root).",
        'data-filled': 'Present when the checkbox is checked (when wrapped in Field.Root).',
        'data-focused': 'Present when the checkbox is focused (when wrapped in Field.Root).',
        'data-pending': 'Present while a `checkedChangeAction` run is pending or waiting.',
      },
      internal: ['data-parent'],
      props: {
        name: {
          default: 'undefined',
        },
        defaultChecked: {
          description:
            'Whether the checkbox is initially ticked.\n\nTo render a controlled checkbox, use the `checked` prop instead.',
        },
        checked: {
          default: 'undefined',
          description:
            'Whether the checkbox is currently ticked.\n\nTo render an uncontrolled checkbox, use the `defaultChecked` prop instead.',
        },
        onCheckedChange: {
          description: 'Event handler called when the checkbox is ticked or unticked.',
        },
        value: {
          description:
            'The checkbox\'s value. Identifies it within a [Checkbox Group](https://base-ui.com/react/components/checkbox-group), falling back to `name` when omitted.\nWhen submitting a form, a checked box submits `value`; with no `value`, it submits the native "on".',
        },
        form: {
          description:
            'Identifies the form that owns the hidden input.\nUseful when the checkbox is rendered outside the form.',
        },
        nativeButton: {
          description:
            'Whether the component renders a native `<button>` element when replacing it\nvia the `render` prop.\nSet to `true` if the rendered element is a native button.',
        },
        parent: {
          description:
            'Whether the checkbox controls a group of child checkboxes.\n\nMust be used in a [Checkbox Group](https://base-ui.com/react/components/checkbox-group).',
        },
        uncheckedValue: {
          description:
            'The value submitted with the form when the checkbox is unchecked.\nBy default, unchecked checkboxes do not submit any value, matching native checkbox behavior.',
        },
        inputRef: {
          type: 'React.Ref<HTMLInputElement>',
          default: null,
          required: false,
          description: 'A ref to access the hidden `<input>` element.',
        },
      },
    },
  },
}

/** The values the server HTML state space renders (`scripts/ui/ssr-html/ssr-html-derive.ts`). */
export const checkboxSamples = {
  uncheckedValue: [undefined, 'no'],
}

export const checkboxTree: PartTree = {
  component: 'Checkbox',
  root: {
    part: 'Field.Root',
    when: 'field',
    children: [
      { part: 'Field.Label', children: ['Agree'] },
      {
        part: 'Root',
        keep: true,
        options: true,
        children: [{ part: 'Indicator', bind: { keepMounted: 'keepMounted' } }],
      },
    ],
  },
}
