<script lang="ts">
  import type { Snippet } from 'svelte'
  import { LinkCard } from '@hamur/ui-svelte/link-card'
  import { play } from './_play'

  const INVOICES = [
    { id: 'inv-1041', number: 'INV-1041', customer: 'Nordlicht Studio', amount: '€1,240.00' },
    { id: 'inv-1042', number: 'INV-1042', customer: 'Harbor Bakery', amount: '€385.50' },
    { id: 'inv-1043', number: 'INV-1043', customer: 'Atlas Cycles', amount: '€2,910.00' },
  ]

  let reminded = $state<string[]>([])

  function toggle(id: string) {
    reminded = reminded.includes(id)
      ? reminded.filter((other) => other !== id)
      : [...reminded, id]
  }
</script>

{#snippet row({ children, ...props }: { children?: Snippet; [key: string]: unknown })}
  <tr {...props}>{@render children?.()}</tr>
{/snippet}

<table class="link-card-table">
  <caption>Open invoices</caption>
  <thead>
    <tr>
      <th scope="col">Invoice</th>
      <th scope="col">Customer</th>
      <th scope="col">Amount</th>
      <th scope="col">Reminder</th>
    </tr>
  </thead>
  <tbody>
    {#each INVOICES as invoice (invoice.id)}
      <LinkCard.Root class="link-card-row" render={row} {...play('Root')}>
        <th scope="row">
          <LinkCard.Link class="link-card-link" href="#{invoice.id}" {...play('Link')}>
            {invoice.number}
          </LinkCard.Link>
        </th>
        <td>{invoice.customer}</td>
        <td class="link-card-number">{invoice.amount}</td>
        <td>
          <button
            type="button"
            class="button"
            aria-label="Remind {invoice.customer}"
            aria-pressed={reminded.includes(invoice.id)}
            onclick={() => toggle(invoice.id)}
          >
            Remind
          </button>
        </td>
      </LinkCard.Root>
    {/each}
  </tbody>
</table>
