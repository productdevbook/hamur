import { createApp, defineComponent, h, nextTick, shallowRef } from 'vue'
import { beforeAll, describe, expect, it } from 'vitest'
import { defineVoiceRecorderTakeSuite } from '../../../tests/ui/src/voice-recorder/take'
import { Field } from '../src/field'
import { MediaPlayer } from '../src/media-player'
import { VoiceRecorder } from '../src/voice-recorder'
import type { VoiceRecording } from '../src/voice-recorder'

const TAKE = {
  file: new File(['a'], 'take.webm', { type: 'audio/webm' }),
  duration: 2,
  peaks: [0.2, 0.8],
}

beforeAll(() => {
  Object.assign(URL, { createObjectURL: () => 'blob:take', revokeObjectURL: () => {} })
})

describe('VoiceRecorder', () => {
  it("renders the input last, both times, the bars and the recording's audio in a Field", async () => {
    const container = document.createElement('div')
    document.body.append(container)
    const app = createApp({
      render: () =>
        h(Field.Root, { name: 'message' }, () => [
          h(Field.Label, null, () => 'Message'),
          h(VoiceRecorder.Root, { 'data-testid': 'root', defaultValue: TAKE }, () => [
            h(VoiceRecorder.Trigger),
            h(VoiceRecorder.Time, { 'data-testid': 'time' }),
            h(VoiceRecorder.Waveform),
            h(VoiceRecorder.Audio),
            h(VoiceRecorder.Error, { 'data-testid': 'error' }),
          ]),
        ]),
    })
    app.mount(container)
    await nextTick()
    await nextTick()
    const root = container.querySelector<HTMLElement>('[data-testid="root"]')!
    const input = container.querySelector<HTMLInputElement>('input[type="file"]')!
    expect(root.lastElementChild).toBe(input)
    expect(input.name).toBe('message')
    expect(root.getAttribute('aria-labelledby')).toBe(container.querySelector('label')!.id)
    expect(container.querySelector('button')!.getAttribute('aria-label')).toBe(
      'Record voice message',
    )
    const time = container.querySelector('[data-testid="time"]')!
    expect(time.children).toHaveLength(2)
    expect(time.children[0].textContent).toContain('recorded')
    expect(time.children[1].textContent).toContain('0:02')
    expect(container.querySelectorAll('rect')).toHaveLength(48)
    expect(container.querySelector('audio')?.getAttribute('src')).toBe('blob:take')
    expect(container.querySelector('[data-testid="error"]')).toBeNull()
    app.unmount()
    container.remove()
  })

  it('is played by a Media Player that was there before the recording', async () => {
    const container = document.createElement('div')
    document.body.append(container)
    const value = shallowRef<VoiceRecording | null>(null)
    const app = createApp({
      render: () =>
        h(VoiceRecorder.Root, { value: value.value }, () =>
          h(MediaPlayer.Root, { 'aria-label': 'Take' }, () => [
            h(MediaPlayer.Media, { render: h(VoiceRecorder.Audio) }),
            h(MediaPlayer.Time, { 'data-testid': 'length', type: 'duration' }),
          ]),
        ),
    })
    app.mount(container)
    await nextTick()
    expect(container.querySelector('audio')).toBeNull()
    value.value = TAKE
    await nextTick()
    await nextTick()
    const audio = container.querySelector('audio')!
    Object.defineProperty(audio, 'duration', { configurable: true, value: 7 })
    audio.dispatchEvent(new Event('durationchange'))
    await nextTick()
    await nextTick()
    expect(container.querySelector('[data-testid="length"]')!.textContent).toContain('0:07')
    app.unmount()
    container.remove()
  })
})

const Take = defineComponent(() => {
  const value = shallowRef<VoiceRecording | null>(null)
  return () =>
    h(
      VoiceRecorder.Root,
      {
        'data-testid': 'root',
        value: value.value,
        'onUpdate:value': (next: VoiceRecording | null) => {
          value.value = next
        },
      },
      () => [
        h(VoiceRecorder.Trigger, { 'data-testid': 'trigger' }),
        h(VoiceRecorder.Pause, { 'data-testid': 'pause' }),
        h(VoiceRecorder.Cancel, { 'data-testid': 'cancel' }),
        value.value &&
          h(
            MediaPlayer.Root,
            { 'data-testid': 'player', 'aria-label': 'Take', duration: value.value.duration },
            () => [
              h(MediaPlayer.Media, { render: h(VoiceRecorder.Audio) }),
              h(MediaPlayer.Time, { 'data-testid': 'length', type: 'duration' }),
            ],
          ),
        h(VoiceRecorder.Status),
      ],
    )
})

defineVoiceRecorderTakeSuite('Vue', {
  async mount() {
    const container = document.createElement('div')
    document.body.append(container)
    const app = createApp(Take)
    app.mount(container)
    await nextTick()
    return {
      container,
      unmount() {
        app.unmount()
        container.remove()
      },
    }
  },
  async act(change) {
    change()
    await nextTick()
    await nextTick()
  },
})
