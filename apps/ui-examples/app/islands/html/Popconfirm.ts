import { webIsland } from '../../web-island'
import source from './Popconfirm.html?raw'

export default webIsland(source, { '@hamur/ui-web/popconfirm': () => import('@hamur/ui-web/popconfirm') })
