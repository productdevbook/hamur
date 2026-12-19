import { webIsland } from '../../web-island'
import photo from '../../assets/image-cropper-photo.jpg'
import source from './ImageCompareControlled.html?raw'

export default await webIsland(
  source,
  { '@hamur/ui-web/image-compare': () => import('@hamur/ui-web/image-compare') },
  { '../../assets/image-cropper-photo.jpg': photo },
)
