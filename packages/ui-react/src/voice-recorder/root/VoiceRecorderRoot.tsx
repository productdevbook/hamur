'use client'
import * as React from 'react'
import type {
  VoiceRecorderActions,
  VoiceRecorderChangeReason,
  VoiceRecorderError,
  VoiceRecorderLabels,
  VoiceRecorderMode,
  VoiceRecorderStatus,
  VoiceRecording,
} from '@hamur/ui-core'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import {
  VoiceRecorderFieldLink,
  voiceRecorderPrimitive,
  voiceRecorderTags,
} from '@hamur/ui-dom/voice-recorder'
import type { GroupFieldInput } from '@hamur/ui-dom/primitive/groupField'
import type { BaseUIComponentProps } from '../../internals/types'
import type { BaseUIChangeEventDetails } from '../../internals/createBaseUIEventDetails'
import {
  createParts,
  holdWrites,
  instanceContext,
  memo,
  rootId,
  usePart,
  useSelect,
} from '../../internals/primitive'
import type { RootCapability } from '../../internals/primitive'
import { useFieldRootContext } from '../../internals/field-root-context/FieldRootContext'
import { useFormContext } from '../../internals/form-context/FormContext'
import { useLabelableContext } from '../../internals/labelable-provider/LabelableContext'
import type { FieldRootState } from '../../field/root/FieldRoot'

const linkOf = memo((instance: AnyInstance) => new VoiceRecorderFieldLink(instance))
const selectValue = (state: { value: VoiceRecording | null }) => state.value

/** The file input the form submits and the Field validates: its ref is `validation.inputRef`. */
function Input(props: { instance: AnyInstance }) {
  const { validation } = useFieldRootContext()
  return usePart(
    props.instance,
    'input',
    { ref: validation.inputRef, suppressHydrationWarning: true },
    'input',
  )
}

/** The Root's Field side, and the file input as its last child. */
const voiceRecorderField: RootCapability = (instance, _options, props) => {
  const field = useFieldRootContext()
  const form = useFormContext()
  const labelable = useLabelableContext()
  const value = useSelect(instance, selectValue)
  const link = linkOf(instance)
  const id = (props.id as string | undefined) ?? `base-ui-${rootId(instance)}`
  const input = { id, field, form, labelable, scope: undefined } as unknown as GroupFieldInput
  holdWrites(instance, () => link.write(input))
  return {
    props: {
      ...props,
      children: (
        <React.Fragment>
          {props.children as React.ReactNode}
          <Input instance={instance} />
        </React.Fragment>
      ),
    },
    commit: () => link.sync(input),
    deps: [props, value, field, form, labelable],
  }
}

export const voiceRecorderParts = createParts(
  voiceRecorderPrimitive,
  voiceRecorderTags,
  voiceRecorderField,
)

const RootContext = instanceContext(voiceRecorderPrimitive)

/** The Root's instance; outside a Root the part cannot render. */
export function useVoiceRecorderInstance(): AnyInstance {
  const instance = React.useContext(RootContext)
  if (!instance) {
    throw new Error(
      'Base UI: VoiceRecorderRootContext is missing. VoiceRecorder parts must be placed within <VoiceRecorder.Root>.',
    )
  }
  return instance
}

/**
 * Groups all parts of the voice recorder and holds its recording.
 * Renders a `<div>` element with a hidden file input as its last child.
 *
 * Documentation: [Base UI Voice Recorder](https://base-ui.com/react/components/voice-recorder)
 */
export const VoiceRecorderRoot =
  voiceRecorderParts.Root as unknown as React.ForwardRefExoticComponent<
    Omit<VoiceRecorderRoot.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
  >

export interface VoiceRecorderRootState extends FieldRootState {
  /**
   * The status of the recorder.
   */
  status: VoiceRecorderStatus
  /**
   * The error, while there is one.
   */
  error: VoiceRecorderError | null
  /**
   * Whether the press that started the recording is held.
   */
  holding: boolean
  /**
   * Whether letting go of the held press discards the recording.
   */
  cancelArmed: boolean
  /**
   * Whether the browser or the device mutes the microphone.
   */
  muted: boolean
}

export type VoiceRecorderRootActions = VoiceRecorderActions
export type VoiceRecorderRootChangeEventReason = VoiceRecorderChangeReason
export type VoiceRecorderRootChangeEventDetails =
  BaseUIChangeEventDetails<VoiceRecorderRoot.ChangeEventReason>

export interface VoiceRecorderRootProps extends Omit<
  BaseUIComponentProps<'div', VoiceRecorderRootState>,
  'defaultValue' | 'onChange' | 'onError'
> {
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
    | ((value: VoiceRecording | null, eventDetails: VoiceRecorderRoot.ChangeEventDetails) => void)
    | undefined
  /**
   * Event handler called when the status changes.
   */
  onStatusChange?:
    | ((status: VoiceRecorderStatus, eventDetails: VoiceRecorderRoot.ChangeEventDetails) => void)
    | undefined
  /**
   * Event handler called when recording fails.
   */
  onError?:
    | ((error: VoiceRecorderError, eventDetails: VoiceRecorderRoot.ChangeEventDetails) => void)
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
  actionsRef?: React.RefObject<VoiceRecorderRootActions | null> | undefined
}

export namespace VoiceRecorderRoot {
  export type State = VoiceRecorderRootState
  export type Props = VoiceRecorderRootProps
  export type Actions = VoiceRecorderRootActions
  export type ChangeEventReason = VoiceRecorderRootChangeEventReason
  export type ChangeEventDetails = VoiceRecorderRootChangeEventDetails
  export type Labels = VoiceRecorderLabels
}
