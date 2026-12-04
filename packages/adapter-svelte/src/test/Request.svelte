<script lang="ts">
  import {
    useApp,
    useRequestEvent,
    useRequestFetch,
    useRequestHeader,
    useRequestHeaders,
    useRequestURL,
  } from "../index.ts"

  const app = useApp()
  const line = `${useRequestURL().host}|${useRequestHeader("accept-language")}|${Object.keys(useRequestHeaders(["cookie", "x-none"])).join(",")}|${useRequestEvent() === app.event}|${useRequestFetch() === app.fetch}`
</script>

<p>{line}</p>
