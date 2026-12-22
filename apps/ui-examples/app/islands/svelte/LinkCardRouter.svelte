<script lang="ts">
  import type { Snippet } from 'svelte'
  import { LinkCard } from '@hamur/ui-svelte/link-card'
  import { play } from './_play'

  const POSTS = [
    { path: '/posts/tides', title: 'Reading a tide table', text: 'Heights are measured from chart datum.' },
    { path: '/posts/knots', title: 'Three knots worth knowing', text: 'A bowline, a clove hitch and a figure of eight.' },
  ]

  let path = $state('/posts')

  function navigate(event: MouseEvent, to: string) {
    if (event.defaultPrevented || event.button !== 0) return
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    path = to
  }
</script>

{#snippet article({ children, ...props }: { children?: Snippet; [key: string]: unknown })}
  <article {...props}>{@render children?.()}</article>
{/snippet}

{#snippet appLink({ children, ...props }: { children?: Snippet; [key: string]: unknown })}
  <a {...props} onclick={(event) => navigate(event, String(props.href))}>{@render children?.()}</a>
{/snippet}

<div class="stack">
  <p class="muted">Route {path}</p>
  {#each POSTS as post (post.path)}
    <LinkCard.Root class="link-card" render={article} {...play('Root')}>
      <h3 class="link-card-title">
        <LinkCard.Link class="link-card-link" href={post.path} render={appLink} {...play('Link')}>
          {post.title}
        </LinkCard.Link>
      </h3>
      <p class="link-card-text">{post.text}</p>
    </LinkCard.Root>
  {/each}
</div>
