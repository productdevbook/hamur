import { webIsland } from '../../web-island'
import source from './Combobox.html?raw'

export default await webIsland(source, { '@hamur/ui-web/combobox': () => import('@hamur/ui-web/combobox') })
