import { Component } from '@angular/core'
import { Tooltip } from '@hamur/ui-angular/tooltip'
import { TruncatedText } from '@hamur/ui-angular/truncated-text'

const FILES = [
  { name: 'Quarterly revenue report, northern region.pdf', key: 'upload_51Hq2eZvKYlo2C8aN4fXb7Qd' },
  { name: 'Onboarding checklist for new warehouse staff.docx', key: 'upload_9TmR4pLw0aXyB6uKe3NsVg1c' },
  { name: 'Logo.svg', key: 'upload_2JdF8hMq5rTzW7nCx1PbLk4y' },
]

@Component({
  selector: 'truncated-text-table-example',
  imports: [Tooltip, TruncatedText],
  template: `
    <div hamurTooltipProvider>
      <table class="truncated-text-table">
        <thead>
          <tr>
            <th scope="col">File</th>
            <th scope="col">Key</th>
          </tr>
        </thead>
        <tbody>
          @for (file of files; track file.key) {
            <tr>
              <td>
                <a class="truncated-text-link" href="#truncated-text-table">
                  <ng-container hamurTruncatedTextRoot>
                    <span hamurTruncatedTextText [text]="file.name"></span>
                    <ng-template hamurTruncatedTextPortal>
                      <div hamurTruncatedTextPositioner [sideOffset]="8">
                        <div hamurTruncatedTextPopup class="truncated-text-popup"></div>
                      </div>
                    </ng-template>
                  </ng-container>
                </a>
              </td>
              <td>
                <ng-container hamurTruncatedTextRoot truncate="middle" [endLength]="4">
                  <span hamurTruncatedTextText class="truncated-text-line" [text]="file.key"></span>
                  <ng-template hamurTruncatedTextPortal>
                    <div hamurTruncatedTextPositioner [sideOffset]="8">
                      <div hamurTruncatedTextPopup class="truncated-text-popup"></div>
                    </div>
                  </ng-template>
                </ng-container>
              </td>
            </tr>
          }
        </tbody>
      </table>
    </div>
  `,
})
export default class Example {
  protected readonly files = FILES
}
