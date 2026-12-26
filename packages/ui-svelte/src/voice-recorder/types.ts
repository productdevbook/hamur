import type {
  ChangeEventDetails,
  FieldRootState,
  VoiceRecorderActions,
  VoiceRecorderChangeReason,
  VoiceRecorderError as VoiceRecorderErrorCode,
  VoiceRecorderLabels,
  VoiceRecorderMode,
  VoiceRecorderStatus,
  VoiceRecorderTimeType,
  VoiceRecording,
} from '@hamur/ui-core'
import type { PartProps } from '../internals/primitive.svelte'
import type { HTMLAudioAttributes } from 'svelte/elements'

export interface VoiceRecorderRootState extends FieldRootState {
  status: VoiceRecorderStatus
  error: VoiceRecorderErrorCode | null
  /** Whether the press that started the recording is held. */
  holding: boolean
  /** Whether letting go of the held press discards the recording. */
  cancelArmed: boolean
  /** Whether the browser or the device mutes the microphone. */
  muted: boolean
}

export type VoiceRecorderRootActions = VoiceRecorderActions
export type VoiceRecorderRootChangeEventReason = VoiceRecorderChangeReason
export type VoiceRecorderRootChangeEventDetails =
  ChangeEventDetails<VoiceRecorderRootChangeEventReason>
export type VoiceRecorderRootLabels = VoiceRecorderLabels

export interface VoiceRecorderRootProps extends PartProps<VoiceRecorderRootState> {
  /**
   * The recording. Use when controlled.
   */
  value?: VoiceRecording | null | undefined
  /**
   * The recording when the component is initially rendered. Use when uncontrolled.
   * @default null
   */
  defaultValue?: VoiceRecording | null | undefined
  /**
   * Event handler called when a recording is made or discarded. The form already has the new
   * recording, so it can be submitted from here.
   */
  onValueChange?:
    | ((value: VoiceRecording | null, eventDetails: VoiceRecorderRootChangeEventDetails) => void)
    | undefined
  /**
   * Event handler called when the status changes.
   */
  onStatusChange?:
    | ((status: VoiceRecorderStatus, eventDetails: VoiceRecorderRootChangeEventDetails) => void)
    | undefined
  /**
   * Event handler called when recording fails.
   */
  onError?:
    | ((error: VoiceRecorderErrorCode, eventDetails: VoiceRecorderRootChangeEventDetails) => void)
    | undefined
  /**
   * How the Trigger records: a press starts and another stops, or it records while held.
   * @default 'toggle'
   */
  mode?: VoiceRecorderMode | undefined
  /**
   * How far a held press slides to discard, in pixels.
   * @default 75
   */
  cancelDistance?: number | undefined
  /**
   * How far a held press slides to record hands-free, in pixels.
   * @default 50
   */
  lockDistance?: number | undefined
  /**
   * The shortest recording kept, in seconds.
   * @default 0.5
   */
  minDuration?: number | undefined
  /**
   * The longest recording, in seconds. It stops and is kept there.
   */
  maxDuration?: number | undefined
  /**
   * How many seconds before `maxDuration` the time left is announced.
   * @default 10
   */
  warningTime?: number | undefined
  /**
   * The format to record in, or a list in order of preference.
   */
  mimeType?: string | readonly string[] | undefined
  /**
   * The audio constraints of the microphone request.
   * @default true
   */
  constraints?: true | MediaTrackConstraints | undefined
  /**
   * The audio bit rate of the recording.
   */
  bitsPerSecond?: number | undefined
  /**
   * How many bars the Waveform draws and the recording keeps.
   * @default 48
   */
  bars?: number | undefined
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Whether a recording is required before submitting a form.
   * @default false
   */
  required?: boolean | undefined
  /**
   * Identifies the field when a form is submitted.
   */
  name?: string | undefined
  /**
   * Identifies the form that owns the hidden input.
   */
  form?: string | undefined
  /**
   * The locale of the times. Defaults to the user's runtime locale.
   */
  locale?: Intl.LocalesArgument | undefined
  /**
   * The buttons' names, the spoken times, the announcements and the error texts, in English by
   * default.
   */
  labels?: Partial<VoiceRecorderLabels> | undefined
  /**
   * A ref to imperative actions: `start`, `pause`, `resume`, `stop` and `cancel`.
   */
  actionsRef?: { current: VoiceRecorderRootActions | null } | undefined
}

export interface VoiceRecorderButtonState extends VoiceRecorderRootState {
  /** Whether a press of the button does nothing. */
  disabled: boolean
}
export interface VoiceRecorderButtonProps<State> extends PartProps<State> {
  /**
   * Whether the component renders a native `<button>` element when replacing it.
   * @default true
   */
  nativeButton?: boolean | undefined
  /**
   * Whether the button stays focusable while a press of it does nothing.
   * @default true
   */
  focusableWhenDisabled?: boolean | undefined
}
export interface VoiceRecorderTriggerState extends VoiceRecorderButtonState {}
export interface VoiceRecorderTriggerProps extends VoiceRecorderButtonProps<VoiceRecorderTriggerState> {}
export interface VoiceRecorderPauseState extends VoiceRecorderButtonState {}
export interface VoiceRecorderPauseProps extends VoiceRecorderButtonProps<VoiceRecorderPauseState> {}
export interface VoiceRecorderCancelState extends VoiceRecorderButtonState {}
export interface VoiceRecorderCancelProps extends VoiceRecorderButtonProps<VoiceRecorderCancelState> {}

export interface VoiceRecorderTimeState extends VoiceRecorderRootState {
  type: VoiceRecorderTimeType
}
export interface VoiceRecorderTimeSpokenProps extends PartProps<Record<string, never>> {}

export interface VoiceRecorderTimeDrawnProps extends PartProps<Record<string, never>> {}

export interface VoiceRecorderTimeProps extends PartProps<VoiceRecorderTimeState> {
  /**
   * Which time to show: the time recorded, or the time left of `maxDuration`.
   * @default 'elapsed'
   */
  type?: VoiceRecorderTimeType | undefined
}

export interface VoiceRecorderWaveformState extends VoiceRecorderRootState {}
export interface VoiceRecorderWaveformProps extends PartProps<VoiceRecorderWaveformState> {}

export interface VoiceRecorderAudioState {}
export interface VoiceRecorderAudioProps
  extends PartProps<VoiceRecorderAudioState>, Omit<HTMLAudioAttributes, keyof PartProps> {}

export interface VoiceRecorderErrorState {
  error: VoiceRecorderErrorCode | null
}
export interface VoiceRecorderErrorProps extends PartProps<VoiceRecorderErrorState> {}

export interface VoiceRecorderStatusState {}
export interface VoiceRecorderStatusProps extends PartProps<VoiceRecorderStatusState> {}
