import { webIsland } from '../../web-island'
import source from './ColorMode.html?raw'

export default await webIsland(source, {
  '@hamur/ui-web/color-mode': () => import('@hamur/ui-web/color-mode'),
  '@hamur/ui-web/menu': () => import('@hamur/ui-web/menu'),
})
