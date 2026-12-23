import * as React from 'react'
import { VoiceRecorder } from '@base-ui/react/voice-recorder'
import { Field } from '@base-ui/react/field'
import { Form } from '@base-ui/react/form'
import { Dialog } from '@base-ui/react/dialog'
import { MediaPlayer } from '@base-ui/react/media-player'
import { PromptInput } from '@base-ui/react/prompt-input'
import { act, fireEvent, screen } from '@mui/internal-test-utils'
import { FakeAudioContext, FakeRecorder, installFakeMedia } from './media'

export const LABEL = 'Voice note'
export const DESCRIPTION = 'Up to two minutes.'
export const ERROR = 'Record a message first.'

export { FakeAudioContext, FakeRecorder }

export const installMedia = () => installFakeMedia(act)

export interface RecorderOptions {
  /** A Field.Root around the Root with the Field.Label; off by default, its props when an object. */
  field?: boolean | Record<string, any>
  description?: boolean
  error?: boolean | Record<string, any>
  /** The Status part; on by default. */
  status?: boolean
  triggerProps?: Record<string, any>
  timeProps?: Record<string, any>
  children?: React.ReactNode
}

const glyph = (text: string) => <span aria-hidden="true">{text}</span>

export function Recorder(props: { rootProps?: Record<string, any>; options?: RecorderOptions }) {
  const { rootProps = {}, options = {} } = props
  const recorder = (
    <VoiceRecorder.Root data-testid="root" locale="en-US" {...rootProps}>
      <VoiceRecorder.Trigger data-testid="trigger" {...options.triggerProps}>
        {glyph('●')}
      </VoiceRecorder.Trigger>
      <VoiceRecorder.Pause data-testid="pause">{glyph('‖')}</VoiceRecorder.Pause>
      <VoiceRecorder.Cancel data-testid="cancel">{glyph('×')}</VoiceRecorder.Cancel>
      <VoiceRecorder.Time data-testid="time" {...options.timeProps} />
      <VoiceRecorder.Waveform data-testid="waveform" />
      <VoiceRecorder.Audio data-testid="audio" />
      <VoiceRecorder.Error data-testid="error" />
      {(options.status ?? true) ? <VoiceRecorder.Status data-testid="status" /> : null}
      {options.children}
    </VoiceRecorder.Root>
  )
  if (!options.field) {
    return recorder
  }
  const fieldProps = typeof options.field === 'object' ? options.field : {}
  const errorProps = typeof options.error === 'object' ? options.error : {}
  return (
    <Field.Root data-testid="field" {...fieldProps}>
      <Field.Label data-testid="label">{LABEL}</Field.Label>
      {recorder}
      {options.description ? (
        <Field.Description data-testid="description">{DESCRIPTION}</Field.Description>
      ) : null}
      {options.error ? (
        <Field.Error data-testid="field-error" {...errorProps}>
          {ERROR}
        </Field.Error>
      ) : null}
    </Field.Root>
  )
}

/** A recording an app restores: `value` or `defaultValue`. */
export function recording(duration = 12) {
  return {
    file: new File(['sound'], 'voice-message.webm', { type: 'audio/webm' }),
    duration,
    peaks: [0.2, 0.8, 1, 0.4],
  }
}

export function InForm(props: {
  rootProps?: Record<string, any>
  options?: RecorderOptions
  onFormSubmit?: (values: Record<string, any>) => void
}) {
  return (
    <Form data-testid="form" onFormSubmit={(values: any) => props.onFormSubmit?.(values)}>
      <Recorder rootProps={props.rootProps} options={props.options} />
      <button type="submit">Send</button>
      <button type="reset">Reset</button>
    </Form>
  )
}

export function InDialog(props: { onOpenChange?: (...args: any[]) => void }) {
  return (
    <Dialog.Root defaultOpen onOpenChange={props.onOpenChange}>
      <Dialog.Portal>
        <Dialog.Popup data-testid="dialog">
          <Dialog.Title>Leave a message</Dialog.Title>
          <Recorder />
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

export function InPlayer(props: { value: ReturnType<typeof recording> }) {
  return (
    <Recorder
      rootProps={{ defaultValue: props.value }}
      options={{
        children: (
          <MediaPlayer.Root data-testid="player" duration={props.value.duration}>
            <MediaPlayer.Media data-testid="player-media" render={<VoiceRecorder.Audio />} />
            <MediaPlayer.Time data-testid="player-duration" type="duration" />
          </MediaPlayer.Root>
        ),
      }}
    />
  )
}

export function InPrompt(props: {
  submitAction?: (message: any) => unknown
  onSubmit?: (message: any) => void
}) {
  return (
    <PromptInput.Root
      onSubmit={props.onSubmit}
      submitAction={props.submitAction as never}
      onActionError={() => {}}
    >
      <Recorder />
      <PromptInput.Input aria-label="Message" />
      <PromptInput.Submit>Send</PromptInput.Submit>
    </PromptInput.Root>
  )
}

export const root = () => screen.getByTestId('root')
export const trigger = () => screen.getByTestId('trigger')
export const pauseButton = () => screen.getByTestId('pause')
export const cancelButton = () => screen.getByTestId('cancel')
export const time = () => screen.getByTestId('time')
export const waveform = () => screen.getByTestId('waveform')
export const audio = () => screen.queryByTestId('audio')
export const errorPart = () => screen.queryByTestId('error')
export const fileInput = () => root().querySelector('input[type="file"]') as HTMLInputElement
export const announced = () =>
  (screen.getByTestId('status').textContent ?? '').replace(/\u2060/g, '')
export const statusOf = () => root().getAttribute('data-status')
export const heights = () =>
  Array.from(waveform().querySelectorAll('rect'), (rect) => Number(rect.getAttribute('height')))

export async function click(element: Element) {
  await act(async () => {
    ;(element as HTMLElement).click()
  })
}

export async function focus(element: HTMLElement) {
  await act(async () => {
    element.focus()
  })
}

export async function wait(milliseconds: number) {
  await act(async () => {
    await new Promise((resolve) => {
      setTimeout(resolve, milliseconds)
    })
  })
}

export async function pointer(
  type: 'pointerdown' | 'pointermove' | 'pointerup' | 'pointercancel',
  x = 100,
  y = 100,
) {
  await act(async () => {
    trigger().dispatchEvent(
      new PointerEvent(type, {
        bubbles: true,
        cancelable: true,
        pointerId: 1,
        pointerType: 'touch',
        button: 0,
        clientX: x,
        clientY: y,
      }),
    )
  })
}

export async function key(
  type: 'keydown' | 'keyup',
  value: string,
  init: Record<string, any> = {},
  target: Element = trigger(),
) {
  await act(async () => {
    fireEvent[type === 'keydown' ? 'keyDown' : 'keyUp'](target, { key: value, ...init })
  })
}
