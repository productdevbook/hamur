import { webIsland } from '../../web-island'
import source from './SectionNavMore.html?raw'

export default await webIsland(source, {
  '@hamur/ui-web/overflow-list': () => import('@hamur/ui-web/overflow-list'),
  '@hamur/ui-web/popover': () => import('@hamur/ui-web/popover'),
  '@hamur/ui-web/section-nav': () => import('@hamur/ui-web/section-nav'),
})
