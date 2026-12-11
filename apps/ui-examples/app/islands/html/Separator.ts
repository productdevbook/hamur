import { webIsland } from '../../web-island'
import source from './Separator.html?raw'

export default await webIsland(source, { '@hamur/ui-web/separator': () => import('@hamur/ui-web/separator') })
