import { webIsland } from '../../web-island'
import source from './InlineCompletionPromptInput.html?raw'

export default await webIsland(source, {
  '@hamur/ui-web/inline-completion': () => import('@hamur/ui-web/inline-completion'),
  '@hamur/ui-web/prompt-input': () => import('@hamur/ui-web/prompt-input'),
})
