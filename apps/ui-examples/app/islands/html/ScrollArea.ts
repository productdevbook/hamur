import { webIsland } from '../../web-island'
import source from './ScrollArea.html?raw'

export default webIsland(source, { '@hamur/ui-web/scroll-area': () => import('@hamur/ui-web/scroll-area') })
