import { createSignal, flush, Show } from 'solid-js'
import { render } from '@solidjs/testing-library'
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
    const { container } = render(() => (
      <Field.Root name="message">
        <Field.Label>Message</Field.Label>
        <VoiceRecorder.Root data-testid="root" defaultValue={TAKE}>
          <VoiceRecorder.Trigger />
          <VoiceRecorder.Time data-testid="time" />
          <VoiceRecorder.Waveform />
          <VoiceRecorder.Audio />
          <VoiceRecorder.Error data-testid="error" />
        </VoiceRecorder.Root>
      </Field.Root>
    ))
    flush()
    await Promise.resolve()
    flush()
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

function Take() {
  const [value, setValue] = createSignal<VoiceRecording | null>(null)
  return (
    <VoiceRecorder.Root data-testid="root" value={value()} onValueChange={setValue}>
      <VoiceRecorder.Trigger data-testid="trigger" />
      <VoiceRecorder.Pause data-testid="pause" />
      <VoiceRecorder.Cancel data-testid="cancel" />
      <Show when={value()}>
        {(take) => (
          <MediaPlayer.Root data-testid="player" aria-label="Take" duration={take().duration}>
            <MediaPlayer.Media
              render={(props: Record<string, unknown>) => <VoiceRecorder.Audio {...props} />}
            />
            <MediaPlayer.Time data-testid="length" type="duration" />
          </MediaPlayer.Root>
        )}
      </Show>
      <VoiceRecorder.Status />
    </VoiceRecorder.Root>
  )
}

defineVoiceRecorderTakeSuite('Solid', {
  async mount() {
    const { container, unmount } = render(() => <Take />)
    flush()
    return { container, unmount }
  },
  async act(change) {
    change()
    flush()
    await Promise.resolve()
    flush()
  },
})
