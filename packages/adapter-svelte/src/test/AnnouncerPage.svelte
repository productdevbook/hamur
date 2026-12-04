<script lang="ts">
  import { Announcer, useAnnouncer } from "../index.ts"

  ;(globalThis as { __announcer?: unknown }).__announcer = useAnnouncer({ politeness: "assertive" })
</script>

<Announcer />
