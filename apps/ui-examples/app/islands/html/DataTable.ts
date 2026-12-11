import { webIsland } from '../../web-island'
import source from './DataTable.html?raw'

export default await webIsland(source, { '@hamur/ui-web/data-table': () => import('@hamur/ui-web/data-table') })
