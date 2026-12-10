import { webIsland } from '../../web-island'
import source from './Accordion.html?raw'

export default webIsland(source, { '@hamur/ui-web/accordion': () => import('@hamur/ui-web/accordion') })
