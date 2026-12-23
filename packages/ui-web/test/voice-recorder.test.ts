import { afterEach, describe, expect, it, vi } from 'vitest'
import '../src/field/index'
import '../src/voice-recorder/index'

const TAKE = {
  file: new File(['a'], 'take.webm', { type: 'audio/webm' }),
  duration: 2,
  peaks: [0.2, 0.8],
}

afterEach(() => {
  document.body.innerHTML = ''
})

describe('VoiceRecorder', () => {
  it("renders the input last, both times, the bars and the recording's audio in a Field", async () => {
    const container = document.createElement('div')
    container.innerHTML = `<hamur-field name="message">
      <hamur-field-label><label>Message</label></hamur-field-label>
      <hamur-voice-recorder>
        <hamur-voice-recorder-trigger><button></button></hamur-voice-recorder-trigger>
        <hamur-voice-recorder-time data-testid="time"></hamur-voice-recorder-time>
        <hamur-voice-recorder-waveform><svg></svg></hamur-voice-recorder-waveform>
        <hamur-voice-recorder-audio><audio></audio></hamur-voice-recorder-audio>
        <hamur-voice-recorder-error></hamur-voice-recorder-error>
      </hamur-voice-recorder>
    </hamur-field>`
    const element = container.querySelector('hamur-voice-recorder') as HTMLElement & {
      value: unknown
    }
    element.value = TAKE
    document.body.append(container)
    const audio = () => container.querySelector('audio')!
    await vi.waitFor(() => expect(audio().getAttribute('src')).toMatch(/^blob:/))
    const input = container.querySelector<HTMLInputElement>('input[type="file"]')!
    expect(element.lastElementChild).toBe(input.parentElement)
    expect(input.name).toBe('message')
    expect(input.files![0].name).toBe('take.webm')
    expect(element.getAttribute('aria-labelledby')).toBe(container.querySelector('label')!.id)
    expect(container.querySelector('button')!.getAttribute('aria-label')).toBe(
      'Record voice message',
    )
    const time = container.querySelector('[data-testid="time"]')!
    expect(time.children).toHaveLength(2)
    expect(time.children[0].textContent).toContain('recorded')
    expect(time.children[1].textContent).toContain('0:02')
    expect(container.querySelectorAll('rect')).toHaveLength(48)
    expect(container.querySelector<HTMLElement>('hamur-voice-recorder-error')!.hidden).toBe(true)
  })
})
