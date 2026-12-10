import { webIsland } from '../../web-island'
import source from './DataTable.html?raw'

export default webIsland(source, { '@hamur/ui-web/data-table': () => import('@hamur/ui-web/data-table') })
