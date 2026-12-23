import { webIsland } from '../../web-island'
import source from './VoiceRecorder.html?raw'

export default await webIsland(source, {
  '@hamur/ui-web/media-player': () => import('@hamur/ui-web/media-player'),
  '@hamur/ui-web/voice-recorder': () => import('@hamur/ui-web/voice-recorder'),
})
