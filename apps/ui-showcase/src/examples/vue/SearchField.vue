<script setup lang="ts">
import { ref } from 'vue'
import { Field } from '@hamur/ui-vue/field'
import { SearchField } from '@hamur/ui-vue/search-field'
import { play } from '../play'

const searched = ref<string | null>(null)
</script>

<template>
  <div class="stack">
    <Field.Root class="field">
      <Field.Label>Search the docs</Field.Label>
      <SearchField.Root
        class="search-field"
        default-value="dialog"
        v-bind="play('Root')"
        @search="(value: string) => (searched = value)"
      >
        <SearchField.Icon class="search-field-icon" v-bind="play('Icon')">
          <svg class="search-field-svg" viewBox="0 0 16 16">
            <circle cx="7" cy="7" r="4.5" />
            <path d="m10.5 10.5 3 3" />
          </svg>
        </SearchField.Icon>
        <SearchField.Input
          class="input search-field-input"
          placeholder="Components, hooks, guides"
          v-bind="play('Input')"
        />
        <SearchField.Clear class="search-field-clear" v-bind="play('Clear')">
          <svg class="search-field-svg" viewBox="0 0 16 16">
            <path d="M4 4l8 8M12 4l-8 8" />
          </svg>
        </SearchField.Clear>
      </SearchField.Root>
      <Field.Description class="muted">Enter searches; Escape clears.</Field.Description>
    </Field.Root>
    <p class="muted">
      {{ searched === null ? 'No search yet' : `Last search: ${searched || '(empty)'}` }}
    </p>
  </div>
</template>
