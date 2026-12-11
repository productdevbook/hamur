import { Component } from '@angular/core'
import { Button } from '@hamur/ui/angular/button/button'
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemMedia,
  ItemTitle,
} from '@hamur/ui/angular/item/item'

@Component({
  selector: 'ui-item-demo',
  imports: [Button, Item, ItemActions, ItemContent, ItemDescription, ItemMedia, ItemTitle],
  template: `
    <div class="flex w-full max-w-md flex-col gap-6">
      <div uiItem variant="outline">
        <div uiItemContent>
          <div uiItemTitle>Basic Item</div>
          <p uiItemDescription>A simple item with title and description.</p>
        </div>
        <div uiItemActions>
          <button uiButton variant="outline" size="sm">Action</button>
        </div>
      </div>
      <a uiItem variant="outline" size="sm" href="#">
        <div uiItemMedia>
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
            class="size-5"
          >
            <path
              d="M3.85 8.62a4 4 0 0 1 4.78-4.77 4 4 0 0 1 6.74 0 4 4 0 0 1 4.78 4.78 4 4 0 0 1 0 6.74 4 4 0 0 1-4.77 4.78 4 4 0 0 1-6.75 0 4 4 0 0 1-4.78-4.77 4 4 0 0 1 0-6.76Z"
            />
            <path d="m9 12 2 2 4-4" />
          </svg>
        </div>
        <div uiItemContent>
          <div uiItemTitle>Your profile has been verified.</div>
        </div>
        <div uiItemActions>
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
            class="size-4"
          >
            <path d="m9 18 6-6-6-6" />
          </svg>
        </div>
      </a>
    </div>
  `,
})
export default class Example {}
