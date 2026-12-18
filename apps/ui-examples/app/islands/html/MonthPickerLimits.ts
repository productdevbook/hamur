import { webIsland } from '../../web-island'
import source from './MonthPickerLimits.html?raw'

export default await webIsland(source, {
  '@hamur/ui-web/field': () => import('@hamur/ui-web/field'),
  '@hamur/ui-web/month-picker': () => import('@hamur/ui-web/month-picker'),
})
