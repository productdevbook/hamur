import { webIsland } from '../../web-island'
import source from './Popconfirm.html?raw'

export default await webIsland(source, { '@hamur/ui-web/popconfirm': () => import('@hamur/ui-web/popconfirm') })
