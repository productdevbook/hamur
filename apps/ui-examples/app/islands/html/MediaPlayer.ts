import { webIsland } from '../../web-island'
import captions from '../../assets/media-player-captions.vtt'
import video from '../../assets/media-player-test-pattern.webm'
import source from './MediaPlayer.html?raw'

export default await webIsland(
  source,
  { '@hamur/ui-web/media-player': () => import('@hamur/ui-web/media-player') },
  {
    '../../assets/media-player-test-pattern.webm': video,
    '../../assets/media-player-captions.vtt': captions,
  },
)
