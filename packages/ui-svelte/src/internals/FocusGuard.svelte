<script lang="ts">
  import { platform } from '@hamur/ui-utils/platform'
  import { visuallyHidden } from '@hamur/ui-utils/visuallyHidden'
  import { styleToString } from '@hamur/ui-core'

  // An element that catches Tab and hands focus to the right place. React's `onFocus` listens to
  // `focusin`, which runs after a portal's capture `focusin` listener has made the content
  // tabbable again; `focus` would run before it.
  let {
    onElement,
    onfocus,
    ...rest
  }: {
    onElement?: ((element: HTMLElement | null) => void) | undefined
    onfocus?: ((event: FocusEvent) => void) | undefined
    [key: string]: any
  } = $props()

  const voiceOver = platform.screenReader.voiceOver && platform.engine.webkit

  function attach(node: HTMLElement) {
    onElement?.(node)
    return () => onElement?.(null)
  }

  // A guard can be moved out of the DOM range of the block that rendered it (after a portal node
  // at its container's end), where Svelte would not remove it.
  const removeWhenDestroyed = (node: HTMLElement) => () => node.remove()
</script>

<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
<span
  {...rest}
  onfocusin={onfocus}
  style={styleToString(visuallyHidden as Record<string, unknown>)}
  aria-hidden={voiceOver ? undefined : true}
  tabindex={0}
  role={voiceOver ? 'button' : undefined}
  data-base-ui-focus-guard=""
  {@attach attach}
  {@attach removeWhenDestroyed}
></span>
