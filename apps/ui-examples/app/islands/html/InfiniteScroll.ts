import { webIsland } from '../../web-island'
import source from './InfiniteScroll.html?raw'

export default await webIsland(source, {
  '@hamur/ui-web/infinite-scroll': () => import('@hamur/ui-web/infinite-scroll'),
})
