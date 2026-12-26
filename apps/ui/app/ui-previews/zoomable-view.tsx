import {
  ZoomableView,
  ZoomableViewContent,
  ZoomableViewReset,
  ZoomableViewValue,
  ZoomableViewViewport,
  ZoomableViewZoomIn,
  ZoomableViewZoomOut,
} from '@hamur/ui/react/zoomable-view'
import photo from '../../../ui-examples/app/assets/image-cropper-photo.jpg'

export default function ZoomableViewDemo() {
  return (
    <ZoomableView className="w-96 max-w-full">
      <ZoomableViewViewport aria-label="Lake at sunset">
        <ZoomableViewContent>
          <img
            src={photo}
            alt="A lake at sunset below purple mountains"
            className="block size-full object-cover"
          />
        </ZoomableViewContent>
      </ZoomableViewViewport>
      <ZoomableViewZoomOut>−</ZoomableViewZoomOut>
      <ZoomableViewValue />
      <ZoomableViewZoomIn>+</ZoomableViewZoomIn>
      <ZoomableViewReset>Fit</ZoomableViewReset>
    </ZoomableView>
  )
}
