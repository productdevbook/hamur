import { webIsland } from '../../web-island'
import source from './CameraCaptureAvatar.html?raw'

export default await webIsland(source, {
  '@hamur/ui-web/camera-capture': () => import('@hamur/ui-web/camera-capture'),
  '@hamur/ui-web/image-cropper': () => import('@hamur/ui-web/image-cropper'),
})
