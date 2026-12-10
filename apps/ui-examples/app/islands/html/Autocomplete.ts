import { webIsland } from '../../web-island'
import source from './Autocomplete.html?raw'

export default webIsland(source, {
  '@hamur/ui-web/autocomplete': () => import('@hamur/ui-web/autocomplete'),
})
