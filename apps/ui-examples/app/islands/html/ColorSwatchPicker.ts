import { webIsland } from '../../web-island'
import source from './ColorSwatchPicker.html?raw'

export default await webIsland(source, {
  '@hamur/ui-web/color-swatch-picker': () => import('@hamur/ui-web/color-swatch-picker'),
})
