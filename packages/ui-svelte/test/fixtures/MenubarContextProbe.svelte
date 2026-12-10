<script lang="ts">
  import { useMenubarContext } from '../../src/menubar'

  const context = useMenubarContext(true)
  const text = $derived(
    context
      ? `${context.modal}-${context.disabled}-${context.orientation}-${context.hasSubmenuOpen}-${typeof context.setHasSubmenuOpen}`
      : 'none',
  )
</script>

<span data-testid="probe">{text}</span>
