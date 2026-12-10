import { webIsland } from '../../web-island'
import source from './ColorSwatch.html?raw'

export default webIsland(source, {
  '@hamur/ui-web/color-swatch': () => import('@hamur/ui-web/color-swatch'),
})
