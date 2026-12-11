import { webIsland } from '../../web-island'
import source from './Editable.html?raw'

export default await webIsland(source, {
  '@hamur/ui-web/editable': () => import('@hamur/ui-web/editable'),
  '@hamur/ui-web/field': () => import('@hamur/ui-web/field'),
})
