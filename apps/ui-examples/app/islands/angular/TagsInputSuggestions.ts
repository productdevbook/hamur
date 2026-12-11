import { Component, computed, signal } from '@angular/core'
import { Autocomplete } from '@hamur/ui-angular/autocomplete'
import { TagsInput } from '@hamur/ui-angular/tags-input'

const frameworks = ['angular', 'astro', 'next', 'nuxt', 'qwik', 'react', 'solid', 'svelte', 'vue']

// Upstream renders the Input as Autocomplete.Input rendering TagsInput.Input; a directive cannot
// replace its host, so both directives sit on one input.
@Component({
  selector: 'tags-input-suggestions-example',
  imports: [Autocomplete, TagsInput],
  template: `
    <div
      hamurTagsInputRoot
      class="tags-input"
      [value]="tags()"
      [inputValue]="typed()"
      [actionsRef]="actionsRef"
      (valueChange)="tags.set($event.value)"
      (inputValueChange)="typed.set($event.value)"
    >
      <div hamurTagsInputList class="tags-input-list" aria-label="Frameworks">
        @for (tag of tags(); track tag) {
          <div hamurTagsInputTag [value]="tag" class="tags-input-tag">
            <div hamurTagsInputTagContent class="tags-input-chip">
              <span hamurTagsInputTagText class="tags-input-text"></span>
              <button hamurTagsInputTagRemove class="tags-input-remove">
                <svg class="tags-input-icon" viewBox="0 0 16 16" aria-hidden="true">
                  <path d="M4 4l8 8M12 4l-8 8" />
                </svg>
              </button>
            </div>
          </div>
        }
      </div>
      <ng-container
        hamurAutocompleteRoot
        [items]="suggestions()"
        [value]="typed()"
        (valueChange)="onTyped($event)"
      >
        <input
          hamurAutocompleteInput
          hamurTagsInputInput
          class="tags-input-input"
          aria-label="Add a framework"
          placeholder="Add a framework"
        />
        <ng-template hamurAutocompletePortal>
          <div hamurAutocompletePositioner class="select-positioner" [sideOffset]="6">
            <div hamurAutocompletePopup class="select-popup combobox-popup">
              <div hamurAutocompleteEmpty class="combobox-empty">No framework found.</div>
              <div hamurAutocompleteList class="select-list">
                <ng-template hamurAutocompleteCollection let-framework>
                  <div hamurAutocompleteItem [value]="framework" class="select-item plain">
                    {{ framework }}
                  </div>
                </ng-template>
              </div>
            </div>
          </div>
        </ng-template>
      </ng-container>
    </div>
  `,
})
export default class Example {
  actionsRef: { current: { add(text: string): boolean } | null } = { current: null }
  tags = signal(['react'])
  typed = signal('')
  suggestions = computed(() => frameworks.filter((framework) => !this.tags().includes(framework)))

  onTyped(event: { value: string; details: { reason: string } }) {
    if (event.details.reason === 'item-press') {
      this.actionsRef.current?.add(event.value)
      this.typed.set('')
    } else {
      this.typed.set(event.value)
    }
  }
}
