import { webIsland } from '../../web-island'
import source from './CurrencyInput.html?raw'

export default await webIsland(source, {
  '@hamur/ui-web/currency-input': () => import('@hamur/ui-web/currency-input'),
  '@hamur/ui-web/field': () => import('@hamur/ui-web/field'),
})
