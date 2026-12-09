<script lang="ts" module>
  import { getContext, setContext } from 'svelte'

  // Whether `Command` was given `items`, so `CommandList` renders its `children` once per filtered
  // item (React's function child) rather than once; the context holds a prop only, no state.
  export type CommandContext = { hasItems: boolean }

  const key = Symbol('command')

  export function getCommandContext(): CommandContext {
    return getContext<CommandContext | undefined>(key) ?? { hasItems: false }
  }

  function setCommandContext(context: CommandContext) {
    setContext(key, context)
  }
</script>

<script lang="ts">
  import type { Snippet } from 'svelte'
  import type { ClassValue } from 'svelte/elements'
  import {
    Autocomplete as AutocompletePrimitive,
    type AutocompleteRootProps,
  } from '@hamur/ui-svelte/autocomplete'
  import { commandClassName } from '../../styles/command.ts'
  import { cn } from '../../styles/utils.ts'

  // shadcn's names over Base UI's Autocomplete with its list inline (`inline` and `open`), in place
  // of cmdk. Filtering and the keyboard are the Autocomplete's: pass the items to `Command` and
  // render them with `CommandList`'s `children(item)` snippet (a group's items with an `{#each}`
  // over `group.items`). `autoHighlight="always"` keeps an item highlighted, as cmdk keeps one
  // selected. Base UI's root renders no element, so the `<div data-slot="command">` is inside it.
  let {
    class: className,
    items,
    children,
    ...restProps
  }: Omit<AutocompleteRootProps, 'items' | 'children'> & {
    /** The items, or groups of items (`{ value, items }`), that the input filters. */
    items?: readonly unknown[]
    class?: ClassValue
    children?: Snippet
  } = $props()

  setCommandContext({
    get hasItems() {
      return items != null
    },
  })
</script>

<AutocompletePrimitive.Root inline open autoHighlight="always" {items} {...restProps}>
  <div data-slot="command" class={cn(commandClassName, className)}>
    {@render children?.()}
  </div>
</AutocompletePrimitive.Root>
