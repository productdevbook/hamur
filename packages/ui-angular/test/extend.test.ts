import { Component, Directive } from '@angular/core'
import { defineExtendSuite, trackedPopover } from '@hamur/ui-behavior-tests/extend'
import { Popover, PopoverTrigger } from '../src/popover'
import { injectPart, providePrimitive } from '../src/primitive-api'
import { Switch } from '../src/switch'
import { render } from './helpers'
import { serverRender } from './ssr/harness'

@Directive({
  selector: '[trackedPopoverRoot]',
  providers: [providePrimitive(trackedPopover)],
})
class TrackedPopoverRoot {
  protected readonly part = injectPart(trackedPopover, null, this)
}

@Directive({
  selector: '[trackedPopoverTrigger]',
  host: { '[attr.data-tracked]': "part.attr('data-tracked')" },
})
class TrackedPopoverTrigger extends PopoverTrigger {}

@Directive({
  selector: '[trackedPopoverCount]',
  host: {
    '[attr.data-slot]': "part.attr('data-slot')",
    '[attr.data-count]': "part.attr('data-count')",
  },
})
class TrackedPopoverCount {
  protected readonly part = injectPart(trackedPopover, 'count', this)
}

let onClick: ((event: unknown) => void) | undefined

@Component({
  selector: 'app-root',
  imports: [Popover, TrackedPopoverRoot, TrackedPopoverTrigger, TrackedPopoverCount],
  template: `
    <ng-container trackedPopoverRoot>
      <button trackedPopoverTrigger (click)="click($event)">Open</button>
      <span trackedPopoverCount></span>
      <ng-template hamurPopoverPortal>
        <div hamurPopoverPositioner>
          <div hamurPopoverPopup>Content</div>
        </div>
      </ng-template>
    </ng-container>
  `,
})
class TrackedPopoverApp {
  click(event: Event) {
    onClick?.(event)
  }
}

@Component({
  selector: 'switch-app',
  imports: [Switch],
  template: `<span hamurSwitchRoot><span hamurSwitchThumb></span></span>`,
})
class SwitchApp {}

async function mount(component: Parameters<typeof render>[0]) {
  const result = await render(component)
  return {
    container: result.container,
    async act(fn: () => void) {
      fn()
      await result.flush()
    },
    unmount: () => result.unmount(),
  }
}

defineExtendSuite('Angular', {
  popover(click) {
    onClick = click
    return mount(TrackedPopoverApp)
  },
  async popoverServerHtml() {
    onClick = undefined
    return (await serverRender(TrackedPopoverApp)).html
  },
  switch: () => mount(SwitchApp),
})
