import { webIsland } from '../../web-island'
import source from './MonthRangePickerLimits.html?raw'

export default await webIsland(source, {
  '@hamur/ui-web/field': () => import('@hamur/ui-web/field'),
  '@hamur/ui-web/month-range-picker': () => import('@hamur/ui-web/month-range-picker'),
})
