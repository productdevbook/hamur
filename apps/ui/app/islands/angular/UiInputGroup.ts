import { Component } from '@angular/core'
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
  InputGroupText,
  InputGroupTextarea,
} from '@hamur/ui/angular/input-group/input-group'
import { Separator } from '@hamur/ui/angular/separator/separator'

@Component({
  selector: 'ui-input-group-demo',
  imports: [
    InputGroup,
    InputGroupAddon,
    InputGroupButton,
    InputGroupInput,
    InputGroupText,
    InputGroupTextarea,
    Separator,
  ],
  template: `
    <div class="grid w-full max-w-sm gap-6">
      <div uiInputGroup>
        <input uiInputGroupInput placeholder="Search..." aria-label="Search" />
        <div uiInputGroupAddon>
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
            <circle cx="11" cy="11" r="8" />
            <path d="m21 21-4.3-4.3" />
          </svg>
        </div>
        <div uiInputGroupAddon align="inline-end">12 results</div>
      </div>
      <div uiInputGroup>
        <input uiInputGroupInput placeholder="example.com" class="pl-1!" aria-label="Website" />
        <div uiInputGroupAddon>
          <span uiInputGroupText>https://</span>
        </div>
        <div uiInputGroupAddon align="inline-end">
          <button uiInputGroupButton class="rounded-full" size="icon-xs" aria-label="Info">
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
              <circle cx="12" cy="12" r="10" />
              <path d="M12 16v-4" />
              <path d="M12 8h.01" />
            </svg>
          </button>
        </div>
      </div>
      <div uiInputGroup>
        <textarea
          uiInputGroupTextarea
          placeholder="Ask, Search or Chat..."
          aria-label="Message"
        ></textarea>
        <div uiInputGroupAddon align="block-end">
          <button
            uiInputGroupButton
            variant="outline"
            class="rounded-full"
            size="icon-xs"
            aria-label="Add"
          >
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
              <path d="M5 12h14" />
              <path d="M12 5v14" />
            </svg>
          </button>
          <span uiInputGroupText class="ml-auto">52% used</span>
          <div uiSeparator orientation="vertical" class="h-4!"></div>
          <button
            uiInputGroupButton
            variant="default"
            class="rounded-full"
            size="icon-xs"
            aria-label="Send"
          >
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
              <path d="m5 12 7-7 7 7" />
              <path d="M12 19V5" />
            </svg>
          </button>
        </div>
      </div>
      <div uiInputGroup>
        <input uiInputGroupInput placeholder="&#64;shadcn" aria-label="Username" />
        <div uiInputGroupAddon align="inline-end">
          <div
            class="flex size-4 items-center justify-center rounded-full bg-primary text-primary-foreground"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
              class="size-3"
            >
              <path d="M20 6 9 17l-5-5" />
            </svg>
          </div>
        </div>
      </div>
    </div>
  `,
})
export default class Example {}
