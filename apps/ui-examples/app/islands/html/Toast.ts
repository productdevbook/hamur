import { webIsland } from '../../web-island'
import source from './Toast.html?raw'

export default await webIsland(source, { '@hamur/ui-web/toast': () => import('@hamur/ui-web/toast') })
