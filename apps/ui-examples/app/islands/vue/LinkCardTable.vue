<script setup lang="ts">
import { h, ref } from 'vue'
import { LinkCard } from '@hamur/ui-vue/link-card'
import { play } from './_play'

const INVOICES = [
  { id: 'inv-1041', number: 'INV-1041', customer: 'Nordlicht Studio', amount: '€1,240.00' },
  { id: 'inv-1042', number: 'INV-1042', customer: 'Harbor Bakery', amount: '€385.50' },
  { id: 'inv-1043', number: 'INV-1043', customer: 'Atlas Cycles', amount: '€2,910.00' },
]

const row = h('tr')
const reminded = ref<string[]>([])

function toggle(id: string) {
  reminded.value = reminded.value.includes(id)
    ? reminded.value.filter((other) => other !== id)
    : [...reminded.value, id]
}
</script>

<template>
  <table class="link-card-table">
    <caption>
      Open invoices
    </caption>
    <thead>
      <tr>
        <th scope="col">Invoice</th>
        <th scope="col">Customer</th>
        <th scope="col">Amount</th>
        <th scope="col">Reminder</th>
      </tr>
    </thead>
    <tbody>
      <LinkCard.Root
        v-for="invoice in INVOICES"
        :key="invoice.id"
        class="link-card-row"
        :render="row"
        v-bind="play('Root')"
      >
        <th scope="row">
          <LinkCard.Link class="link-card-link" :href="`#${invoice.id}`" v-bind="play('Link')">
            {{ invoice.number }}
          </LinkCard.Link>
        </th>
        <td>{{ invoice.customer }}</td>
        <td class="link-card-number">{{ invoice.amount }}</td>
        <td>
          <button
            type="button"
            class="button"
            :aria-label="`Remind ${invoice.customer}`"
            :aria-pressed="reminded.includes(invoice.id)"
            @click="toggle(invoice.id)"
          >
            Remind
          </button>
        </td>
      </LinkCard.Root>
    </tbody>
  </table>
</template>
