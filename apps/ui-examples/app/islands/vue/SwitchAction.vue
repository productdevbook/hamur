<script setup lang="ts">
import { ref } from 'vue'
import { Switch } from '@hamur/ui-vue/switch'
import { play } from './_play'

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))
const status = ref('Email alerts save. SMS alerts fail, so the switch goes back.')
const error = ref('')
function started(label: string) {
  error.value = ''
  status.value = `Saving ${label}…`
}
const save = (label: string, fails: boolean) => async () => {
  await wait(700)
  if (fails) throw new Error('offline')
  status.value = `${label} saved`
}
const failed = (label: string) => () => {
  status.value = `${label} not saved`
  error.value = `Could not save ${label}. The switch is back to its last saved value.`
}
</script>

<template>
  <div class="stack">
    <label class="row">
      <Switch.Root
        aria-label="Email alerts"
        class="switch"
        :default-checked="true"
        :checked-change-action="save('Email alerts', false)"
        :on-action-error="failed('Email alerts')"
        @checked-change="started('Email alerts')"
        v-bind="play('Root')"
      >
        <Switch.Thumb class="thumb" v-bind="play('Thumb')" />
      </Switch.Root>
      Email alerts
    </label>
    <label class="row">
      <Switch.Root
        aria-label="SMS alerts"
        class="switch"
        :checked-change-action="save('SMS alerts', true)"
        :on-action-error="failed('SMS alerts')"
        @checked-change="started('SMS alerts')"
        v-bind="play('Root')"
      >
        <Switch.Thumb class="thumb" v-bind="play('Thumb')" />
      </Switch.Root>
      SMS alerts
    </label>
    <p class="muted" role="status">{{ status }}</p>
    <p v-if="error" class="error" role="alert">{{ error }}</p>
  </div>
</template>
