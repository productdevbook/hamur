import { webIsland } from '../../web-island'
import source from './DatePicker.html?raw'

export default await webIsland(source, {
  '@hamur/ui-web/date-picker': () => import('@hamur/ui-web/date-picker'),
  '@hamur/ui-web/field': () => import('@hamur/ui-web/field'),
})
