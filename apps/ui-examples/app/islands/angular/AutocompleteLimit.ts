import { Component, computed, signal } from '@angular/core'
import { Autocomplete } from '@hamur/ui-angular/autocomplete'
import { useComboboxFilter } from '@hamur/ui-angular/combobox'

interface Tag {
  id: string
  value: string
}

const limit = 8

@Component({
  selector: 'autocomplete-limit-example',
  imports: [Autocomplete],
  template: `
    <ng-container
      hamurAutocompleteRoot
      [items]="tags"
      [value]="value()"
      (valueChange)="value.set($event.value)"
      [limit]="limit"
    >
      <label class="field">
        <span class="select-label">Limit results to 8</span>
        <input hamurAutocompleteInput class="input" placeholder="e.g. component" />
      </label>
      <ng-template hamurAutocompletePortal>
        <div hamurAutocompletePositioner class="select-positioner" [sideOffset]="4">
          <div hamurAutocompletePopup class="select-popup combobox-popup">
            <div hamurAutocompleteEmpty>
              <div class="combobox-empty">No results found for "{{ value() }}"</div>
            </div>
            <div hamurAutocompleteList class="select-list">
              <ng-template hamurAutocompleteCollection let-tag>
                <div hamurAutocompleteItem [value]="tag" class="select-item plain">
                  {{ tag.value }}
                </div>
              </ng-template>
            </div>
            <div hamurAutocompleteStatus>
              @if (moreCount() > 0) {
                <div class="combobox-status">
                  Hiding {{ moreCount() }} results (type a more specific query to narrow results)
                </div>
              }
            </div>
          </div>
        </div>
      </ng-template>
    </ng-container>
  `,
})
export default class Example {
  readonly limit = limit
  value = signal('')
  private contains = useComboboxFilter({ sensitivity: 'base' }).contains

  tags: Tag[] = [
    { id: 't1', value: 'feature' },
    { id: 't2', value: 'fix' },
    { id: 't3', value: 'bug' },
    { id: 't4', value: 'docs' },
    { id: 't5', value: 'internal' },
    { id: 't6', value: 'mobile' },
    { id: 't7', value: 'frontend' },
    { id: 't8', value: 'backend' },
    { id: 't9', value: 'performance' },
    { id: 't10', value: 'accessibility' },
    { id: 't11', value: 'design' },
    { id: 't12', value: 'research' },
    { id: 't13', value: 'testing' },
    { id: 't14', value: 'infrastructure' },
    { id: 't15', value: 'documentation' },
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

  totalMatches = computed(() => {
    const trimmed = this.value().trim()
    if (!trimmed) {
      return this.tags.length
    }
    return this.tags.filter((t) => this.contains(t.value, trimmed)).length
  })

  moreCount = computed(() => Math.max(0, this.totalMatches() - limit))
}
