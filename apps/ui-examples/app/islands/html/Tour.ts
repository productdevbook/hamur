import { webIsland } from '../../web-island'
import source from './Tour.html?raw'

export default webIsland(source, { '@hamur/ui-web/tour': () => import('@hamur/ui-web/tour') })
