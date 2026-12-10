import { webIsland } from '../../web-island'
import source from './AngleSlider.html?raw'

export default webIsland(source, {
  '@hamur/ui-web/angle-slider': () => import('@hamur/ui-web/angle-slider'),
})
