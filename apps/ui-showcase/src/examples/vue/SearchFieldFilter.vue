<script setup lang="ts">
import { computed, ref } from 'vue'
import { Field } from '@hamur/ui-vue/field'
import { SearchField } from '@hamur/ui-vue/search-field'
import { play } from '../play'

const countries = ['Argentina', 'Brazil', 'Canada', 'Denmark', 'Egypt', 'France', 'Japan', 'Kenya']

const query = ref('')
const matches = computed(() =>
  countries.filter((country) => country.toLowerCase().includes(query.value.trim().toLowerCase())),
)
</script>

<template>
  <div class="stack">
    <Field.Root class="field">
      <Field.Label>Filter countries</Field.Label>
      <SearchField.Root v-model:value="query" class="search-field" v-bind="play('Root')">
        <SearchField.Icon class="search-field-icon" v-bind="play('Icon')">
          <svg class="search-field-svg" viewBox="0 0 16 16">
            <circle cx="7" cy="7" r="4.5" />
            <path d="m10.5 10.5 3 3" />
          </svg>
        </SearchField.Icon>
        <SearchField.Input
          class="input search-field-input"
          placeholder="Type a name"
          v-bind="play('Input')"
        />
        <SearchField.Clear class="search-field-clear" v-bind="play('Clear')">
          <svg class="search-field-svg" viewBox="0 0 16 16">
            <path d="M4 4l8 8M12 4l-8 8" />
          </svg>
        </SearchField.Clear>
      </SearchField.Root>
    </Field.Root>
    <p class="muted">{{ matches.length }} of {{ countries.length }} countries</p>
    <ul class="search-field-list">
      <li v-for="country in matches" :key="country">{{ country }}</li>
    </ul>
  </div>
</template>
