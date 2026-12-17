<script lang="ts">
  import { useSidebar } from '../../../svelte/sidebar'

  const sidebar = useSidebar()
</script>

<output data-testid="state">
  {`${sidebar.state} ${sidebar.open} ${sidebar.openMobile} ${sidebar.isMobile}`}
</output>
