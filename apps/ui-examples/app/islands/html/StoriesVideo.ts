import { webIsland } from '../../web-island'
import captions from '../../assets/media-player-captions.vtt'
import video from '../../assets/media-player-test-pattern.webm'
import source from './StoriesVideo.html?raw'

export default await webIsland(
  source,
  { '@hamur/ui-web/stories': () => import('@hamur/ui-web/stories') },
  {
    '../../assets/media-player-test-pattern.webm': video,
    '../../assets/media-player-captions.vtt': captions,
  },
)
