import { webIsland } from '../../web-island'
import source from './ColorModeToggle.html?raw'

export default await webIsland(source, {
  '@hamur/ui-web/color-mode': () => import('@hamur/ui-web/color-mode'),
  '@hamur/ui-web/toggle': () => import('@hamur/ui-web/toggle'),
})
