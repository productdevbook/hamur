import { webIsland } from '../../web-island'
import source from './MaskedInput.html?raw'

export default await webIsland(source, {
  '@hamur/ui-web/field': () => import('@hamur/ui-web/field'),
  '@hamur/ui-web/masked-input': () => import('@hamur/ui-web/masked-input'),
})
