<script lang="ts">
  import type { HTMLButtonAttributes } from 'svelte/elements'
  import { useRender } from '@hamur/ui-svelte/use-render'
  import { attachmentTriggerClassName } from '../../styles/attachment.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    type,
    render,
    children,
    ...restProps
  }: HTMLButtonAttributes & {
    ref?: HTMLElement | null
    render?: useRender.RenderProp<{ slot: string }>
  } = $props()

  // A `render` element keeps its own type.
  const element = useRender({
    defaultTagName: 'button',
    get props() {
      return {
        ...restProps,
        type: render ? type : (type ?? 'button'),
        class: cn(attachmentTriggerClassName, className),
      }
    },
    get render() {
      return render
    },
    get state() {
      return { slot: 'attachment-trigger' }
    },
    ref: (node: HTMLElement | null) => {
      ref = node
    },
  })
</script>

<element.component {...element.props} {children} />
