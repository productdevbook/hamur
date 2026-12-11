import { webIsland } from '../../web-island'
import source from './Tooltip.html?raw'

export default await webIsland(source, { '@hamur/ui-web/tooltip': () => import('@hamur/ui-web/tooltip') })
