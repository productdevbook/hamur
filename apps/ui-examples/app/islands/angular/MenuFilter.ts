import { Component } from '@angular/core'
import { Menu } from '@hamur/ui-angular/menu'

@Component({
  selector: 'menu-filter-example',
  imports: [Menu],
  template: `
    <ng-container hamurMenuFilterProvider>
      <ng-container hamurMenuRoot>
        <button hamurMenuTrigger class="button">
          Actions
          <svg class="caret" width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
            <path d="M12 6H4l4 4.5z" />
          </svg>
        </button>
        <ng-template hamurMenuPortal>
          <div hamurMenuPositioner [sideOffset]="8" align="start">
            <div hamurMenuPopup class="menu menu-filter">
              <div class="menu-filter-field">
                <input
                  hamurMenuInput
                  class="menu-filter-input"
                  aria-label="Filter actions"
                  placeholder="e.g. Save"
                />
                <button hamurMenuClear class="menu-filter-clear">
                  <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor">
                    <path d="m3.5 3.5 9 9m0-9-9 9" />
                  </svg>
                </button>
              </div>
              <div hamurMenuEmpty class="menu-filter-empty">No actions found.</div>
              <div hamurMenuList class="menu-filter-list">
                <div hamurMenuGroup class="menu-filter-section">
                  <div hamurMenuGroupLabel class="menu-label">File</div>
                  @for (item of fileItems; track item) {
                    <div hamurMenuItem class="menu-item">{{ item }}</div>
                  }
                </div>
                <div hamurMenuGroup class="menu-filter-section">
                  <div hamurMenuSeparator class="menu-separator"></div>
                  <div hamurMenuGroupLabel class="menu-label">Organize</div>
                  @for (submenu of submenus; track submenu.label) {
                    @if (submenu.filter; as filter) {
                      <ng-container hamurMenuFilterProvider>
                        <ng-container hamurMenuSubmenuRoot>
                          <div hamurMenuSubmenuTrigger class="menu-item">{{ submenu.label }}</div>
                          <ng-template hamurMenuPortal>
                            <div hamurMenuPositioner [sideOffset]="offset" [alignOffset]="offset">
                              <div hamurMenuPopup class="menu menu-filter">
                                <div class="menu-filter-field">
                                  <input
                                    hamurMenuInput
                                    class="menu-filter-input"
                                    [attr.aria-label]="filter.inputLabel"
                                    [placeholder]="filter.placeholder"
                                  />
                                  <button hamurMenuClear class="menu-filter-clear">
                                    <svg
                                      width="16"
                                      height="16"
                                      viewBox="0 0 16 16"
                                      fill="none"
                                      stroke="currentColor"
                                    >
                                      <path d="m3.5 3.5 9 9m0-9-9 9" />
                                    </svg>
                                  </button>
                                </div>
                                <div hamurMenuEmpty class="menu-filter-empty">
                                  {{ filter.empty }}
                                </div>
                                <div hamurMenuList class="menu-filter-list">
                                  @for (option of submenu.options; track option) {
                                    <div hamurMenuItem class="menu-item">{{ option }}</div>
                                  }
                                </div>
                              </div>
                            </div>
                          </ng-template>
                        </ng-container>
                      </ng-container>
                    } @else {
                      <ng-container hamurMenuSubmenuRoot>
                        <div hamurMenuSubmenuTrigger class="menu-item">{{ submenu.label }}</div>
                        <ng-template hamurMenuPortal>
                          <div hamurMenuPositioner [sideOffset]="offset" [alignOffset]="offset">
                            <div hamurMenuPopup class="menu menu-filter">
                              <div hamurMenuList class="menu-filter-list">
                                @for (option of submenu.options; track option) {
                                  <div hamurMenuItem class="menu-item">{{ option }}</div>
                                }
                              </div>
                            </div>
                          </div>
                        </ng-template>
                      </ng-container>
                    }
                  }
                  <div hamurMenuItem class="menu-item">Download a copy</div>
                  <div hamurMenuItem class="menu-item">Delete</div>
                </div>
                <div hamurMenuRadioGroup class="menu-filter-section" [defaultValue]="'date'">
                  <div hamurMenuSeparator class="menu-separator"></div>
                  <div hamurMenuGroupLabel class="menu-label">Sort by</div>
                  @for (option of sortOptions; track option[0]) {
                    <div hamurMenuRadioItem class="menu-choice" [value]="option[0]">
                      <span hamurMenuRadioItemIndicator class="menu-choice-indicator">
                        <svg
                          width="16"
                          height="16"
                          viewBox="0 0 16 16"
                          fill="none"
                          stroke="currentColor"
                        >
                          <path d="m2.5 8.5 4 4 7-9" />
                        </svg>
                      </span>
                      <span class="menu-choice-text">{{ option[1] }}</span>
                    </div>
                  }
                </div>
                <div hamurMenuGroup class="menu-filter-section">
                  <div hamurMenuSeparator class="menu-separator"></div>
                  <div hamurMenuGroupLabel class="menu-label">View</div>
                  @for (label of viewItems; track label; let first = $first) {
                    <div hamurMenuCheckboxItem class="menu-choice" [defaultChecked]="first">
                      <span hamurMenuCheckboxItemIndicator class="menu-choice-indicator">
                        <svg
                          width="16"
                          height="16"
                          viewBox="0 0 16 16"
                          fill="none"
                          stroke="currentColor"
                        >
                          <path d="m2.5 8.5 4 4 7-9" />
                        </svg>
                      </span>
                      <span class="menu-choice-text">{{ label }}</span>
                    </div>
                  }
                </div>
              </div>
            </div>
          </div>
        </ng-template>
      </ng-container>
    </ng-container>
  `,
})
export default class Example {
  fileItems = ['New file', 'Open file', 'Save', 'Save as', 'Duplicate', 'Rename']
  // Move to folder and Export filter their own items; Share does not.
  submenus = [
    {
      label: 'Move to folder',
      filter: {
        inputLabel: 'Filter folders',
        placeholder: 'e.g. Projects',
        empty: 'No folders found.',
      },
      options: ['Desktop', 'Documents', 'Downloads', 'Projects', 'Archive', 'Shared', 'Trash'],
    },
    {
      label: 'Share',
      filter: null,
      options: [
        'Email',
        'Messages',
        'AirDrop',
        'Copy link',
        'Invite collaborators',
        'Publish to web',
        'Send a copy',
      ],
    },
    {
      label: 'Export',
      filter: {
        inputLabel: 'Filter export formats',
        placeholder: 'e.g. PDF',
        empty: 'No export formats found.',
      },
      options: [
        'PDF document',
        'Word document',
        'Plain text',
        'Rich text',
        'Markdown',
        'HTML page',
        'Image',
      ],
    },
  ]
  sortOptions = [
    ['date', 'Date modified'],
    ['name', 'Name'],
    ['size', 'Size'],
  ]
  viewItems = ['Show details', 'Show sidebar', 'Keep available offline']
  // The submenus sit 4px off their trigger, and line up with the parent popup's padding.
  offset = ({ side }: { side: string }) => (side === 'top' || side === 'bottom' ? 4 : -4)
}
