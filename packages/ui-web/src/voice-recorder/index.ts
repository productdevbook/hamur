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
import type { FieldLike } from '@hamur/ui-dom/primitive/fieldControl'
import { changeEvents } from '../internals/events'
import { groupRoot } from '../internals/field'
import { FIELD, contextOf, followContext } from '../internals/form'
import { authorLabels } from '../internals/labels'
import { ELEMENT_PREFIX } from '../internals/prefix'
import { defineParts } from '../internals/primitive'
import type { Elements, PartHooks } from '../internals/primitive'
import { fallbackText } from '../internals/text'

export { DEFAULT_VOICE_RECORDER_LABELS } from '@hamur/ui-core'
export type { VoiceRecording, VoiceRecorderMode, VoiceRecorderTimeType } from '@hamur/ui-core'

const ROOT = `${ELEMENT_PREFIX}-voice-recorder`
const INPUT = `${ROOT}-input`
const SVG = 'http://www.w3.org/2000/svg'

const group = groupRoot(VoiceRecorderFieldLink, { scoped: false, groupField: true })

/** A button named by the text of its children, unless its author names it. */
const button: PartHooks = {
  options(host) {
    const control = host.firstElementChild ?? host
    return { ...authorLabels(control), text: getClipboardTriggerText(control) }
  },
}

const parts: Elements<typeof voiceRecorderPrimitive, typeof voiceRecorderTags> = defineParts(
  voiceRecorderPrimitive,
  voiceRecorderTags,
  {
    parts: {
      // The Root is its Field's control through its link; the file input is its last child.
      root: {
        ...group,
        options: (host) => ({ ...changeEvents(host, ['value', 'status']), ...authorLabels(host) }),
        bind(element, instance, part) {
          const stop = group.bind!(element, instance, part)
          let made: Element | undefined
          if (!part.host.querySelector(`:scope > ${INPUT}`)) {
            made = element.ownerDocument.createElement(INPUT)
            made.append(element.ownerDocument.createElement('input'))
            part.host.append(made)
          }
          return () => {
            made?.remove()
            stop?.()
          }
        },
      },
      trigger: button,
      pause: button,
      cancel: button,
      // The hidden long form and the drawn digits, each a `<span>` with its slot's attributes.
      time: {
        bind(element, instance) {
          const span = (slot: 'timeSpoken' | 'timeDrawn') => {
            const made = element.ownerDocument.createElement('span')
            const { attrs } = instance.part(slot as never).evaluate({} as never)
            for (const [name, value] of Object.entries(attrs))
              if (value !== undefined) made.setAttribute(name, value)
            return made
          }
          const spoken = span('timeSpoken')
          const drawn = span('timeDrawn')
          element.replaceChildren(spoken, drawn)
          const stop = instance.watch((tracker) => {
            const { state, options } = instance.view(tracker)
            const text = getVoiceRecorderPartTime(
              state as VoiceRecorderView,
              options as VoiceRecorderOptions,
              (element as unknown as { type?: 'elapsed' | 'remaining' }).type,
            )
            if (spoken.textContent !== text.spoken) spoken.textContent = text.spoken
            if (drawn.textContent !== text.drawn) drawn.textContent = text.drawn
          })
          return () => {
            stop()
            spoken.remove()
            drawn.remove()
          }
        },
      },
      // The author's `<svg>` draws one `rect` per bar.
      waveform: {
        bind(element, instance) {
          const rects = [...element.querySelectorAll(':scope > rect')]
          const stop = instance.watch((tracker) => {
            const view = instance.view(tracker)
            const state = view.state as VoiceRecorderView
            const options = view.options as VoiceRecorderOptions
            void [state.levels, state.value, options.bars, getVoiceRecorderViewStatus(state)]
            const bars = getVoiceRecorderWaveform(state, options)
            while (rects.length > bars.length) rects.pop()!.remove()
            bars.forEach((bar, index) => {
              let rect = rects[index]
              if (!rect) {
                rect = element.ownerDocument.createElementNS(SVG, 'rect')
                element.append(rect)
                rects.push(rect)
              }
              for (const [name, value] of Object.entries(bar)) {
                const text = String(value)
                if (rect.getAttribute(name) !== text) rect.setAttribute(name, text)
              }
            })
          })
          return () => {
            stop()
            for (const rect of rects) rect.remove()
          }
        },
      },
      // A Media Player's Media element may wrap the `<audio>`.
      audio: {
        target: (host) =>
          host.querySelector('audio') ?? (host.firstElementChild as HTMLElement | null),
      },
      error: fallbackText(({ state, options }) => getVoiceRecorderErrorText(state, options)),
      // The input carries the recording into its form, and its Field validates it.
      input: {
        bind(element, _instance, { host }) {
          let held: FieldLike | undefined
          const hold = () => {
            held = contextOf(host, FIELD)?.value as FieldLike | undefined
            const ref = held?.validation.inputRef
            if (ref) ref.current = element
          }
          const stop = followContext(host, FIELD, hold)
          hold()
          return () => {
            stop()
            const ref = held?.validation.inputRef
            if (ref?.current === element) ref.current = null
          }
        },
      },
    },
  },
)

/**
 * Records and reviews one take: `<hamur-voice-recorder>` around its Trigger, Pause, Cancel, Time,
 * Waveform, Audio, Error and Status. The form gets the recording's file under its `name`.
 */
export const VoiceRecorder: Pick<
  Elements<typeof voiceRecorderPrimitive, typeof voiceRecorderTags>,
  'Root' | 'Trigger' | 'Pause' | 'Cancel' | 'Time' | 'Waveform' | 'Audio' | 'Error' | 'Status'
> = {
  Root: parts.Root,
  Trigger: parts.Trigger,
  Pause: parts.Pause,
  Cancel: parts.Cancel,
  Time: parts.Time,
  Waveform: parts.Waveform,
  Audio: parts.Audio,
  Error: parts.Error,
  Status: parts.Status,
}
