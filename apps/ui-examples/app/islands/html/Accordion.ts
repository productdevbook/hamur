import { webIsland } from '../../web-island'
import source from './Accordion.html?raw'

export default await webIsland(source, { '@hamur/ui-web/accordion': () => import('@hamur/ui-web/accordion') })
