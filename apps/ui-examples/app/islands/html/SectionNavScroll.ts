import { webIsland } from '../../web-island'
import source from './SectionNavScroll.html?raw'

export default await webIsland(source, {
  '@hamur/ui-web/section-nav': () => import('@hamur/ui-web/section-nav'),
})
