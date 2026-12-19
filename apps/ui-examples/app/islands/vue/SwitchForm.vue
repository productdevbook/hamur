<script setup lang="ts">
import { ref } from 'vue'
import { Switch } from '@hamur/ui-vue/switch'
import { play } from './_play'

const submitted = ref('')
function onSubmit(event: SubmitEvent) {
  const form = event.currentTarget as HTMLFormElement
  submitted.value = [...new FormData(form)].map(([key, value]) => `${key}=${value}`).join('&')
}
</script>

<template>
  <form class="stack" @submit.prevent="onSubmit">
    <label class="row">
      <Switch.Root
        aria-label="Security alerts"
        class="switch"
        name="alerts"
        value="on"
        unchecked-value="off"
        :default-checked="true"
        v-bind="play('Root')"
      >
        <Switch.Thumb class="thumb" v-bind="play('Thumb')" />
      </Switch.Root>
      Security alerts
    </label>
    <label class="row">
      <Switch.Root
        aria-label="Weekly digest"
        class="switch"
        name="digest"
        value="weekly"
        v-bind="play('Root')"
      >
        <Switch.Thumb class="thumb" v-bind="play('Thumb')" />
      </Switch.Root>
      Weekly digest
    </label>
    <button class="button" type="submit">Save</button>
    <pre v-if="submitted" class="output">{{ submitted }}</pre>
  </form>
</template>
