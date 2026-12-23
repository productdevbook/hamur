import { webIsland } from '../../web-island'
import source from './SearchHighlightFolded.html?raw'

export default await webIsland(source, {
  '@hamur/ui-web/collapsible': () => import('@hamur/ui-web/collapsible'),
  '@hamur/ui-web/search-field': () => import('@hamur/ui-web/search-field'),
  '@hamur/ui-web/search-highlight': () => import('@hamur/ui-web/search-highlight'),
})
