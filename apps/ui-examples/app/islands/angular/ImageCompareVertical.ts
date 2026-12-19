import { Component } from '@angular/core'
import { ImageCompare } from '@hamur/ui-angular/image-compare'
import photo from '../../assets/image-cropper-photo.jpg'

@Component({
  selector: 'image-compare-vertical-example',
  imports: [ImageCompare],
  template: `
    <div hamurImageCompareRoot class="image-compare" orientation="vertical">
      <div hamurImageCompareBefore class="image-compare-layer image-compare-before">
        <img [src]="photo" alt="The lake photo before editing, in muted grey" />
        <span class="image-compare-label">Before</span>
      </div>
      <div hamurImageCompareAfter class="image-compare-layer image-compare-after">
        <img [src]="photo" alt="The lake photo after editing, in full color" />
        <span class="image-compare-label">After</span>
      </div>
      <div hamurImageCompareDivider class="image-compare-divider"></div>
      <div
        hamurImageCompareHandle
        class="image-compare-handle"
        aria-label="Photo before and after editing, divided top to bottom"
      ></div>
    </div>
  `,
})
export default class Example {
  photo = photo
}
