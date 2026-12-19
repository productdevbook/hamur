import { webIsland } from '../../web-island'
import source from './TreegridControlled.html?raw'

export default await webIsland(source, {
  '@hamur/ui-web/treegrid': () => import('@hamur/ui-web/treegrid'),
})
