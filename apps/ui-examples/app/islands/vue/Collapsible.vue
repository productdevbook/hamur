<script setup lang="ts">
import { ref } from 'vue'
import { Collapsible } from '@hamur/ui-vue/collapsible'
import { play } from './_play'

const open = ref(false)
</script>

<template>
  <div class="stack">
    <Collapsible.Root
      class="collapsible"
      @open-change="(next: boolean) => (open = next)"
      v-bind="play('Root')"
    >
      <Collapsible.Trigger class="button" v-bind="play('Trigger')"
        >Recovery keys</Collapsible.Trigger
      >
      <Collapsible.Panel class="collapsible-panel" v-bind="play('Panel')">
        <ul class="keys">
          <li>alien-bean-pasta</li>
          <li>wasp-eagle-engine</li>
          <li>ping-pong-table</li>
        </ul>
      </Collapsible.Panel>
    </Collapsible.Root>
    <p class="muted">Panel is {{ open ? 'open' : 'closed' }}</p>
  </div>
</template>
