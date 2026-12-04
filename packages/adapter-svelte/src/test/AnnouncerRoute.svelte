<script lang="ts">
  import { RouteAnnouncer, useRouteAnnouncer } from "../index.ts"

  ;(globalThis as { __routeAnnouncer?: unknown }).__routeAnnouncer = useRouteAnnouncer()
</script>

<RouteAnnouncer />
