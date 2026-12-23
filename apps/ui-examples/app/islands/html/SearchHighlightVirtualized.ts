import { webIsland } from '../../web-island'
import source from './SearchHighlightVirtualized.html?raw'

export default await webIsland(source, {
  '@hamur/ui-web/search-field': () => import('@hamur/ui-web/search-field'),
  '@hamur/ui-web/search-highlight': () => import('@hamur/ui-web/search-highlight'),
  '@hamur/ui-web/virtualizer': () => import('@hamur/ui-web/virtualizer'),
})
