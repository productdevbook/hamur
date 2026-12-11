import { webIsland } from '../../web-island'
import source from './Calendar.html?raw'

export default await webIsland(source, { '@hamur/ui-web/calendar': () => import('@hamur/ui-web/calendar') })
