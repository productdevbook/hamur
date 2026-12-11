import { For } from 'solid-js'
import { Autocomplete } from '@hamur/ui-solid/autocomplete'
import { play } from './_play'

interface FuzzyItem {
  title: string
  description: string
  category: string
}

export default function AutocompleteFuzzyMatchingExample() {
  return (
    <Autocomplete.Root
      items={fuzzyItems}
      filter={fuzzyFilter}
      itemToStringValue={(item: FuzzyItem) => item.title}
      {...play('Root')}
    >
      <label class="field">
        <span class="select-label">Fuzzy search documentation</span>
        <Autocomplete.Input class="input" placeholder="e.g. React" {...play('Input')} />
      </label>
      <Autocomplete.Portal {...play('Portal')}>
        <Autocomplete.Positioner class="select-positioner" sideOffset={4} {...play('Positioner')}>
          <Autocomplete.Popup class="select-popup combobox-popup" {...play('Popup')}>
            <Autocomplete.Empty {...play('Empty')}>
              <div class="combobox-empty">
                No results found for "<Autocomplete.Value {...play('Value')} />"
              </div>
            </Autocomplete.Empty>
            <Autocomplete.List class="select-list" {...play('List')}>
              <Autocomplete.Collection {...play('Collection')}>
                {(item: FuzzyItem) => (
                  <Autocomplete.Item value={item} class="select-item plain" {...play('Item')}>
                    <Autocomplete.Value>
                      {(value: string) => (
                        <span class="combobox-person autocomplete-match">
                          <span>
                            <Highlight text={item.title} query={value} />
                          </span>
                          <span class="combobox-person-detail">
                            <span>
                              <Highlight text={item.description} query={value} />
                            </span>
                          </span>
                        </span>
                      )}
                    </Autocomplete.Value>
                  </Autocomplete.Item>
                )}
              </Autocomplete.Collection>
            </Autocomplete.List>
          </Autocomplete.Popup>
        </Autocomplete.Positioner>
      </Autocomplete.Portal>
    </Autocomplete.Root>
  )
}

function Highlight(props: { text: string; query: string }) {
  return (
    <For each={highlightParts(props.text, props.query)}>
      {(part) => (part.mark ? <mark>{part.text}</mark> : part.text)}
    </For>
  )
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
