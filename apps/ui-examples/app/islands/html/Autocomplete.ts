import { webIsland } from '../../web-island'
import source from './Autocomplete.html?raw'

export default await webIsland(source, {
  '@hamur/ui-web/autocomplete': () => import('@hamur/ui-web/autocomplete'),
})
