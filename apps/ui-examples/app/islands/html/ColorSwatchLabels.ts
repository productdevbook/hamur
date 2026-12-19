import { webIsland } from '../../web-island'
import source from './ColorSwatchLabels.html?raw'

export default await webIsland(source, {
  '@hamur/ui-web/color-swatch': () => import('@hamur/ui-web/color-swatch'),
})
