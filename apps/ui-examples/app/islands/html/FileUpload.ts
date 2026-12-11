import { webIsland } from '../../web-island'
import source from './FileUpload.html?raw'

export default await webIsland(source, { '@hamur/ui-web/file-upload': () => import('@hamur/ui-web/file-upload') })
