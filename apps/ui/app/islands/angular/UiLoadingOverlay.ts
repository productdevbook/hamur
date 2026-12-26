import { Component } from '@angular/core'
import {
  LoadingOverlay,
  LoadingOverlayContent,
  LoadingOverlayOverlay,
} from '@hamur/ui/angular/loading-overlay/loading-overlay'

@Component({
  selector: 'ui-loading-overlay-demo',
  imports: [LoadingOverlay, LoadingOverlayContent, LoadingOverlayOverlay],
  template: `
    <div uiLoadingOverlay loading class="w-64 max-w-full border" delay="0">
      <div uiLoadingOverlayContent class="space-y-2 p-4">
        <h3 class="font-medium">Weekly report</h3>
        <p class="text-sm">Orders and returns</p>
      </div>
      <div uiLoadingOverlayOverlay>Updating report</div>
    </div>
  `,
})
export default class Example {}
