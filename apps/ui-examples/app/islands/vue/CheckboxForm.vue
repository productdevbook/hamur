<script setup lang="ts">
import { ref } from 'vue'
import { Checkbox } from '@hamur/ui-vue/checkbox'
import { play } from './_play'

const topics = [
  { value: 'releases', label: 'Product releases', checked: true },
  { value: 'security', label: 'Security advisories', checked: true },
  { value: 'events', label: 'Community events', checked: false },
]

const submitted = ref('')
function onSubmit(event: SubmitEvent) {
  const form = event.currentTarget as HTMLFormElement
  submitted.value =
    [...new FormData(form)].map(([key, value]) => `${key}=${value}`).join('&') || 'no topics'
}
</script>

<template>
  <form class="stack" @submit.prevent="onSubmit">
    <div class="checkbox-tree" role="group" aria-label="Email me about">
      <label v-for="topic in topics" :key="topic.value" class="row">
        <Checkbox.Root
          :aria-label="topic.label"
          class="checkbox"
          name="topics"
          :value="topic.value"
          :default-checked="topic.checked"
          v-bind="play('Root')"
        >
          <Checkbox.Indicator class="checkbox-indicator" v-bind="play('Indicator')"
            >✓</Checkbox.Indicator
          >
        </Checkbox.Root>
        {{ topic.label }}
      </label>
    </div>
    <button class="button" type="submit">Subscribe</button>
    <pre v-if="submitted" class="output">{{ submitted }}</pre>
  </form>
</template>
