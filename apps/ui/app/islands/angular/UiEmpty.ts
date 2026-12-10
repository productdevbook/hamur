import { Component } from '@angular/core'
import { Button } from '@hamur/ui/angular/button/button'
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@hamur/ui/angular/empty/empty'

@Component({
  selector: 'ui-empty-demo',
  imports: [Button, Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle],
  template: `
    <div uiEmpty>
      <div uiEmptyHeader>
        <div uiEmptyMedia variant="icon">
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
            <path d="M10 10.5 8 13l2 2.5" />
            <path d="m14 10.5 2 2.5-2 2.5" />
            <path
              d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2z"
            />
          </svg>
        </div>
        <div uiEmptyTitle>No Projects Yet</div>
        <div uiEmptyDescription>
          You haven't created any projects yet. Get started by creating your first project.
        </div>
      </div>
      <div uiEmptyContent class="flex-row justify-center gap-2">
        <button uiButton>Create Project</button>
        <button uiButton variant="outline">Import Project</button>
      </div>
      <a
        uiButton
        variant="link"
        class="text-muted-foreground"
        size="sm"
        href="#"
        [nativeButton]="false"
      >
        Learn More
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
          <path d="M7 7h10v10" />
          <path d="M7 17 17 7" />
        </svg>
      </a>
    </div>
  `,
})
export default class Example {}
