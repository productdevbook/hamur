<script lang="ts">
  import { Outlet, useOutletContext } from "../index.ts"

  const value = useOutletContext<{ user: string }>()
</script>

<div><b>{value.value.user}</b><Outlet context="inner" /></div>
