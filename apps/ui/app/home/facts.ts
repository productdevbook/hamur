import { version as serverVersion } from '../../../../packages/hamur/package.json'
import { version as uiVersion } from '../../../../packages/ui-react/package.json'
import { pages } from '../lib/pages'

const minor = (version: string) => version.split('.').slice(0, 2).join('.')

export const FACTS = {
  components: pages.length,
  packages: 33,
  adapters: 8,
  modules: 21,
  ui: minor(uiVersion),
  server: minor(serverVersion),
}
