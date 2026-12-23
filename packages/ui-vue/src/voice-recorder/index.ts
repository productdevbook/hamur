import { createTextVNode, h, onMounted, onUpdated, shallowRef } from 'vue'
import type { VNode } from 'vue'
import type {
  ChangeEventDetails,
  FieldRootState,
  VoiceRecorderActions,
  VoiceRecorderChangeReason,
  VoiceRecorderError as VoiceRecorderErrorCode,
  VoiceRecorderLabels,
  VoiceRecorderStatus as VoiceRecorderStatusValue,
  VoiceRecorderTimeType,
} from '@hamur/ui-core'
import { getClipboardTriggerText } from '@hamur/ui-dom'
import {
  VoiceRecorderFieldLink,
  getVoiceRecorderErrorText,
  getVoiceRecorderPartTime,
  getVoiceRecorderViewStatus,
  getVoiceRecorderWaveform,
  voiceRecorderPrimitive,
  voiceRecorderTags,
} from '@hamur/ui-dom/voice-recorder'
import type { VoiceRecorderOptions, VoiceRecorderView } from '@hamur/ui-dom/voice-recorder'
import { useFieldContext } from '../internals'
import { labelledLife } from '../labelledLife'
import { createParts, modelChange, useOption, withoutModels } from '../primitive'
import type { PartLife, RootCapability } from '../primitive'
import { groupControl, useHiddenInput } from '../primitive-form'

export { DEFAULT_VOICE_RECORDER_LABELS } from '@hamur/ui-core'
export type { VoiceRecording, VoiceRecorderMode, VoiceRecorderTimeType } from '@hamur/ui-core'

export interface VoiceRecorderRootState extends FieldRootState {
  status: VoiceRecorderStatusValue
  error: VoiceRecorderErrorCode | null
  /** Whether the press that started the recording is held. */
  holding: boolean
  /** Whether letting go of the held press discards the recording. */
  cancelArmed: boolean
  /** Whether the browser or the device mutes the microphone. */
  muted: boolean
}
export interface VoiceRecorderButtonState extends VoiceRecorderRootState {
  /** Whether a press of the button does nothing. */
  disabled: boolean
}
export interface VoiceRecorderTriggerState extends VoiceRecorderButtonState {}
export interface VoiceRecorderPauseState extends VoiceRecorderButtonState {}
export interface VoiceRecorderCancelState extends VoiceRecorderButtonState {}
export interface VoiceRecorderTimeState extends VoiceRecorderRootState {
  type: VoiceRecorderTimeType
}
export interface VoiceRecorderWaveformState extends VoiceRecorderRootState {}
export interface VoiceRecorderAudioState {}
export interface VoiceRecorderErrorState {
  error: VoiceRecorderErrorCode | null
}
export interface VoiceRecorderStatusState {}

export type VoiceRecorderRootActions = VoiceRecorderActions
export type VoiceRecorderRootChangeEventReason = VoiceRecorderChangeReason
export type VoiceRecorderRootChangeEventDetails =
  ChangeEventDetails<VoiceRecorderRootChangeEventReason>
export type VoiceRecorderRootLabels = VoiceRecorderLabels

const group = groupControl(VoiceRecorderFieldLink, { scoped: false })

/**
 * The Root is its Field's control (`VoiceRecorderFieldLink`) with the file input as its last
 * child. `value` is not a controlled key, so `v-model:value` follows its changes through
 * `modelChange`.
 */
const voiceRecorderRoot: RootCapability = {
  props: {},
  late: true,
  before(props, attrs) {
    const onValueChange = modelChange(props, attrs, 'value')
    return () => ({ onValueChange })
  },
  setup(instance, props, attrs, expose, sync) {
    const control = group.setup(instance, props, attrs, expose, sync)
    const field = useFieldContext()
    const input = useHiddenInput(instance, field.validation, () => undefined, 'input')
    return {
      attrs: (rest) => control.attrs(withoutModels(rest, ['value'])),
      end: () => [input({}, {})] as VNode[],
      after: () => [],
    }
  },
}

