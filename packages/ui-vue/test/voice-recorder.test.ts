import { createApp, h, nextTick } from 'vue'
import { beforeAll, describe, expect, it } from 'vitest'
import { Field } from '../src/field'
import { VoiceRecorder } from '../src/voice-recorder'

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
})
