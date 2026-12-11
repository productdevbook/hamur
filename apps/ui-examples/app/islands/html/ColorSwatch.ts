import { webIsland } from '../../web-island'
import source from './ColorSwatch.html?raw'

export default await webIsland(source, {
  '@hamur/ui-web/color-swatch': () => import('@hamur/ui-web/color-swatch'),
})
