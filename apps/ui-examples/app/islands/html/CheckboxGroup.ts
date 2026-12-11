import { webIsland } from '../../web-island'
import source from './CheckboxGroup.html?raw'

export default await webIsland(source, {
  '@hamur/ui-web/checkbox': () => import('@hamur/ui-web/checkbox'),
  '@hamur/ui-web/checkbox-group': () => import('@hamur/ui-web/checkbox-group'),
})
