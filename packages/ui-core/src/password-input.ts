import { REASONS, createChangeEventDetails, toNativeEvent } from './events'
import type { ChangeEventDetails } from './events'
import type { Props } from './props'
import { getToggleProps } from './toggle'

/**
 * The pure decisions of Password Input, a component upstream does not have
 * (`docs/design/log/password-input.md`): the Input's type from the visibility and its
 * `autocomplete`, `autocapitalize` and `spellcheck` defaults, the Toggle's fixed name,
 * `aria-pressed` and `aria-controls`, and the cancelable request a press makes. The listeners,
 * the focus rule and the selection restore are dom's `PasswordInputController`.
 */

export type PasswordInputChangeReason =
  | typeof REASONS.triggerPress
  | typeof REASONS.formSubmit
  | typeof REASONS.formReset
  | typeof REASONS.pageRestore

export type PasswordInputChangeEventDetails = ChangeEventDetails<PasswordInputChangeReason>

export function createPasswordInputChangeDetails(
  reason: PasswordInputChangeReason,
  event?: Event | undefined,
  trigger?: Element | undefined,
): PasswordInputChangeEventDetails {
  return createChangeEventDetails(reason, event, trigger)
}

// ---------------------------------------------------------------------------------------------
// Texts
// ---------------------------------------------------------------------------------------------

export interface PasswordInputLabels {
  /** The Toggle's name when the application gives none. It never changes with the state. */
  toggle: string
}

export const DEFAULT_PASSWORD_INPUT_LABELS: PasswordInputLabels = {
  toggle: 'Show password',
}

/** The labels with the application's overrides applied; an `undefined` override is ignored. */
export function getPasswordInputLabels(
  labels: Partial<PasswordInputLabels> | undefined,
): PasswordInputLabels {
  const result = { ...DEFAULT_PASSWORD_INPUT_LABELS }
  if (labels) {
    for (const key of Object.keys(labels) as (keyof PasswordInputLabels)[]) {
      const value = labels[key]
      if (value !== undefined) {
        result[key] = value
      }
    }
  }
  return result
}

export const PASSWORD_INPUT_TOGGLE_IN_LABEL_WARNING =
  'PasswordInput: a `PasswordInput.Toggle` is rendered inside a `label`, so the label names the ' +
  'button as well as the input, and a press on the label text may activate the Toggle. Render ' +
  'the Toggle beside the Input inside `PasswordInput.Root`, outside any `label` or `Field.Label`.'

// ---------------------------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------------------------

export function getPasswordInputType(visible: boolean) {
  return visible ? 'text' : 'password'
}

export interface PasswordInputInputPropsOptions {
  visible: boolean
  autoComplete?: string | undefined
  autoCapitalize?: string | undefined
  spellCheck?: boolean | 'true' | 'false' | undefined
}

/** The Input: the type from the visibility, and the defaults the application's values replace. */
export function getPasswordInputProps(options: PasswordInputInputPropsOptions): Props {
  return {
    type: getPasswordInputType(options.visible),
    autoComplete: options.autoComplete ?? 'current-password',
    autoCapitalize: options.autoCapitalize ?? 'off',
    spellCheck: options.spellCheck ?? false,
  }
}

export interface PasswordInputTogglePropsOptions {
  visible: boolean
  disabled: boolean
  /** The Input's id. */
  controlsId: string | undefined
  /** `labels.toggle`, or `undefined` when the application names the Toggle itself. */
  label: string | undefined
  /** While server markup hydrates, the Toggle is laid out but not shown. */
  hideUntilHydrated: boolean
  /** Requests the change; the adapter reports it and commits it unless canceled. */
  onVisibleChange(visible: boolean, details: PasswordInputChangeEventDetails): void
}

/**
 * The Toggle: `aria-pressed` from the visibility, `aria-controls` the Input, a fixed name, and a
 * click that requests the other visibility with `trigger-press` and the Toggle as trigger.
 */
export function getPasswordToggleProps(options: PasswordInputTogglePropsOptions): Props {
  const { visible, disabled } = options
  const toggleProps = getToggleProps<PasswordInputChangeReason>({
    pressed: visible,
    createDetails: (event) =>
      createPasswordInputChangeDetails(
        REASONS.triggerPress,
        toNativeEvent(event),
        event?.currentTarget ?? undefined,
      ),
    onPressedChange(pressed, details) {
      options.onVisibleChange(pressed, details)
    },
    setPressed() {},
  })
  return {
    ...toggleProps,
    'aria-controls': options.controlsId,
    'aria-label': options.label,
    style: options.hideUntilHydrated ? { visibility: 'hidden' } : undefined,
    onClick(event: any) {
      if (disabled) {
        return
      }
      toggleProps.onClick(event)
    },
  }
}
