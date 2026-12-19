import { webIsland } from '../../web-island'
import source from './YearPickerPages.html?raw'

export default await webIsland(source, {
  '@hamur/ui-web/field': () => import('@hamur/ui-web/field'),
  '@hamur/ui-web/year-picker': () => import('@hamur/ui-web/year-picker'),
})
