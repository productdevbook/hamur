import { Component } from '@angular/core'
import { Select } from '@hamur/ui-angular/select'

const languages = {
  javascript: 'JavaScript',
  typescript: 'TypeScript',
  python: 'Python',
  java: 'Java',
  csharp: 'C#',
  php: 'PHP',
  cpp: 'C++',
  rust: 'Rust',
  go: 'Go',
  swift: 'Swift',
}

type Language = keyof typeof languages

function renderValue(value: Language[]) {
  if (value.length === 0) {
    return 'Select languages'
  }
  const firstLanguage = languages[value[0]]
  const additionalLanguages = value.length > 1 ? ` (+${value.length - 1} more)` : ''
  return firstLanguage + additionalLanguages
}

@Component({
  selector: 'select-multiple-example',
  imports: [Select],
  template: `
    <ng-container hamurSelectRoot multiple [defaultValue]="defaultValue">
      <div class="field">
        <div hamurSelectLabel class="select-label">Languages</div>
        <button hamurSelectTrigger class="select">
          <span hamurSelectValue class="select-value" [children]="renderValue"></span>
          <span hamurSelectIcon class="select-icon"></span>
        </button>
      </div>
      <ng-template hamurSelectPortal>
        <div
          hamurSelectPositioner
          class="select-positioner"
          [sideOffset]="6"
          [alignItemWithTrigger]="false"
        >
          <div hamurSelectPopup class="select-popup select-list">
            @for (value of values; track value) {
              <div hamurSelectItem [value]="value" class="select-item">
                <span hamurSelectItemIndicator class="select-item-indicator">✓</span>
                <div hamurSelectItemText class="select-item-text">{{ languages[value] }}</div>
              </div>
            }
          </div>
        </div>
      </ng-template>
    </ng-container>
  `,
})
export default class Example {
  languages = languages
  values = Object.keys(languages) as Language[]
  defaultValue: Language[] = ['javascript', 'typescript']
  renderValue = renderValue
}
