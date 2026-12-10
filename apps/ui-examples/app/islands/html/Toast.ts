import { webIsland } from '../../web-island'
import source from './Toast.html?raw'

export default webIsland(source, { '@hamur/ui-web/toast': () => import('@hamur/ui-web/toast') })
