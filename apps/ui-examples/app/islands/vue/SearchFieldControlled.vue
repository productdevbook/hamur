<script setup lang="ts">
import { ref } from 'vue'
import { Field } from '@hamur/ui-vue/field'
import { SearchField } from '@hamur/ui-vue/search-field'
import { play } from './_play'

const value = ref('headless')
const reason = ref<string | null>(null)
function onValueChange(next: string, details: { reason: string }) {
  value.value = next
  reason.value = details.reason
}
function reset() {
  value.value = 'headless'
  reason.value = null
}
</script>

<template>
  <div class="stack">
    <Field.Root class="field">
      <Field.Label>Search packages</Field.Label>
      <SearchField.Root
        :value="value"
        class="search-field"
        v-bind="play('Root')"
        @value-change="onValueChange"
      >
        <SearchField.Icon class="search-field-icon" v-bind="play('Icon')">
          <svg class="search-field-svg" viewBox="0 0 16 16">
            <circle cx="7" cy="7" r="4.5" />
            <path d="m10.5 10.5 3 3" />
          </svg>
        </SearchField.Icon>
        <SearchField.Input class="input search-field-input" v-bind="play('Input')" />
        <SearchField.Clear class="search-field-clear" v-bind="play('Clear')">
          <svg class="search-field-svg" viewBox="0 0 16 16">
            <path d="M4 4l8 8M12 4l-8 8" />
          </svg>
        </SearchField.Clear>
      </SearchField.Root>
    </Field.Root>
    <div class="row">
      <button class="button" type="button" @click="reset">Reset</button>
    </div>
    <p class="muted">Value: {{ value || '(empty)' }}</p>
    <p class="muted">Reason: {{ reason ?? 'set by the app' }}</p>
  </div>
</template>
