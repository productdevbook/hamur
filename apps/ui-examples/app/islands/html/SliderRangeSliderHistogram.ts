import { webIsland } from '../../web-island'
import source from './SliderRangeSliderHistogram.html?raw'

export default await webIsland(source, {
  '@hamur/ui-web/number-field': () => import('@hamur/ui-web/number-field'),
  '@hamur/ui-web/slider': () => import('@hamur/ui-web/slider'),
})
