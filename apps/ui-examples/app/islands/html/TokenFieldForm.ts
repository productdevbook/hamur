import { webIsland } from '../../web-island'
import source from './TokenFieldForm.html?raw'

export default await webIsland(source, {
  '@hamur/ui-web/form': () => import('@hamur/ui-web/form'),
  '@hamur/ui-web/field': () => import('@hamur/ui-web/field'),
  '@hamur/ui-web/token-field': () => import('@hamur/ui-web/token-field'),
})
