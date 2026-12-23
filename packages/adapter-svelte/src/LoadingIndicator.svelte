<script lang="ts">
  import { loadingIndicatorOptions, paintLoadingIndicator, type LoadingIndicatorProps } from "hamur/adapter"
  import { useLoadingIndicator } from "./hooks/loading-indicator.ts"

  let props: LoadingIndicatorProps = $props()
  const indicator = useLoadingIndicator(loadingIndicatorOptions(props))
  let element: HTMLElement | undefined = $state()
  $effect(() => {
    if (element)
      paintLoadingIndicator(
        element,
        { progress: indicator.progress, isLoading: indicator.isLoading, error: indicator.error },
        { color: props.color, errorColor: props.errorColor, height: props.height },
      )
  })
</script>

<div bind:this={element} data-hamur-loading-indicator aria-hidden="true"></div>
