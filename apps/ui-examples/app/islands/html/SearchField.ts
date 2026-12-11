import { webIsland } from '../../web-island'
import source from './SearchField.html?raw'

export default await webIsland(source, {
  '@hamur/ui-web/field': () => import('@hamur/ui-web/field'),
  '@hamur/ui-web/search-field': () => import('@hamur/ui-web/search-field'),
})
