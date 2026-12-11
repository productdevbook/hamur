import { webIsland } from '../../web-island'
import source from './ImageCropper.html?raw'

export default await webIsland(source, {
  '@hamur/ui-web/image-cropper': () => import('@hamur/ui-web/image-cropper'),
  '@hamur/ui-web/slider': () => import('@hamur/ui-web/slider'),
})
