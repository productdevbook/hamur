import { webIsland } from '../../web-island'
import source from './SearchHighlight.html?raw'

export default await webIsland(source, {
  '@hamur/ui-web/search-field': () => import('@hamur/ui-web/search-field'),
  '@hamur/ui-web/search-highlight': () => import('@hamur/ui-web/search-highlight'),
})
