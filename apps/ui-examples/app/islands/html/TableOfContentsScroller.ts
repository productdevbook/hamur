import { webIsland } from '../../web-island'
import source from './TableOfContentsScroller.html?raw'

export default await webIsland(source, {
  '@hamur/ui-web/table-of-contents': () => import('@hamur/ui-web/table-of-contents'),
})
