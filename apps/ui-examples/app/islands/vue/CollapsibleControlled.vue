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
      :open="open"
      @open-change="(next: boolean) => (open = next)"
      v-bind="play('Root')"
    >
      <Collapsible.Trigger class="button" v-bind="play('Trigger')"
        >Delivery notes</Collapsible.Trigger
      >
      <Collapsible.Panel class="collapsible-panel" v-bind="play('Panel')">
        <p class="collapsible-note">
          Leave the parcel with the neighbour at number 12 if nobody answers.
        </p>
        <button type="button" class="button" @click="open = false">Done</button>
      </Collapsible.Panel>
    </Collapsible.Root>
    <div class="row">
      <button type="button" class="button" @click="open = true">Open</button>
      <button type="button" class="button" @click="open = false">Close</button>
    </div>
    <p class="muted">Panel is {{ open ? 'open' : 'closed' }}</p>
  </div>
</template>
