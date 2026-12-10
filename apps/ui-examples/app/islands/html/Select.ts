import { webIsland } from '../../web-island'
import source from './Select.html?raw'

export default webIsland(source, { '@hamur/ui-web/select': () => import('@hamur/ui-web/select') })
