<script setup lang="ts">
import { ref } from 'vue'
import { Collapsible } from '@hamur/ui-vue/collapsible'
import { Log } from '@hamur/ui-vue/log'

const install = Array.from({ length: 16 }, (_, index) => `Downloaded package ${index + 1} of 16`)
const count = ref(12)
</script>

<template>
  <div class="stack">
    <Log.Root class="log-box" announce="count">
      <Log.Viewport class="log-viewport log-mono" aria-label="Job output">
        <Log.Content>
          <Collapsible.Root default-open>
            <Collapsible.Trigger class="log-group">Install</Collapsible.Trigger>
            <Collapsible.Panel hidden-until-found>
              <Log.Item v-for="line in install" :key="line" class="log-line">{{ line }}</Log.Item>
            </Collapsible.Panel>
          </Collapsible.Root>
          <Collapsible.Root default-open>
            <Collapsible.Trigger class="log-group">Test</Collapsible.Trigger>
            <Collapsible.Panel hidden-until-found>
              <Log.Item v-for="index in count" :key="index" class="log-line">
                Test {{ index }} of 40 passed
              </Log.Item>
            </Collapsible.Panel>
          </Collapsible.Root>
        </Log.Content>
      </Log.Viewport>
      <Log.JumpToEnd class="button log-jump" />
      <Log.Status />
    </Log.Root>
    <button type="button" class="button" @click="count += 1">Add a test line</button>
  </div>
</template>
