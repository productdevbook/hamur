<script setup lang="ts">
import { Autocomplete } from '@hamur/ui-vue/autocomplete'
import { play } from './_play'

interface FuzzyItem {
  title: string
  description: string
  category: string
}

const itemToStringValue = (item: FuzzyItem) => item.title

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
</script>

<template>
  <Autocomplete.Root
    :items="fuzzyItems"
    :filter="fuzzyFilter"
    :item-to-string-value="itemToStringValue"
    v-bind="play('Root')"
  >
    <label class="field">
      <span class="select-label">Fuzzy search documentation</span>
      <Autocomplete.Input class="input" placeholder="e.g. React" v-bind="play('Input')" />
    </label>
    <Autocomplete.Portal v-bind="play('Portal')">
      <Autocomplete.Positioner
        class="select-positioner"
        :side-offset="4"
        v-bind="play('Positioner')"
      >
        <Autocomplete.Popup class="select-popup combobox-popup" v-bind="play('Popup')">
          <Autocomplete.Empty v-bind="play('Empty')">
            <div class="combobox-empty">
              No results found for "<Autocomplete.Value v-bind="play('Value')" />"
            </div>
          </Autocomplete.Empty>
          <Autocomplete.List class="select-list" v-bind="play('List')">
            <Autocomplete.Collection v-slot="item: FuzzyItem" v-bind="play('Collection')">
              <Autocomplete.Item
                :key="item.title"
                :value="item"
                class="select-item plain"
                v-bind="play('Item')"
              >
                <Autocomplete.Value v-slot="value: string">
                  <span class="combobox-person autocomplete-match">
                    <span
                      ><template
                        v-for="(part, index) in highlightParts(item.title, value)"
                        :key="index"
                        ><mark v-if="part.mark">{{ part.text }}</mark
                        ><template v-else>{{ part.text }}</template></template
                      ></span
                    >
                    <span class="combobox-person-detail">
                      <span
                        ><template
                          v-for="(part, index) in highlightParts(item.description, value)"
                          :key="index"
                          ><mark v-if="part.mark">{{ part.text }}</mark
                          ><template v-else>{{ part.text }}</template></template
                        ></span
                      >
                    </span>
                  </span>
                </Autocomplete.Value>
              </Autocomplete.Item>
            </Autocomplete.Collection>
          </Autocomplete.List>
        </Autocomplete.Popup>
      </Autocomplete.Positioner>
    </Autocomplete.Portal>
  </Autocomplete.Root>
</template>
