import { afterEach } from 'vitest'
import { VoiceRecorder } from '../../angular/voice-recorder/voice-recorder.ts'
import { voiceRecorderClassName } from '../../styles/voice-recorder.ts'
import { unmountAll } from './render.ts'
import { itRendersParts } from './parts.ts'

afterEach(unmountAll)

itRendersParts([
  {
    name: 'VoiceRecorder',
    imports: [VoiceRecorder],
    template: `<div uiVoiceRecorder class="mt-7"></div>`,
    slot: 'voice-recorder',
    tag: 'div',
    className: voiceRecorderClassName,
  },
])
