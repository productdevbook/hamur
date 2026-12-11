import { webIsland } from '../../web-island'
import source from './Button.html?raw'

export default await webIsland(source, { '@hamur/ui-web/button': () => import('@hamur/ui-web/button') })
