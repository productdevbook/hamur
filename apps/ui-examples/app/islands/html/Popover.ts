import { webIsland } from '../../web-island'
import source from './Popover.html?raw'

export default webIsland(source, { '@hamur/ui-web/popover': () => import('@hamur/ui-web/popover') })
