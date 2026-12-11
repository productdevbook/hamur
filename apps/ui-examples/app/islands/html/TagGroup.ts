import { webIsland } from '../../web-island'
import source from './TagGroup.html?raw'

export default await webIsland(source, { '@hamur/ui-web/tag-group': () => import('@hamur/ui-web/tag-group') })
