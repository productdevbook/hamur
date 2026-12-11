import { webIsland } from '../../web-island'
import source from './Dialog.html?raw'

export default await webIsland(source, { '@hamur/ui-web/dialog': () => import('@hamur/ui-web/dialog') })
