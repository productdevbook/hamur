<script setup lang="ts">
import { VisuallyHidden } from '@hamur/ui-vue/visually-hidden'
import { play } from '../play'

const invoices = [
  { id: 'INV-1042', client: 'Northwind', amount: '$1,200.00' },
  { id: 'INV-1041', client: 'Contoso', amount: '$860.00' },
  { id: 'INV-1040', client: 'Fabrikam', amount: '$2,430.00' },
]
</script>

<template>
  <div class="stack vh-frame">
    <table class="vh-table">
      <caption>
        <VisuallyHidden v-bind="play('VisuallyHidden')">Invoices, newest first</VisuallyHidden>
      </caption>
      <thead>
        <tr>
          <th scope="col">Invoice</th>
          <th scope="col">Client</th>
          <th scope="col">Amount</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="invoice in invoices" :key="invoice.id">
          <td>{{ invoice.id }}</td>
          <td>{{ invoice.client }}</td>
          <td>{{ invoice.amount }}</td>
        </tr>
      </tbody>
    </table>
  </div>
</template>
