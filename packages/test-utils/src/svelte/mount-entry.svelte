<script module>
  const shown = $state({ component: undefined, props: {} })

  export function show(component, props) {
    Object.assign(shown.props, props)
    shown.component = component
  }

  export function setProps(props) {
    Object.assign(shown.props, props)
  }

  export function unmount() {
    shown.component = undefined
  }
</script>

<script>
  const View = $derived(shown.component)
</script>

{#if View}
  <View {...shown.props} />
{/if}
