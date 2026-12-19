<script setup lang="ts">
import { ref } from 'vue'
import { Radio } from '@hamur/ui-vue/radio'
import { RadioGroup } from '@hamur/ui-vue/radio-group'
import { play } from './_play'

const sizes = [
  { value: 's', label: 'Small', disabled: false },
  { value: 'm', label: 'Medium', disabled: false },
  { value: 'l', label: 'Large', disabled: false },
  { value: 'xl', label: 'Extra large (sold out)', disabled: true },
]

const submitted = ref('')
function onSubmit(event: SubmitEvent) {
  const form = event.currentTarget as HTMLFormElement
  submitted.value = [...new FormData(form)].map(([key, value]) => `${key}=${value}`).join('&')
}
</script>

<template>
  <form class="stack" @submit.prevent="onSubmit">
    <RadioGroup
      class="stack"
      aria-label="T-shirt size"
      name="size"
      default-value="m"
      v-bind="play('RadioGroup')"
    >
      <label v-for="size in sizes" :key="size.value" class="row">
        <Radio.Root
          class="radio"
          :value="size.value"
          :aria-label="size.label"
          :disabled="size.disabled"
          v-bind="play('Root')"
        >
          <Radio.Indicator class="radio-indicator" v-bind="play('Indicator')" />
        </Radio.Root>
        {{ size.label }}
      </label>
    </RadioGroup>
    <button class="button" type="submit">Order</button>
    <pre v-if="submitted" class="output">{{ submitted }}</pre>
  </form>
</template>
