import { webIsland } from '../../web-island'
import source from './QRCode.html?raw'

export default await webIsland(source, { '@hamur/ui-web/qr-code': () => import('@hamur/ui-web/qr-code') })
