import { webIsland } from '../../web-island'
import source from './Pagination.html?raw'

export default webIsland(source, {
  '@hamur/ui-web/pagination': () => import('@hamur/ui-web/pagination'),
})
