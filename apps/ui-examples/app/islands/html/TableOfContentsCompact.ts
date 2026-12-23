import { webIsland } from '../../web-island'
import source from './TableOfContentsCompact.html?raw'

export default await webIsland(source, {
  '@hamur/ui-web/collapsible': () => import('@hamur/ui-web/collapsible'),
  '@hamur/ui-web/table-of-contents': () => import('@hamur/ui-web/table-of-contents'),
})
