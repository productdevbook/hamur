<script lang="ts">
  import { useRequestHeader, useRequestHeaders, useRequestURL, useState } from "@hamur/adapter-svelte"

  const url = useRequestURL()
  useRequestHeaders(["cookie", "authorization"])
  const language = useState("request-language", () => useRequestHeader("accept-language") ?? "none")
</script>

<main>
  <h1>Request</h1>
  <p>Host: {url.host}</p>
  <p>Language: {language.value}</p>
</main>
