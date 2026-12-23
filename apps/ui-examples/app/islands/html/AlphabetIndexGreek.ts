import { webIsland } from '../../web-island'
import source from './AlphabetIndexGreek.html?raw'

export default await webIsland(source, {
  '@hamur/ui-web/alphabet-index': () => import('@hamur/ui-web/alphabet-index'),
})
