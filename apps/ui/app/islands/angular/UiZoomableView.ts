import { Component } from '@angular/core'
import {
  ZoomableView,
  ZoomableViewContent,
  ZoomableViewReset,
  ZoomableViewValue,
  ZoomableViewViewport,
  ZoomableViewZoomIn,
  ZoomableViewZoomOut,
} from '@hamur/ui/angular/zoomable-view/zoomable-view'
import photo from '../../../../ui-examples/app/assets/image-cropper-photo.jpg'

@Component({
  selector: 'ui-zoomable-view-demo',
  imports: [
    ZoomableView,
    ZoomableViewContent,
    ZoomableViewReset,
    ZoomableViewValue,
    ZoomableViewViewport,
    ZoomableViewZoomIn,
    ZoomableViewZoomOut,
  ],
  template: `
    <div uiZoomableView class="w-96 max-w-full">
      <div uiZoomableViewViewport aria-label="Lake at sunset">
        <div uiZoomableViewContent>
          <img
            [src]="photo"
            alt="A lake at sunset below purple mountains"
            class="block size-full object-cover"
          />
        </div>
      </div>
      <button uiZoomableViewZoomOut>−</button>
      <span uiZoomableViewValue></span>
      <button uiZoomableViewZoomIn>+</button>
      <button uiZoomableViewReset>Fit</button>
    </div>
  `,
})
export default class Example {
  readonly photo = photo
}
