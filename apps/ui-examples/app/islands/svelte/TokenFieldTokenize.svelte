<script lang="ts">
  import { TokenField } from '@hamur/ui-svelte/token-field'
  import { play } from './_play'

  type Segment =
    | { type: 'text'; text: string }
    | { type: 'token'; text: string; kind?: string | undefined; value?: unknown }
  
  const tokenize = (text: string): Segment[] =>
    text
      .split(/(?<=^|\s)(#[\p{L}\p{N}_-]+)/u)
      .map((part, index) =>
        index % 2 ? { type: 'token', text: part, kind: 'tag' } : { type: 'text', text: part },
      )
  
  const tagsOf = (value: readonly Segment[]) =>
    value
      .filter((segment) => segment.type === 'token')
      .map((segment) => segment.text)
      .join(' ')

  let tags = $state('')
</script>

<TokenField.Root
  placeholder="Write a note with #tags"
  multiline
  {tokenize}
  {...play('Root', { onValueChange: (value: Segment[]) => (tags = tagsOf(value)) })}
>
  <div class="field">
    <span class="select-label">Note</span>
    <TokenField.Input
      class="token-field"
      aria-label="Note"
      {...play('Input')}
    />
    <p class="muted">Tags: {tags || 'none'}</p>
  </div>
</TokenField.Root>
