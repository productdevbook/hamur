import { webIsland } from '../../web-island'
import source from './Spotlight.html?raw'

export default await webIsland(source, {
  '@hamur/ui-web/hotkeys': () => import('@hamur/ui-web/hotkeys'),
  '@hamur/ui-web/spotlight': () => import('@hamur/ui-web/spotlight'),
})
