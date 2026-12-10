import { webIsland } from '../../web-island'
import source from './ColorSwatchPicker.html?raw'

export default webIsland(source, {
  '@hamur/ui-web/color-swatch-picker': () => import('@hamur/ui-web/color-swatch-picker'),
})
