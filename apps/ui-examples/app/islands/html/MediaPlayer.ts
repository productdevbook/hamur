import { webIsland } from '../../web-island'
import source from './MediaPlayer.html?raw'

export default webIsland(source, {
  '@hamur/ui-web/media-player': () => import('@hamur/ui-web/media-player'),
})
