import { webIsland } from '../../web-island'
import source from './DateRangePicker.html?raw'

export default webIsland(source, {
  '@hamur/ui-web/date-range-picker': () => import('@hamur/ui-web/date-range-picker'),
  '@hamur/ui-web/field': () => import('@hamur/ui-web/field'),
})
