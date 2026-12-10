import type {
  ClipboardLabels,
  ClipboardStatus,
  ClipboardStatusChangeEventDetails,
  ClipboardStatusChangeReason,
  ClipboardValue,
} from '@hamur/ui-core'
import type { PartProps } from '../internals/primitive.svelte'

export interface ClipboardRootState {
  /**
   * Where the copy is: `idle`, `copying` while the value is written, `copied` or `failed` until
   * the timeout.
   */
  status: ClipboardStatus
  /** Whether the component should ignore user interaction. */
  disabled: boolean
}

export type ClipboardRootStatusChangeEventReason = ClipboardStatusChangeReason
export type ClipboardRootStatusChangeEventDetails = ClipboardStatusChangeEventDetails
export type ClipboardRootLabels = ClipboardLabels

export interface ClipboardRootProps extends PartProps<ClipboardRootState> {
  /**
   * The text written on a press, or a function called once per press that returns it or a
   * promise of it.
   */
  value: ClipboardValue
  /**
   * The milliseconds `copied` and `failed` last before the status returns to `idle`;
   * `Infinity` keeps the result until the next press.
   * @default 2000
   */
  timeout?: number | undefined
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /** Event handler called on every status change, `copying` and `idle` included. */
  onStatusChange?:
    | ((status: ClipboardStatus, eventDetails: ClipboardRootStatusChangeEventDetails) => void)
    | undefined
  /** The texts, in English by default: the Trigger's name and the announcements. */
  labels?: Partial<ClipboardLabels> | undefined
}

export interface ClipboardLabelState extends ClipboardRootState {}

export interface ClipboardLabelProps extends Omit<PartProps<ClipboardLabelState>, 'ref'> {
  ref?: HTMLLabelElement | null | undefined
}

export interface ClipboardInputState extends ClipboardRootState {}

export interface ClipboardInputProps extends Omit<PartProps<ClipboardInputState>, 'ref'> {
  ref?: HTMLInputElement | null | undefined
}

export interface ClipboardValueState extends ClipboardRootState {}

export interface ClipboardValueProps extends PartProps<ClipboardValueState> {}

export interface ClipboardTriggerState extends ClipboardRootState {}

export interface ClipboardTriggerProps extends Omit<PartProps<ClipboardTriggerState>, 'ref'> {
  ref?: HTMLButtonElement | null | undefined
  /**
   * Whether the button stays focusable when disabled.
   * @default false
   */
  focusableWhenDisabled?: boolean | undefined
  /**
   * Whether the rendered element is a native `<button>`. Set to `false` when `render` is not one.
   * @default true
   */
  nativeButton?: boolean | undefined
}

export interface ClipboardIndicatorState extends ClipboardRootState {}

export interface ClipboardIndicatorProps extends PartProps<ClipboardIndicatorState> {}

export interface ClipboardStatusProps extends PartProps<ClipboardRootState> {}
