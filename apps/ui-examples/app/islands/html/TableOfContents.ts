import { webIsland } from '../../web-island'
import source from './TableOfContents.html?raw'

export default await webIsland(source, {
  '@hamur/ui-web/sticky': () => import('@hamur/ui-web/sticky'),
  '@hamur/ui-web/table-of-contents': () => import('@hamur/ui-web/table-of-contents'),
})
