<script lang="ts">
  import { useAsyncData, useHeadSafe, useServerSeoMeta } from "../index.ts"

  useServerSeoMeta({ ogTitle: "OG" })
  useHeadSafe({
    link: [
      { rel: "stylesheet", href: "/x.css" },
      { rel: "icon", href: "/i.png" },
    ],
  })
  const result = useAsyncData("a", async () => "A")
</script>

<p>{result.data ?? "loading"}</p>
