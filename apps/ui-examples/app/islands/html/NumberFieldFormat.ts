import { webIsland } from '../../web-island'
import source from './NumberFieldFormat.html?raw'

export default await webIsland(source, {
  '@hamur/ui-web/number-field': () => import('@hamur/ui-web/number-field'),
})
