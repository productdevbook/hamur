import {
  createComponent,
  createEffect,
  createRenderEffect,
  merge,
  onCleanup,
  untrack,
  useContext,
} from 'solid-js'
import type { JSX } from '@solidjs/web'
import type {
  FieldRootState,
  VoiceRecorderActions,
  VoiceRecorderChangeEventDetails,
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
import type { VoiceRecorderView } from '@hamur/ui-dom/voice-recorder'
import { fieldStateOf } from '@hamur/ui-dom/primitive/fieldControl'
import type { GroupFieldInput } from '@hamur/ui-dom/primitive/groupField'
import type { PartProps } from '../internals/Element'
import { useFieldContext, useFormContext, useLabelableContext } from '../internals/field'
import { useBaseUiId } from '../internals/ids'
import { createParts, instanceContext, usePart, useSelect } from '../internals/primitive'
import type { RootCapability } from '../internals/primitive'

const selectValue = (state: VoiceRecorderView) => state.value

/** The file input the form submits and the Field validates: its ref is `validation.inputRef`. */
function Input(props: { instance: AnyInstance }) {
  const { validation } = useFieldContext()
  onCleanup(() => {
    validation.inputRef.current = null
  })
  return usePart(props.instance, 'input', { ref: validation.inputRef }, 'input')
}

/** The Root's Field side, and the file input as its last child. */
const voiceRecorderField: RootCapability = (instance, options, props) => {
  const field = useFieldContext()
  const form = useFormContext()
  const labelable = useLabelableContext()
  const value = useSelect(instance, selectValue)
  const link = new VoiceRecorderFieldLink(instance)
  const generated = useBaseUiId()
  const input = {
    get id() {
      return (props.id as string | undefined) ?? generated()
    },
    field,
    form,
    labelable,
    scope: undefined,
  } as unknown as GroupFieldInput
  const describedBy = () => labelable.getDescriptionProps({})['aria-describedby']
  const write = () => untrack(() => link.write(input))
  write()
  createRenderEffect(
    () => [fieldStateOf(field, input.id, undefined), labelable.labelId, describedBy()] as const,
    write,
    { defer: true },
  )
  createEffect(
    () =>
      [
        value(),
        options.disabled,
        options.required,
        options.name,
        options.form,
        field.name,
        field.disabled,
        labelable.labelId,
        describedBy(),
      ] as const,
    () => untrack(() => link.sync(input)),
  )
  let hidden: JSX.Element | undefined
  return {
    props: merge(props, {
      get children() {
        const children = props.children
        return (state: unknown) => [
          untrack(() =>
            typeof children === 'function' && children.length
              ? (children as (state: unknown) => JSX.Element)(state)
              : children,
          ),
          (hidden ??= createComponent(Input, { instance })),
        ]
      },
    }),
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
  const instance = useContext(RootContext)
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
export function VoiceRecorderRoot(props: VoiceRecorderRootProps): JSX.Element {
  return createComponent(voiceRecorderParts.Root, props as never)
}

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
export type VoiceRecorderRootChangeEventDetails = VoiceRecorderChangeEventDetails

export interface VoiceRecorderRootProps
  extends
    PartProps<VoiceRecorderRootState>,
    Omit<
      JSX.HTMLAttributes<HTMLDivElement>,
      'onChange' | 'onError' | 'class' | 'style' | 'ref' | 'children' | 'defaultValue' | 'value'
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
  actionsRef?: { current: VoiceRecorderRootActions | null } | undefined
}

export namespace VoiceRecorderRoot {
  export type State = VoiceRecorderRootState
  export type Props = VoiceRecorderRootProps
  export type Actions = VoiceRecorderRootActions
  export type ChangeEventReason = VoiceRecorderRootChangeEventReason
  export type ChangeEventDetails = VoiceRecorderRootChangeEventDetails
  export type Labels = VoiceRecorderLabels
}
