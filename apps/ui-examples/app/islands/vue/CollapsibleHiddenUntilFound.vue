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
        >Billing details</Collapsible.Trigger
      >
      <Collapsible.Panel class="collapsible-panel" hidden-until-found v-bind="play('Panel')">
        <p class="collapsible-note">
          Invoices are issued on the first of each month and are due within 14 days. Pay by card or
          bank transfer.
        </p>
      </Collapsible.Panel>
    </Collapsible.Root>
    <p class="muted">
      Panel is {{ open ? 'open' : 'closed' }}. Search the page for “bank transfer” and it opens.
    </p>
  </div>
</template>
