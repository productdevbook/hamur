import { Component, signal } from '@angular/core'
import { Autocomplete } from '@hamur/ui-angular/autocomplete'

interface FuzzyItem {
  title: string
  description: string
  category: string
}

// Angular's `Autocomplete.Value` renders text only, so the items read the query the root reports.
@Component({
  selector: 'autocomplete-fuzzy-matching-example',
  imports: [Autocomplete],
  template: `
    <ng-container
      hamurAutocompleteRoot
      [items]="fuzzyItems"
      [filter]="fuzzyFilter"
      [itemToStringValue]="itemToStringValue"
      (valueChange)="query.set($event.value)"
    >
      <label class="field">
        <span class="select-label">Fuzzy search documentation</span>
        <input hamurAutocompleteInput class="input" placeholder="e.g. React" />
      </label>
      <ng-template hamurAutocompletePortal>
        <div hamurAutocompletePositioner class="select-positioner" [sideOffset]="4">
          <div hamurAutocompletePopup class="select-popup combobox-popup">
            <div hamurAutocompleteEmpty>
              <div class="combobox-empty">
                No results found for "<span hamurAutocompleteValue></span>"
              </div>
            </div>
            <div hamurAutocompleteList class="select-list">
              <ng-template hamurAutocompleteCollection let-item>
                <div hamurAutocompleteItem [value]="item" class="select-item plain">
                  <span class="combobox-person autocomplete-match">
                    <span>
                      @for (part of highlightParts(item.title, query()); track $index) {
                        @if (part.mark) {
                          <mark>{{ part.text }}</mark>
                        } @else {
                          {{ part.text }}
                        }
                      }
                    </span>
                    <span class="combobox-person-detail">
                      <span>
                        @for (part of highlightParts(item.description, query()); track $index) {
                          @if (part.mark) {
                            <mark>{{ part.text }}</mark>
                          } @else {
                            {{ part.text }}
                          }
                        }
                      </span>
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
  fuzzyItems = fuzzyItems
  fuzzyFilter = fuzzyFilter
  highlightParts = highlightParts
  query = signal('')
  itemToStringValue = (item: FuzzyItem) => item.title
}

// Upstream ranks with match-sorter; this matches the same way without it: an item matches when
// the letters of the query appear in order in its title, description or category.
function fuzzyMatch(text: string, query: string): boolean {
  const haystack = text.toLowerCase()
  let at = 0
  for (const char of query.toLowerCase()) {
    at = haystack.indexOf(char, at)
    if (at === -1) return false
    at += 1
  }
  return true
}

function fuzzyFilter(item: FuzzyItem, query: string): boolean {
  if (!query) {
    return true
  }
  return [item.title, item.description, item.category].some((text) => fuzzyMatch(text, query))
}

// The text split around each run of the query, the matches marked.
function highlightParts(text: string, query: string): { text: string; mark: boolean }[] {
  const trimmed = query.trim()
  if (!trimmed) {
    return [{ text, mark: false }]
  }
  const limited = trimmed.slice(0, 100)
  const escaped = limited.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const regex = new RegExp(`(${escaped})`, 'gi')
  return text
    .split(regex)
    .filter((part) => part !== '')
    .map((part) => ({ text: part, mark: part.toLowerCase() === limited.toLowerCase() }))
}

const fuzzyItems: FuzzyItem[] = [
  {
    title: 'React Hooks Guide',
    description: 'Learn how to use React Hooks like useState, useEffect, and custom hooks',
    category: 'React',
  },
  {
    title: 'JavaScript Array Methods',
    description: 'Master array methods like map, filter, reduce, and forEach in JavaScript',
    category: 'JavaScript',
  },
  {
    title: 'CSS Flexbox Layout',
    description: 'Complete guide to CSS Flexbox for responsive web design',
    category: 'CSS',
  },
  {
    title: 'TypeScript Interfaces',
    description: 'Understanding TypeScript interfaces and type definitions',
    category: 'TypeScript',
  },
  {
    title: 'React Performance Optimization',
    description: 'Tips and techniques for optimizing React application performance',
    category: 'React',
  },
  {
    title: 'HTML Semantic Elements',
    description: 'Using semantic HTML elements for better accessibility and SEO',
    category: 'HTML',
  },
  {
    title: 'Node.js Express Server',
    description: 'Building RESTful APIs with Node.js and Express framework',
    category: 'Node.js',
  },
  {
    title: 'Vue Composition API',
    description: 'Modern Vue.js development using the Composition API',
    category: 'Vue.js',
  },
  {
    title: 'Angular Components',
    description: 'Creating reusable Angular components with TypeScript',
    category: 'Angular',
  },
  {
    title: 'Python Django Framework',
    description: 'Web development with Python Django framework',
    category: 'Python',
  },
  {
    title: 'CSS Grid Layout',
    description: 'Advanced CSS Grid techniques for complex layouts',
    category: 'CSS',
  },
  {
    title: 'React Testing Library',
    description: 'Testing React components with React Testing Library',
    category: 'React',
  },
  {
    title: 'MongoDB Queries',
    description: 'Advanced MongoDB queries and aggregation pipelines',
    category: 'Database',
  },
  {
    title: 'Webpack Configuration',
    description: 'Optimizing webpack configuration for production builds',
    category: 'Build Tools',
  },
  {
    title: 'SASS/SCSS Guide',
    description: 'Writing maintainable CSS with SASS and SCSS',
    category: 'CSS',
  },
]
