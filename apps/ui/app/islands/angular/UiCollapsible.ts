import { Component, signal } from '@angular/core'
import { Button } from '@hamur/ui/angular/button/button'
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@hamur/ui/angular/collapsible/collapsible'

@Component({
  selector: 'ui-collapsible-demo',
  imports: [Button, Collapsible, CollapsibleContent, CollapsibleTrigger],
  template: `
    <div
      uiCollapsible
      [open]="isOpen()"
      (openChange)="isOpen.set($event.open)"
      class="flex w-[350px] max-w-full flex-col gap-2"
    >
      <div class="flex items-center justify-between gap-4 px-4">
        <h4 class="text-sm font-semibold">&#64;peduarte starred 3 repositories</h4>
        <button uiCollapsibleTrigger uiButton variant="ghost" size="icon" class="size-8">
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <path d="m7 15 5 5 5-5" />
            <path d="m7 9 5-5 5 5" />
          </svg>
          <span class="sr-only">Toggle</span>
        </button>
      </div>
      <div class="rounded-md border px-4 py-2 font-mono text-sm">&#64;radix-ui/primitives</div>
      <div uiCollapsibleContent class="flex flex-col gap-2">
        <div class="rounded-md border px-4 py-2 font-mono text-sm">&#64;radix-ui/colors</div>
        <div class="rounded-md border px-4 py-2 font-mono text-sm">&#64;stitches/react</div>
      </div>
    </div>
  `,
})
export default class Example {
  readonly isOpen = signal(false)
}
