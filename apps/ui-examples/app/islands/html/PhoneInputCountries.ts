import { webIsland } from '../../web-island'
import source from './PhoneInputCountries.html?raw'

export default await webIsland(source, {
  '@hamur/ui-web/field': () => import('@hamur/ui-web/field'),
  '@hamur/ui-web/phone-input': () => import('@hamur/ui-web/phone-input'),
  '@hamur/phone-data/all': () => import('@hamur/phone-data/all'),
})
