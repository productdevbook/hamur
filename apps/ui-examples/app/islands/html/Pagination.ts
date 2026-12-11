import { webIsland } from '../../web-island'
import source from './Pagination.html?raw'

export default await webIsland(source, {
  '@hamur/ui-web/pagination': () => import('@hamur/ui-web/pagination'),
})
