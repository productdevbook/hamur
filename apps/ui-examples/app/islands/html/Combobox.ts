import { webIsland } from '../../web-island'
import source from './Combobox.html?raw'

export default webIsland(source, { '@hamur/ui-web/combobox': () => import('@hamur/ui-web/combobox') })
