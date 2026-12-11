import { webIsland } from '../../web-island'
import source from './Hotkeys.html?raw'

export default await webIsland(source, { '@hamur/ui-web/hotkeys': () => import('@hamur/ui-web/hotkeys') })
