import { webIsland } from '../../web-island'
import source from './CheckboxIndeterminate.html?raw'

export default await webIsland(source, {
  '@hamur/ui-web/checkbox': () => import('@hamur/ui-web/checkbox'),
})
