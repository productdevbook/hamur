import { Component, signal } from '@angular/core'
import { beforeAll, describe, expect, it } from 'vitest'
import { defineVoiceRecorderTakeSuite } from '../../../tests/ui/src/voice-recorder/take'
import { Field } from '../src/field'
import { MediaPlayer } from '../src/media-player'
import { VoiceRecorder } from '../src/voice-recorder'
import type { VoiceRecording } from '../src/voice-recorder'
import { flush, render } from './helpers'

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
    @Component({
      imports: [Field, VoiceRecorder],
      template: `<div hamurFieldRoot name="message">
        <label hamurFieldLabel>Message</label>
        <div hamurVoiceRecorderRoot data-testid="root" [defaultValue]="take">
          <button hamurVoiceRecorderTrigger></button>
          <span hamurVoiceRecorderTime data-testid="time"></span>
          <svg hamurVoiceRecorderWaveform></svg>
          <audio hamurVoiceRecorderAudio></audio>
          <div hamurVoiceRecorderError data-testid="error"></div>
        </div>
      </div>`,
    })
    class Host {
      take = TAKE
    }
    await render(Host)
    await flush()
    const container = document.body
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
  })
})

@Component({
  imports: [MediaPlayer, VoiceRecorder],
  template: `<div
    hamurVoiceRecorderRoot
    data-testid="root"
    [value]="value()"
    (valueChange)="value.set($event.value)"
  >
    <button hamurVoiceRecorderTrigger data-testid="trigger"></button>
    <button hamurVoiceRecorderPause data-testid="pause"></button>
    <button hamurVoiceRecorderCancel data-testid="cancel"></button>
    @if (value(); as take) {
      <div
        hamurMediaPlayerRoot
        data-testid="player"
        aria-label="Take"
        [fallbackDuration]="take.duration"
      >
        <audio hamurMediaPlayerMedia hamurVoiceRecorderAudio></audio>
        <time hamurMediaPlayerTime data-testid="length" type="duration"></time>
      </div>
    }
    <div hamurVoiceRecorderStatus></div>
  </div>`,
})
class Take {
  readonly value = signal<VoiceRecording | null>(null)
}

defineVoiceRecorderTakeSuite('Angular', {
  async mount() {
    const { container, unmount } = await render(Take)
    await flush()
    return { container, unmount }
  },
  async act(change) {
    change()
    await flush()
  },
})
