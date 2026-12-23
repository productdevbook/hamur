<script lang="ts">
  import { BROWSER } from 'esm-env'
  import type { PartModel } from './primitive.svelte'

  const VOID = new Set(['input', 'hr', 'br', 'img', 'source'])
  let { part, tag }: { part: PartModel; tag: string } = $props()
  // A part that starts present stays rendered until the attachments of its first render have run,
  // so a part the binding hides at once (an item a query excludes) still renders its children once.
  // Only a part whose slot can turn absent needs it: any other is present for as long as it renders.
  // svelte-ignore state_referenced_locally
  let settled = $state(!part.present)
  // svelte-ignore state_referenced_locally
  if (part.gated) {
    $effect(() => {
      settled = true
    })
  }
  const present = $derived(part.present || !settled)
  // A `value` attribute means nothing on a `select`: the server marks the current option instead.
  const attributes = () =>
    !BROWSER && tag === 'select'
      ? { ...part.props, value: undefined }
      : tag === 'button'
        ? { ...part.props, type: part.props.type ?? 'button' }
        : part.props
</script>

{#if present && part.render}
  {@render part.render(part.props, part.state)}
{:else if present && tag === 'div'}
  <div {...attributes()}>{@render part.props.children?.()}</div>
{:else if present && tag === 'span'}
  <span {...part.props}>{@render part.props.children?.()}</span>
{:else if present && tag === 'button'}
  <button {...attributes()}>{@render part.props.children?.()}</button>
{:else if present && tag === 'input'}
  <input {...part.props} />
{:else if present && VOID.has(tag)}
  <svelte:element this={tag} {...part.props} />
{:else if present}
  <svelte:element this={tag} {...attributes()}>
    {@render part.props.children?.()}
  </svelte:element>
{/if}
