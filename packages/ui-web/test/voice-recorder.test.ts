import { afterEach, describe, expect, it, vi } from 'vitest'
import { defineVoiceRecorderTakeSuite } from '../../../tests/ui/src/voice-recorder/take'
import '../src/field/index'
import '../src/media-player/index'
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

  it('has the recording set before it connects as the default a form reset restores', async () => {
    const form = document.createElement('form')
    form.innerHTML = `<hamur-voice-recorder>
      <hamur-voice-recorder-cancel><button></button></hamur-voice-recorder-cancel>
    </hamur-voice-recorder>`
    const element = form.querySelector('hamur-voice-recorder') as HTMLElement & { value: unknown }
    element.value = TAKE
    document.body.append(form)
    await vi.waitFor(() => expect(element.getAttribute('data-status')).toBe('recorded'))
    form.querySelector('button')!.click()
    await vi.waitFor(() => expect(element.getAttribute('data-status')).toBe('idle'))
    expect(element.value).toBeNull()
    form.reset()
    await vi.waitFor(() => expect(element.getAttribute('data-status')).toBe('recorded'))
    expect(element.value).toBe(TAKE)
  })
})

defineVoiceRecorderTakeSuite('Web', {
  async mount() {
    const container = document.createElement('div')
    container.innerHTML = `<hamur-voice-recorder data-testid="root">
      <hamur-voice-recorder-trigger data-testid="trigger"><button></button></hamur-voice-recorder-trigger>
      <hamur-voice-recorder-pause data-testid="pause"><button></button></hamur-voice-recorder-pause>
      <hamur-voice-recorder-cancel data-testid="cancel"><button></button></hamur-voice-recorder-cancel>
      <div hidden>
        <hamur-media-player data-testid="player" aria-label="Take">
          <hamur-voice-recorder-audio>
            <hamur-media-player-media><audio></audio></hamur-media-player-media>
          </hamur-voice-recorder-audio>
          <hamur-media-player-time data-testid="length" type="duration"></hamur-media-player-time>
        </hamur-media-player>
      </div>
      <hamur-voice-recorder-status></hamur-voice-recorder-status>
    </hamur-voice-recorder>`
    const player = container.querySelector('hamur-media-player') as HTMLElement & {
      duration: number
    }
    container.querySelector('hamur-voice-recorder')!.addEventListener('valuechange', (event) => {
      const { value } = (event as CustomEvent<{ value: typeof TAKE | null }>).detail
      player.parentElement!.hidden = !value
      if (value) player.duration = value.duration
    })
    document.body.append(container)
    return { container, unmount: () => container.remove() }
  },
  async act(change) {
    change()
    await new Promise((resolve) => setTimeout(resolve))
  },
})
