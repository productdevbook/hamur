import { webIsland } from '../../web-island'
import source from './Progress.html?raw'

export default webIsland(source, { '@hamur/ui-web/progress': () => import('@hamur/ui-web/progress') })
