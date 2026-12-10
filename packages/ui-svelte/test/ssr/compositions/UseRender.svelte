<script lang="ts">
  import { useRender } from '../../../src/use-render'

  const element = useRender({ defaultTagName: 'section', props: { class: 'box' } })
</script>

<element.component {...element.props}>
  {#snippet children()}Rendered{/snippet}
</element.component>
