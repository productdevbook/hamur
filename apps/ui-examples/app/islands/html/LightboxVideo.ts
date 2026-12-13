import { webIsland } from '../../web-island'
import video from '../../assets/media-player-test-pattern.webm'
import source from './LightboxVideo.html?raw'

export default await webIsland(
  source,
  { '@hamur/ui-web/lightbox': () => import('@hamur/ui-web/lightbox') },
  { '../../assets/media-player-test-pattern.webm': video },
)
