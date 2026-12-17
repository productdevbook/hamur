import { Component } from '@angular/core'
import {
  ImageCompare,
  ImageCompareAfter,
  ImageCompareBefore,
  ImageCompareDivider,
  ImageCompareHandle,
} from '@hamur/ui/angular/image-compare/image-compare'

const scene = (sky: string, land: string, sun: string) =>
  `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="800" viewBox="0 0 12 8" preserveAspectRatio="xMidYMid slice"><rect x="-6" y="-6" width="24" height="20" fill="${sky}"/><circle cx="8.4" cy="2.4" r="1" fill="${sun}"/><path d="M-6 5.6H0L3 4l2.4 1 3-1.6 3.6 2H18V14H-6Z" fill="${land}"/></svg>`,
  )}`

const before = scene('#c9c9c9', '#7d7d7d', '#efefef')
const after = scene('#f4b27a', '#2f4f5f', '#ffe9b0')

@Component({
  selector: 'ui-image-compare-demo',
  imports: [
    ImageCompare,
    ImageCompareAfter,
    ImageCompareBefore,
    ImageCompareDivider,
    ImageCompareHandle,
  ],
  template: `
    <div uiImageCompare>
      <div uiImageCompareBefore>
        <img [src]="before" alt="A lake at dawn, in muted grey" />
        <span
          class="absolute top-2 start-2 rounded bg-black/55 px-2 py-0.5 text-xs font-medium text-white"
          >Before</span
        >
      </div>
      <div uiImageCompareAfter>
        <img [src]="after" alt="The same lake at dawn, in full color" />
        <span
          class="absolute top-2 end-2 rounded bg-black/55 px-2 py-0.5 text-xs font-medium text-white"
          >After</span
        >
      </div>
      <div uiImageCompareDivider></div>
      <div uiImageCompareHandle aria-label="Photo before and after editing"></div>
    </div>
  `,
})
export default class Example {
  readonly before = before
  readonly after = after
}