/** A button is named by its children's text, read from its element once mounted. */
const buttonLife = (slot: string): PartLife => {
  const base = labelledLife({ slot })
  return (instance, props, attrs, element, expose) => {
    const made = base(instance, props, attrs, element, expose)!
    const rendered = shallowRef<string>()
    const read = () => {
      const target = element()
      const text = target ? getClipboardTriggerText(target) : undefined
      if (text !== undefined && text !== rendered.value) rendered.value = text
    }
    onMounted(read)
    onUpdated(read)
    return {
      ...made,
      props: new Proxy(made.props!, {
        get: (target, key) =>
          key === 'text' && rendered.value !== undefined ? rendered.value : target[key as string],
      }),
    }
  }
}

const text = (content: string | null) => [createTextVNode(content ?? '')]

const timeLife: PartLife = (instance, props) => {
  const read =
    (key: 'spoken' | 'drawn') => (state: VoiceRecorderView, options: VoiceRecorderOptions) =>
      getVoiceRecorderPartTime(state, options, props.type as VoiceRecorderTimeType)[key]
  const spoken = useOption(instance, read('spoken'))
  const drawn = useOption(instance, read('drawn'))
  return {
    children: () => () => [
      h(parts.TimeSpoken, null, () => text(spoken.value)),
      h(parts.TimeDrawn, null, () => text(drawn.value)),
    ],
  }
}

const selectLevels = (state: VoiceRecorderView) => state.levels
const selectValue = (state: VoiceRecorderView) => state.value
const selectBars = (_: VoiceRecorderView, options: VoiceRecorderOptions) => options.bars

/** One `rect` per bar, followed by the author's content. */
const waveformLife: PartLife = (instance) => {
  const levels = useOption(instance, selectLevels)
  const value = useOption(instance, selectValue)
  const count = useOption(instance, selectBars)
  const status = useOption(instance, getVoiceRecorderViewStatus)
  return {
    children: (slot) => (slotProps) => {
      void [levels.value, value.value, count.value, status.value]
      const bars = getVoiceRecorderWaveform(
        instance.state as VoiceRecorderView,
        instance.options as VoiceRecorderOptions,
      )
      return [
        ...bars.map((bar, index) => h('rect', { key: index, ...bar })),
        ...(slot?.(slotProps) ?? []),
      ]
    },
  }
}

/** The Error shows the label of the error unless it has content. */
const errorLife: PartLife = (instance) => {
  const label = useOption(instance, getVoiceRecorderErrorText)
  return {
    children: (slot) => (slotProps) => slot?.(slotProps) ?? text(label.value),
  }
}

const parts = createParts(voiceRecorderPrimitive, voiceRecorderTags, voiceRecorderRoot, {
  trigger: buttonLife('trigger'),
  pause: buttonLife('pause'),
  cancel: buttonLife('cancel'),
  time: timeLife,
  waveform: waveformLife,
  error: errorLife,
})

/**
 * Groups all parts of the voice recorder and holds its recording.
 * Renders a `<div>` element with a hidden file input as its last child.
 */
export const VoiceRecorderRoot = parts.Root

/** A toggle button that starts recording and stops it. Renders a `<button>` element. */
export const VoiceRecorderTrigger = parts.Trigger

/** Pauses the recording and resumes it. Renders a `<button>` element. */
export const VoiceRecorderPause = parts.Pause

/** Discards the recording, in progress or finished. Renders a `<button>` element. */
export const VoiceRecorderCancel = parts.Cancel

/** The time recorded, or left, with a hidden long form. Renders a `<span>` element. */
export const VoiceRecorderTime = parts.Time

/** The levels as bars in the current text color. Renders an `<svg>` element. */
export const VoiceRecorderWaveform = parts.Waveform

/** The recording to play, only while there is one. Renders an `<audio>` element. */
export const VoiceRecorderAudio = parts.Audio

/** What went wrong, as an alert, only while there is an error. Renders a `<div>` element. */
export const VoiceRecorderError = parts.Error

/** The visually hidden live region. Place it in the Root. Renders a `<div>` element. */
export const VoiceRecorderStatus = parts.Status

export const VoiceRecorder = {
  Root: VoiceRecorderRoot,
  Trigger: VoiceRecorderTrigger,
  Pause: VoiceRecorderPause,
  Cancel: VoiceRecorderCancel,
  Time: VoiceRecorderTime,
  Waveform: VoiceRecorderWaveform,
  Audio: VoiceRecorderAudio,
  Error: VoiceRecorderError,
  Status: VoiceRecorderStatus,
}
