import { webIsland } from '../../web-island'
import source from './AlphabetIndexVirtualized.html?raw'

export default await webIsland(source, {
  '@hamur/ui-web/alphabet-index': () => import('@hamur/ui-web/alphabet-index'),
  '@hamur/ui-web/virtualizer': () => import('@hamur/ui-web/virtualizer'),
})
