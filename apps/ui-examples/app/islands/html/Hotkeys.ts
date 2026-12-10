import { webIsland } from '../../web-island'
import source from './Hotkeys.html?raw'

export default webIsland(source, { '@hamur/ui-web/hotkeys': () => import('@hamur/ui-web/hotkeys') })
