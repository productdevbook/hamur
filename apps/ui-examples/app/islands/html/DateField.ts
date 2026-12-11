import { webIsland } from '../../web-island'
import source from './DateField.html?raw'

export default await webIsland(source, {
  '@hamur/ui-web/date-field': () => import('@hamur/ui-web/date-field'),
  '@hamur/ui-web/field': () => import('@hamur/ui-web/field'),
})
