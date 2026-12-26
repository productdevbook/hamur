import { afterEach } from 'vitest'
import { VoiceRecorder } from '../../svelte/voice-recorder'
import { voiceRecorderClassName } from '../../styles/voice-recorder.ts'
import { unmountAll } from './mount.ts'
import { itRendersParts } from './parts.ts'

afterEach(unmountAll)

itRendersParts([
  {
    name: 'VoiceRecorder',
    Component: VoiceRecorder,
    slot: 'voice-recorder',
    tag: 'div',
    className: voiceRecorderClassName,
  },
])
