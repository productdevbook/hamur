<script lang="ts">
  import type { Snippet } from 'svelte'
  import { ListDetail } from '@hamur/ui-svelte/list-detail'
  import type { ListDetailRootChangeEventDetails } from '@hamur/ui-svelte/list-detail'
  import { play } from './_play'

  const MAILS = [
    { id: 'ada', sender: 'Ada Lovelace', subject: 'Engine notes', text: 'The notes on the engine are ready. Read the last table first.' },
    { id: 'grace', sender: 'Grace Hopper', subject: 'Found the fault', text: 'It was a moth in a relay. It is taped into the log book now.' },
    { id: 'alan', sender: 'Alan Turing', subject: 'Lunch on Friday', text: 'Friday at one, the usual table. Bring the chess set.' },
  ]

  // A router of its own, so the page's address stays; an app uses the History API or its router.
  let entries = $state(['/mail'])
  const path = $derived(entries[entries.length - 1])
  const value = $derived(path.split('/')[2] ?? null)
  const mail = $derived(MAILS.find((entry) => entry.id === value))

  // The parts type no `href`, which the snippet hands to its link.
  const to = (href: string): Record<string, string> => ({ href })

  function back() {
    entries = entries.length > 1 ? entries.slice(0, -1) : ['/mail']
  }

  function go(next: string | null, details: ListDetailRootChangeEventDetails) {
    details.event.preventDefault()
    if (next === null) back()
    else entries = [...entries, `/mail/${next}`]
  }
</script>

{#snippet link({ children, ...props }: { children?: Snippet; [key: string]: unknown })}
  <a {...props}>{@render children?.()}</a>
{/snippet}

<div class="list-detail-box">
  <div class="list-detail-address">
    <span class="list-detail-path">{path}</span>
    <button type="button" class="button" disabled={entries.length === 1} onclick={back}>
      Browser back
    </button>
    <button type="button" class="button" onclick={() => (entries = ['/mail/grace'])}>
      Open a deep link
    </button>
  </div>
  <ListDetail.Root class="list-detail" {value} {...play('Root', { onValueChange: go })}>
    <ListDetail.List class="list-detail-list" {...play('List')}>
      <ul class="list-detail-rows">
        {#each MAILS as entry (entry.id)}
          <li>
            <ListDetail.Item
              class="list-detail-item list-detail-link"
              value={entry.id}
              nativeButton={false}
              {...to(`#/mail/${entry.id}`)}
              render={link}
              {...play('Item')}
            >
              <span class="list-detail-sender">{entry.sender}</span>
              <span class="list-detail-subject">{entry.subject}</span>
            </ListDetail.Item>
          </li>
        {/each}
      </ul>
    </ListDetail.List>
    <ListDetail.Detail class="list-detail-detail" {...play('Detail')}>
      <ListDetail.Back
        class="list-detail-back"
        nativeButton={false}
        {...to('#/mail')}
        render={link}
        {...play('Back')}
      >
        Back
      </ListDetail.Back>
      {#if mail}
        <ListDetail.Title class="list-detail-title" {...play('Title')}>
          {mail.subject}
        </ListDetail.Title>
        <p class="list-detail-body">{mail.text}</p>
      {/if}
      <ListDetail.Empty class="list-detail-empty" {...play('Empty')}>Pick a message.</ListDetail.Empty>
    </ListDetail.Detail>
  </ListDetail.Root>
</div>
