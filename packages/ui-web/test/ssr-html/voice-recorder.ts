import type { Primitive } from '@hamur/ui-core/primitive/index'
import {
  getVoiceRecorderPartTime,
  getVoiceRecorderWaveform,
  voiceRecorderPrimitive,
  voiceRecorderTags,
} from '@hamur/ui-dom/voice-recorder'
import {
  attributesOf,
  authoredOf,
  element,
  nameOf,
  optionNames,
  partOf,
  serverInstance,
  slotPropNames,
} from './builders'
import type { WebBuilder } from './builders'
import '../../src/voice-recorder/index'

/** The Root of `voiceRecorderTree`: every part, idle, with its file input as the last child. */
function voiceRecorder(): WebBuilder {
  const target = voiceRecorderPrimitive as unknown as Primitive
  const tags = voiceRecorderTags as Record<string, string>
  const names = nameOf(target.name)
  return {
    tags,
    nameOf: names,
    // The root's default name is the slot's own attribute, not an author's.
    authored: [...optionNames(target), ...slotPropNames(target)].filter(
      (name) => name !== 'aria-label',
    ),
    // The author's `<audio>` is the Audio: the five render it as the part.
    transparent: [names('audio')],
    properties: ({ field: _, ...props }) => ({
      [names('root')]: authoredOf(target, props).properties,
    }),
    markup({ field: _, ...props }) {
      const instance = serverInstance(target, props)
      const at = partOf(instance, names, tags)
      const state = instance.state as never
      const options = instance.options as never
      const time = (type: 'elapsed' | 'remaining') => {
        const text = getVoiceRecorderPartTime(state, options, type)
        const span = (slot: string, inner: string) =>
          `<span ${attributesOf(instance, slot)}>${inner}</span>`
        return at('time', { type }, span('timeSpoken', text.spoken) + span('timeDrawn', text.drawn))
      }
      const bars = getVoiceRecorderWaveform(state, options)
        .map(
          (bar) =>
            `<rect x="${bar.x}" y="${bar.y}" width="${bar.width}" height="${bar.height}"></rect>`,
        )
        .join('')
      const wrapped = (slot: string, inner = '') =>
        `<${names(slot)}><${tags[slot]} ${attributesOf(instance, slot)}>${inner}</${tags[slot]}></${names(slot)}>`
      const html = element(
        names('root'),
        tags.root,
        attributesOf(instance, 'root'),
        at('trigger', {}) +
          at('pause', {}) +
          at('cancel', { text: 'Discard' }, 'Discard') +
          time('elapsed') +
          time('remaining') +
          wrapped('waveform', bars) +
          wrapped('audio') +
          at('error', {}) +
          at('status', {}) +
          `<${names('input')}><input ${attributesOf(instance, 'input')}></${names('input')}>`,
        authoredOf(target, props).attributes,
      )
      instance.destroy()
      return html.replace(/ id="[^"]*"/g, '')
    },
  }
}

export const voiceRecorderBuilders = (): Record<string, WebBuilder> => ({
  'voice-recorder': voiceRecorder(),
})
