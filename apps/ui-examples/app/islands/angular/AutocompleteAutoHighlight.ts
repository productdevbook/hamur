import { Component } from '@angular/core'
import { Autocomplete } from '@hamur/ui-angular/autocomplete'

interface Tag {
  id: string
  value: string
}

@Component({
  selector: 'autocomplete-auto-highlight-example',
  imports: [Autocomplete],
  template: `
    <ng-container hamurAutocompleteRoot [items]="tags" autoHighlight>
      <label class="field">
        <span class="select-label">Auto highlight on type</span>
        <input hamurAutocompleteInput class="input" placeholder="e.g. feature" />
      </label>
      <ng-template hamurAutocompletePortal>
        <div hamurAutocompletePositioner class="select-positioner" [sideOffset]="4">
          <div hamurAutocompletePopup class="select-popup combobox-popup">
            <div hamurAutocompleteEmpty>
              <div class="combobox-empty">No tags found.</div>
            </div>
            <div hamurAutocompleteList class="select-list">
              <ng-template hamurAutocompleteCollection let-tag>
                <div hamurAutocompleteItem [value]="tag" class="select-item plain">
                  {{ tag.value }}
                </div>
              </ng-template>
            </div>
          </div>
        </div>
      </ng-template>
    </ng-container>
  `,
})
export default class Example {
  tags: Tag[] = [
    { id: 't1', value: 'feature' },
    { id: 't2', value: 'fix' },
    { id: 't3', value: 'bug' },
    { id: 't4', value: 'docs' },
    { id: 't5', value: 'internal' },
    { id: 't6', value: 'mobile' },
    { id: 'c-accordion', value: 'component: accordion' },
    { id: 'c-alert-dialog', value: 'component: alert dialog' },
    { id: 'c-autocomplete', value: 'component: autocomplete' },
    { id: 'c-avatar', value: 'component: avatar' },
    { id: 'c-checkbox', value: 'component: checkbox' },
    { id: 'c-checkbox-group', value: 'component: checkbox group' },
    { id: 'c-collapsible', value: 'component: collapsible' },
    { id: 'c-combobox', value: 'component: combobox' },
    { id: 'c-context-menu', value: 'component: context menu' },
    { id: 'c-dialog', value: 'component: dialog' },
    { id: 'c-field', value: 'component: field' },
    { id: 'c-fieldset', value: 'component: fieldset' },
    { id: 'c-filterable-menu', value: 'component: filterable menu' },
    { id: 'c-form', value: 'component: form' },
    { id: 'c-input', value: 'component: input' },
    { id: 'c-menu', value: 'component: menu' },
    { id: 'c-menubar', value: 'component: menubar' },
    { id: 'c-meter', value: 'component: meter' },
    { id: 'c-navigation-menu', value: 'component: navigation menu' },
    { id: 'c-number-field', value: 'component: number field' },
    { id: 'c-popover', value: 'component: popover' },
    { id: 'c-preview-card', value: 'component: preview card' },
    { id: 'c-progress', value: 'component: progress' },
    { id: 'c-radio', value: 'component: radio' },
    { id: 'c-scroll-area', value: 'component: scroll area' },
    { id: 'c-select', value: 'component: select' },
    { id: 'c-separator', value: 'component: separator' },
    { id: 'c-slider', value: 'component: slider' },
    { id: 'c-switch', value: 'component: switch' },
    { id: 'c-tabs', value: 'component: tabs' },
    { id: 'c-toast', value: 'component: toast' },
    { id: 'c-toggle', value: 'component: toggle' },
    { id: 'c-toggle-group', value: 'component: toggle group' },
    { id: 'c-toolbar', value: 'component: toolbar' },
    { id: 'c-tooltip', value: 'component: tooltip' },
  ]
}
