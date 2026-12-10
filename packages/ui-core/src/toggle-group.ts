import type { ChangeAction } from './action'
import { REASONS } from './events'
import type { ChangeEventDetails } from './events'
import { defineOptions, opt } from './primitive'
import type { ChangeDetails, Primitive } from './primitive'
import type { Props } from './props'
import type { RovingFocus } from './roving-focus'

type NoneDetails = ChangeEventDetails<typeof REASONS.none>

/** The state `valueChangeAction` adds (decision 210). */
export interface ToggleGroupActionState {
  /** Whether a `valueChangeAction` run is pending or waiting. */
  pending: boolean
  /** The reason the last run failed, until the next change starts. */
  actionError: unknown
}

export type ToggleGroupOrientation = 'horizontal' | 'vertical'

export interface ToggleGroupState {
  disabled: boolean
  multiple: boolean
  orientation: ToggleGroupOrientation
}

/** The props of the group element: a plain group role (the roving focus comes from the composite). */
export function getToggleGroupProps(): Props {
  return { role: 'group' }
}

/** A toolbar, or a toolbar group, that disables its toggle groups disables this one too. */
export function resolveToggleGroupDisabled(options: {
  toolbarDisabled: boolean | undefined
  toolbarGroupDisabled: boolean | undefined
  disabled: boolean
}) {
  return (
    (options.toolbarDisabled ?? false) ||
    (options.toolbarGroupDisabled ?? false) ||
    options.disabled
  )
}

/**
 * Whether the group was given a `value` or `defaultValue`, as opposed to the empty default. A
 * `Toggle` in a group without one warns that it has no `value`.
 */
export function isToggleGroupValueInitialized(
  value: readonly unknown[] | undefined,
  defaultValue: readonly unknown[] | undefined,
) {
  return value !== undefined || defaultValue !== undefined
}

/** The group value after a toggle is pressed or released. */
export function getNextToggleGroupValue<Value extends string>(options: {
  multiple: boolean
  groupValue: readonly Value[]
  value: Value
  nextPressed: boolean
}): Value[] {
  const { multiple, groupValue, value, nextPressed } = options
  if (!multiple) {
    return nextPressed ? [value] : []
  }

  const next = groupValue.slice()
  if (nextPressed) {
    next.push(value)
  } else {
    next.splice(groupValue.indexOf(value), 1)
  }
  return next
}

/**
 * The group's `setGroupValue`, which `getToggleProps` calls for a toggle that has a `value`. It
 * reports the new group value to `onValueChange` and commits it unless that cancels the change;
 * `details` is shared with the toggle's own `onPressedChange`.
 */
export function commitToggleGroupValue<Value extends string>(options: {
  multiple: boolean
  groupValue: readonly Value[]
  value: Value
  nextPressed: boolean
  details: NoneDetails
  onValueChange?: ((groupValue: Value[], details: NoneDetails) => void) | undefined
  /** Commits an uncontrolled change. */
  setValue(groupValue: Value[]): void
}) {
  const { details } = options
  const next = getNextToggleGroupValue(options)

  options.onValueChange?.(next, details)

  if (details.isCanceled) {
    return
  }

  options.setValue(next)
}

const EMPTY: readonly string[] = []

/** ToggleGroup's options (dom's `toggleGroupPrimitive`), here so a toggle can type its group. */
export const toggleGroupOptions = /* @__PURE__ */ defineOptions({
  value: /* @__PURE__ */ opt.action(
    /* @__PURE__ */ opt.value<readonly string[], typeof REASONS.none>({
      controlled: true,
      default: EMPTY,
      reasons: [REASONS.none],
      doc: 'The pressed state of the toggle group represented by an array of the values of all pressed toggle buttons.',
    }),
  ),
  valueChangeAction: /* @__PURE__ */ opt.value<
    ChangeAction<readonly string[], ChangeDetails<typeof REASONS.none>>
  >({
    action: true,
    doc: 'An async function run after `onValueChange` with the new value and its details, which carry a `signal`. While its promise is pending, the group shows the new value and has `data-pending`; when it rejects, the group shows the last confirmed value again.',
  }),
  onActionError: /* @__PURE__ */ opt.value<
    (error: unknown, details: ChangeDetails<typeof REASONS.none>) => void
  >({
    doc: 'Called with the reason when `valueChangeAction` fails. Without it, the error is reported with `reportError`.',
  }),
  disabled: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether the toggle group should ignore user interaction.',
  }),
  orientation: /* @__PURE__ */ opt.enum(['horizontal', 'vertical'], {
    default: 'horizontal',
  }),
  loopFocus: /* @__PURE__ */ opt.boolean({
    default: true,
    doc: 'Whether to loop keyboard focus back to the first item when the end of the list is reached while using the arrow keys.',
  }),
  multiple: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'When `false` only one item in the group can be pressed. If any item in the group becomes pressed, the others will become unpressed. When `true` multiple items can be pressed.',
  }),
})

/** The state a ToggleGroup keeps besides its value. */
export interface ToggleGroupStateInit {
  /** The group sits in a Toolbar, whose roving focus its toggles join. */
  inToolbar: boolean
  /** The enclosing Toolbar or Toolbar.Group is disabled. */
  toolbarDisabled: boolean
  /** The enclosing Toolbar's roving focus, which the group's toggles join. */
  toolbarRoving: RovingFocus | undefined
  rtl: boolean
}

export interface ToggleGroupApi {
  /** A toggle's press: the group's next value, reported with the toggle's details. */
  setGroupValue(value: string, pressed: boolean, details: ChangeDetails): void
  /** The renderer's Toolbar and Toolbar.Group around the group, and the Toolbar's roving focus. */
  setToolbar(inToolbar: boolean, disabled: boolean, roving?: RovingFocus | undefined): void
  readonly roving: RovingFocus
}

/** The group as a toggle links it (`linked()`). */
export type ToggleGroupShape = Primitive<
  typeof toggleGroupOptions,
  ToggleGroupStateInit,
  ToggleGroupApi,
  {}
>

/** Whether the group, or a Toolbar around it, is disabled. */
export const isToggleGroupDisabled = (
  state: { readonly toolbarDisabled: boolean },
  options: { readonly disabled: boolean },
) => options.disabled || state.toolbarDisabled
