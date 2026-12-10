import { webIsland } from '../../web-island'
import source from './ImageCropper.html?raw'

export default webIsland(source, {
  '@hamur/ui-web/image-cropper': () => import('@hamur/ui-web/image-cropper'),
})
