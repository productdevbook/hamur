import { webIsland } from '../../web-island'
import source from './SignaturePad.html?raw'

export default await webIsland(source, {
  '@hamur/ui-web/field': () => import('@hamur/ui-web/field'),
  '@hamur/ui-web/signature-pad': () => import('@hamur/ui-web/signature-pad'),
})
