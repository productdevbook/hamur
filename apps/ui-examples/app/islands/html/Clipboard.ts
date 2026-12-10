import { webIsland } from '../../web-island'
import source from './Clipboard.html?raw'

export default webIsland(source, { '@hamur/ui-web/clipboard': () => import('@hamur/ui-web/clipboard') })
