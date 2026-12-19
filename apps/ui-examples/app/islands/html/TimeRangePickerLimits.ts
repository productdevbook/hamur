import { webIsland } from '../../web-island'
import source from './TimeRangePickerLimits.html?raw'

export default await webIsland(source, {
  '@hamur/ui-web/field': () => import('@hamur/ui-web/field'),
  '@hamur/ui-web/time-range-picker': () => import('@hamur/ui-web/time-range-picker'),
})
