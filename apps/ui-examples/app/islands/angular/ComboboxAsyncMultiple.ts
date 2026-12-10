import { Component, computed, signal } from '@angular/core'
import { Combobox, useComboboxFilter } from '@hamur/ui-angular/combobox'

interface DirectoryUser {
  id: string
  name: string
  username: string
  email: string
  title: string
}

// Angular's `Combobox.Value` renders text only, so the chips read the value the root reports.
@Component({
  selector: 'combobox-async-multiple-example',
  imports: [Combobox],
  template: `
    <ng-container
      hamurComboboxRoot
      [items]="items()"
      [itemToStringLabel]="itemToStringLabel"
      [isItemEqualToValue]="isItemEqualToValue"
      multiple
      [filter]="null"
      [value]="selectedValues()"
      (openChangeComplete)="onOpenChangeComplete($event)"
      (valueChange)="onValueChange($event.value)"
      (inputValueChange)="onInputValueChange($event.value, $event.details.reason)"
    >
      <div class="field">
        <label class="select-label" for="combobox-async-multiple">Assign reviewers</label>
        <div hamurComboboxInputGroup class="combobox combobox-chips-group">
          <div
            hamurComboboxChips
            class="combobox-chips"
            [attr.aria-label]="selectedValues().length > 0 ? 'Selected reviewers' : null"
          >
            @for (user of selectedValues(); track user.id) {
              <div
                hamurComboboxChip
                class="combobox-chip"
                [attr.aria-label]="user.name"
                aria-description="Press Backspace or Delete to remove"
              >
                {{ user.name }}
                <button
                  hamurComboboxChipRemove
                  class="combobox-chip-remove"
                  [attr.aria-label]="'Remove ' + user.name"
                >
                  ×
                </button>
              </div>
            }
            <input
              hamurComboboxInput
              id="combobox-async-multiple"
              class="combobox-input"
              [placeholder]="selectedValues().length > 0 ? '' : 'e.g. Michael'"
              [attr.aria-description]="
                selectedValues().length > 0
                  ? selectedValues().length +
                    ' selected. From the start of the input, press Left Arrow to focus the selected items'
                  : null
              "
            />
          </div>
        </div>
      </div>
      <ng-template hamurComboboxPortal>
        <div hamurComboboxPositioner class="select-positioner" [sideOffset]="4">
          <div
            hamurComboboxPopup
            class="select-popup combobox-popup"
            [attr.aria-busy]="isPending() || null"
          >
            <div hamurComboboxStatus>
              @if (status(); as text) {
                <div class="combobox-status">
                  @if (text === 'pending') {
                    <span class="combobox-spinner" aria-hidden="true"></span>
                    Searching…
                  } @else {
                    {{ text }}
                  }
                </div>
              }
            </div>
            <div hamurComboboxEmpty>
              @if (emptyMessage(); as message) {
                <div class="combobox-empty">{{ message }}</div>
              }
            </div>
            <div hamurComboboxList class="select-list">
              <ng-template hamurComboboxCollection let-user>
                <div hamurComboboxItem [value]="user" class="select-item">
                  <span hamurComboboxItemIndicator class="select-item-indicator">✓</span>
                  <span class="select-item-text combobox-person">
                    <span>{{ user.name }}</span>
                    <span class="combobox-person-detail">{{ user.email }}</span>
                    <span class="combobox-person-detail">
                      <span>&#64;{{ user.username }}</span>
                      <span>{{ user.title }}</span>
                    </span>
                  </span>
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
  searchResults = signal<DirectoryUser[]>([])
  selectedValues = signal<DirectoryUser[]>([])
  searchValue = signal('')
  error = signal<string | null>(null)
  blockStartStatus = signal(false)
  isPending = signal(false)

  private contains = useComboboxFilter().contains
  private abortController: AbortController | null = null

  trimmedSearchValue = computed(() => this.searchValue().trim())

  // The selected people stay items so their chips keep a label.
  items = computed(() => {
    const results = this.searchResults()
    const merged = [...results]
    this.selectedValues().forEach((user) => {
      if (!results.some((result) => result.id === user.id)) {
        merged.push(user)
      }
    })
    return merged
  })

  status = computed(() => {
    if (this.isPending()) return 'pending'
    if (this.error()) return this.error()
    if (this.trimmedSearchValue() === '' && !this.blockStartStatus()) {
      return this.selectedValues().length > 0 ? null : 'Start typing to search people…'
    }
    if (this.searchResults().length === 0 && !this.blockStartStatus()) {
      return `No matches for "${this.trimmedSearchValue()}".`
    }
    return null
  })

  emptyMessage = computed(() =>
    this.trimmedSearchValue() === '' ||
    this.isPending() ||
    this.searchResults().length > 0 ||
    this.error()
      ? null
      : 'Try a different search term.',
  )

  itemToStringLabel = (user: DirectoryUser) => user.name
  isItemEqualToValue = (item: DirectoryUser, value: DirectoryUser) => item.id === value.id

  onOpenChangeComplete(open: boolean) {
    if (!open) {
      this.searchResults.set(this.selectedValues())
      this.blockStartStatus.set(false)
    }
  }

  onValueChange(next: DirectoryUser[]) {
    this.selectedValues.set(next)
    this.searchValue.set('')
    this.error.set(null)
    if (next.length === 0) {
      this.searchResults.set([])
      this.blockStartStatus.set(false)
    } else {
      this.blockStartStatus.set(true)
    }
  }

  async onInputValueChange(input: string | number | readonly string[], reason: string) {
    const next = String(input)
    this.searchValue.set(next)

    const controller = new AbortController()
    this.abortController?.abort()
    this.abortController = controller

    if (next === '') {
      this.searchResults.set(this.selectedValues())
      this.error.set(null)
      this.blockStartStatus.set(false)
      this.isPending.set(false)
      return
    }

    if (reason === 'item-press') {
      return
    }

    this.isPending.set(true)
    this.error.set(null)
    const result = await searchUsers(next, (item, query) => this.contains(item, query))
    if (controller.signal.aborted) {
      return
    }
    this.searchResults.set(result.users)
    this.error.set(result.error)
    this.isPending.set(false)
  }
}

async function searchUsers(
  query: string,
  filter: (item: string, query: string) => boolean,
): Promise<{ users: DirectoryUser[]; error: string | null }> {
  // A pretend network delay.
  await new Promise((resolve) => {
    setTimeout(resolve, Math.random() * 500 + 100)
  })
  // A pretend network error, 1% of the time or for this query.
  if (Math.random() < 0.01 || query === 'will_error') {
    return { users: [], error: 'Failed to fetch people. Please try again.' }
  }
  const users = allUsers.filter(
    (user) =>
      filter(user.name, query) ||
      filter(user.username, query) ||
      filter(user.email, query) ||
      filter(user.title, query),
  )
  return { users, error: null }
}

const allUsers: DirectoryUser[] = [
  {
    id: 'leslie-alexander',
    name: 'Leslie Alexander',
    username: 'leslie',
    email: 'leslie.alexander@example.com',
    title: 'Product Manager',
  },
  {
    id: 'kathryn-murphy',
    name: 'Kathryn Murphy',
    username: 'kathryn',
    email: 'kathryn.murphy@example.com',
    title: 'Marketing Lead',
  },
  {
    id: 'courtney-henry',
    name: 'Courtney Henry',
    username: 'courtney',
    email: 'courtney.henry@example.com',
    title: 'Design Systems',
  },
  {
    id: 'michael-foster',
    name: 'Michael Foster',
    username: 'michael',
    email: 'michael.foster@example.com',
    title: 'Engineering Manager',
  },
  {
    id: 'lindsay-walton',
    name: 'Lindsay Walton',
    username: 'lindsay',
    email: 'lindsay.walton@example.com',
    title: 'Product Designer',
  },
  {
    id: 'tom-cook',
    name: 'Tom Cook',
    username: 'tom',
    email: 'tom.cook@example.com',
    title: 'Frontend Engineer',
  },
  {
    id: 'whitney-francis',
    name: 'Whitney Francis',
    username: 'whitney',
    email: 'whitney.francis@example.com',
    title: 'Customer Success',
  },
  {
    id: 'jacob-jones',
    name: 'Jacob Jones',
    username: 'jacob',
    email: 'jacob.jones@example.com',
    title: 'Security Engineer',
  },
  {
    id: 'arlene-mccoy',
    name: 'Arlene McCoy',
    username: 'arlene',
    email: 'arlene.mccoy@example.com',
    title: 'Data Analyst',
  },
  {
    id: 'marvin-mckinney',
    name: 'Marvin McKinney',
    username: 'marvin',
    email: 'marvin.mckinney@example.com',
    title: 'QA Specialist',
  },
  {
    id: 'eleanor-pena',
    name: 'Eleanor Pena',
    username: 'eleanor',
    email: 'eleanor.pena@example.com',
    title: 'Operations',
  },
  {
    id: 'jerome-bell',
    name: 'Jerome Bell',
    username: 'jerome',
    email: 'jerome.bell@example.com',
    title: 'DevOps Engineer',
  },
]
