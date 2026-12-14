import { webIsland } from '../../web-island'
import source from './PromptInput.html?raw'

export default await webIsland(source, {
  '@hamur/ui-web/prompt-input': () => import('@hamur/ui-web/prompt-input'),
})
