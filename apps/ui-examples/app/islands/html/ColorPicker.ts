import { webIsland } from '../../web-island'
import source from './ColorPicker.html?raw'

export default await webIsland(source, {
  '@hamur/ui-web/color-picker': () => import('@hamur/ui-web/color-picker'),
  '@hamur/ui-web/color-swatch-picker': () => import('@hamur/ui-web/color-swatch-picker'),
})
