import { webIsland } from '../../web-island'
import source from './VoiceRecorderPromptInput.html?raw'

export default await webIsland(source, {
  '@hamur/ui-web/prompt-input': () => import('@hamur/ui-web/prompt-input'),
  '@hamur/ui-web/voice-recorder': () => import('@hamur/ui-web/voice-recorder'),
})
