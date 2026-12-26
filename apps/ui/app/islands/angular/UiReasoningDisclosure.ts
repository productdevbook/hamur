import { Component } from '@angular/core'
import {
  ReasoningDisclosure,
  ReasoningDisclosurePanel,
  ReasoningDisclosureStatus,
  ReasoningDisclosureTime,
  ReasoningDisclosureTrigger,
  ReasoningDisclosureViewport,
} from '@hamur/ui/angular/reasoning-disclosure/reasoning-disclosure'

@Component({
  selector: 'ui-reasoning-disclosure-demo',
  imports: [
    ReasoningDisclosure,
    ReasoningDisclosurePanel,
    ReasoningDisclosureStatus,
    ReasoningDisclosureTime,
    ReasoningDisclosureTrigger,
    ReasoningDisclosureViewport,
  ],
  template: `
    <div uiReasoningDisclosure class="w-96 max-w-full" status="done" [duration]="12000">
      <button uiReasoningDisclosureTrigger>
        Checked in <span uiReasoningDisclosureTime></span>
      </button>
      <div uiReasoningDisclosurePanel>
        <div uiReasoningDisclosureViewport>
          <p>The nightly build downloaded every package again.</p>
          <p>
            The cache key included the date. Using the lockfile as the key cut the build from six
            minutes to two.
          </p>
        </div>
      </div>
      <div uiReasoningDisclosureStatus></div>
    </div>
  `,
})
export default class Example {}
