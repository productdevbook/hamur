import { afterEach, expect, it } from 'vitest'
import {
  VoiceRecorder,
  VoiceRecorderTrigger,
  VoiceRecorderTime,
  VoiceRecorderAudio,
} from '../../react/voice-recorder.tsx'
import { cleanup, render } from './render.tsx'

afterEach(cleanup)

it('shows the timer before a recording exists', async () => {
  const root = await render(
    <VoiceRecorder>
      <VoiceRecorderTrigger />
      <VoiceRecorderTime />
      <VoiceRecorderAudio controls />
    </VoiceRecorder>,
  )
  expect(root.querySelector('[role="timer"]')?.getAttribute('data-slot')).toBe(
    'voice-recorder-time',
  )
  expect(root.querySelector('button')?.getAttribute('aria-pressed')).toBe('false')
  expect(root.querySelector('audio')).toBeNull()
})
