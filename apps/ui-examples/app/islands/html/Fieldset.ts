import { webIsland } from '../../web-island'
import source from './Fieldset.html?raw'

export default await webIsland(source, {
  '@hamur/ui-web/fieldset': () => import('@hamur/ui-web/fieldset'),
})
