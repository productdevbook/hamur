import { Component, signal } from '@angular/core'
import { Button } from '@hamur/ui/angular/button/button'

@Component({
  selector: 'ui-button-looks',
  imports: [Button],
  template: `
    <div class="grid w-full gap-4">
      <div class="overflow-x-auto p-1">
        <table class="mx-auto text-sm">
          <thead>
            <tr>
              <td></td>
              @for (look of looks; track look[0]) {
                <th scope="col" class="px-3 py-1 font-medium text-muted-foreground">
                  {{ look[0] }}
                </th>
              }
            </tr>
          </thead>
          <tbody>
            @for (size of sizes; track size) {
              <tr>
                <th scope="row" class="px-3 font-medium text-muted-foreground">{{ size }}</th>
                @for (look of looks; track look[0]) {
                  <td class="px-3 py-2 text-center">
                    <button
                      uiButton
                      [variant]="look[0]"
                      [size]="size"
                      (click)="pressed.set(look[1] + ', ' + look[0] + ', ' + size)"
                    >
                      {{ look[1] }}
                    </button>
                  </td>
                }
              </tr>
            }
            <tr>
              <th scope="row" class="px-3 font-medium text-muted-foreground">icon</th>
              @for (look of looks; track look[0]) {
                <td class="px-3 py-2 text-center">
                  <button
                    uiButton
                    [variant]="look[0]"
                    size="icon"
                    [attr.aria-label]="'Add, ' + look[0]"
                    (click)="pressed.set('Add, ' + look[0] + ', icon')"
                  >
                    <svg
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      stroke-width="2"
                      aria-hidden="true"
                    >
                      <path d="M12 5v14M5 12h14" />
                    </svg>
                  </button>
                </td>
              }
            </tr>
          </tbody>
        </table>
      </div>
      <div class="flex flex-wrap items-center justify-center gap-3">
        @for (size of icons; track size) {
          <button
            uiButton
            variant="outline"
            [size]="size"
            [attr.aria-label]="'Add, ' + size"
            (click)="pressed.set('Add, outline, ' + size)"
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              aria-hidden="true"
            >
              <path d="M12 5v14M5 12h14" />
            </svg>
          </button>
        }
        <button uiButton disabled>Disabled</button>
        <p role="status" class="min-w-52 text-sm font-medium">{{ pressed() }}</p>
      </div>
    </div>
  `,
})
export default class Example {
  readonly looks = [
    ['default', 'Send invite'],
    ['outline', 'Export'],
    ['secondary', 'Save draft'],
    ['ghost', 'Cancel'],
    ['destructive', 'Remove'],
    ['link', 'Read more'],
  ] as const
  readonly sizes = ['xs', 'sm', 'default', 'lg'] as const
  readonly icons = ['icon-xs', 'icon-sm', 'icon', 'icon-lg'] as const
  readonly pressed = signal('Nothing pressed yet')
}
