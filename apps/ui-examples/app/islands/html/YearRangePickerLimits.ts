import { webIsland } from '../../web-island'
import source from './YearRangePickerLimits.html?raw'

export default await webIsland(source, {
  '@hamur/ui-web/field': () => import('@hamur/ui-web/field'),
  '@hamur/ui-web/year-range-picker': () => import('@hamur/ui-web/year-range-picker'),
})
