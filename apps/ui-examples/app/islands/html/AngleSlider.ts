import { webIsland } from '../../web-island'
import source from './AngleSlider.html?raw'

export default await webIsland(source, {
  '@hamur/ui-web/angle-slider': () => import('@hamur/ui-web/angle-slider'),
})
