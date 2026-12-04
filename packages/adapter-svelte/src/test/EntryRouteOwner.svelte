<script lang="ts">
  import { Outlet, useRoute } from "../index.ts"

  const route = useRoute()
</script>

<section>{route.path}<Outlet name="modal" /></section>
