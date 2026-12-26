import { afterEach } from 'vitest'
import { VoiceRecorder } from '../../solid/voice-recorder.tsx'
import { voiceRecorderClassName } from '../../styles/voice-recorder.ts'
import { cleanup } from './render.tsx'
import { itRendersParts } from './parts.tsx'

afterEach(cleanup)

itRendersParts([
  {
    name: 'VoiceRecorder',
    Component: VoiceRecorder,
    slot: 'voice-recorder',
    tag: 'div',
    className: voiceRecorderClassName,
  },
])
