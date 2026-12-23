import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { FakeRecorder, installFakeMedia } from './media'

/**
 * Renders, in a container appended to the body, with the recording in the page's own state:
 *
 * ```html
 * <VoiceRecorder.Root data-testid="root" onValueChange>
 *   <VoiceRecorder.Trigger data-testid="trigger" />
 *   <VoiceRecorder.Pause data-testid="pause" />
 *   <VoiceRecorder.Cancel data-testid="cancel" />
 *   <!-- once there is a recording -->
 *   <MediaPlayer.Root data-testid="player" duration={recording.duration}>
 *     <MediaPlayer.Media render={<VoiceRecorder.Audio />} />
 *     <MediaPlayer.Time data-testid="length" type="duration" />
 *   </MediaPlayer.Root>
 *   <VoiceRecorder.Status />
 * </VoiceRecorder.Root>
 * ```
 */
export interface VoiceRecorderHarness {
  mount(): Promise<{ container: HTMLElement; unmount(): void | Promise<void> }>
  /** Runs `change` and lets the framework render what it changed. */
  act(change: () => void): Promise<void>
}

/** What each package's own API does with a take; the behaviour itself is in `VoiceRecorder.test.tsx`. */
export function defineVoiceRecorderTakeSuite(name: string, harness: VoiceRecorderHarness) {
  describe(`VoiceRecorder takes: ${name}`, () => {
    let media: ReturnType<typeof installFakeMedia>
    beforeEach(() => {
      media = installFakeMedia((answer) => answer())
    })
    afterEach(() => media.restore())

    it('records, pauses, resumes, cancels, and gives a take and its duration to a Media Player', async () => {
      const page = await harness.mount()
      const part = (id: string) =>
        page.container.querySelector<HTMLElement>(`[data-testid="${id}"]`)!
      const button = (id: string) =>
        part(id).matches('button') ? part(id) : part(id).querySelector('button')!
      const status = () => part('root').getAttribute('data-status')
      const reach = async (next: string) => {
        for (let turn = 0; turn < 50 && status() !== next; turn += 1) {
          await harness.act(() => {})
        }
        expect(status()).toBe(next)
      }
      const press = (id: string) => harness.act(() => button(id).click())
      const player = () => {
        const element = part('player')
        return element?.closest('[hidden]') ? null : element
      }

      await reach('idle')
      await press('trigger')
      await reach('recording')
      expect(button('trigger').getAttribute('aria-pressed')).toBe('true')
      media.advance(1000)
      await press('pause')
      await reach('paused')
      expect(FakeRecorder.made[0].state).toBe('paused')
      expect(button('pause').getAttribute('aria-label')).toBe('Resume recording')
      await press('pause')
      await reach('recording')
      expect(FakeRecorder.made[0].state).toBe('recording')
      await press('cancel')
      await reach('idle')
      expect(media.streams[0].track.stop).toHaveBeenCalled()
      expect(player()).toBeNull()

      await press('trigger')
      await reach('recording')
      media.advance(12_000)
      await press('trigger')
      await reach('recorded')
      expect(media.streams[1].track.stop).toHaveBeenCalled()
      await harness.act(() => {})
      expect(player()).not.toBeNull()
      expect(player()!.querySelector('audio')!.getAttribute('src')).toBe('blob:voice-1')
      expect(part('length').textContent).toContain('0:12')
      const audio = player()!.querySelector('audio')!
      Object.defineProperty(audio, 'duration', { configurable: true, value: 11 })
      await harness.act(() => audio.dispatchEvent(new Event('durationchange')))
      await harness.act(() => {})
      expect(part('length').textContent).toContain('0:11')

      await press('cancel')
      await reach('idle')
      expect(player()).toBeNull()
      await page.unmount()
    })
  })
}
