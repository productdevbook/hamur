<script lang="ts">
  import { HttpHeader, HttpStatusCode, setResponseStatus, useResponseHeader } from "../index.ts"

  setResponseStatus(404, "Gone")
  const header = useResponseHeader("x-a")
  header.value = "1"
</script>

<p>own markup {String(header.value)}</p>
<HttpHeader name="x-b" value="2" />
<HttpStatusCode code={410} text="Gone Away" />
