import { webIsland } from '../../web-island'
import source from './Listbox.html?raw'

export default await webIsland(source, { '@hamur/ui-web/listbox': () => import('@hamur/ui-web/listbox') })
