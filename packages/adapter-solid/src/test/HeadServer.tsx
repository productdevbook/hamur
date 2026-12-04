import { useAsyncData, useHeadSafe, useServerSeoMeta } from "../index.ts"

export default function HeadServer() {
  useServerSeoMeta({ ogTitle: "OG" })
  useHeadSafe({
    link: [
      { rel: "stylesheet", href: "/x.css" },
      { rel: "icon", href: "/i.png" },
    ],
  })
  const a = useAsyncData<string>("a", async () => "A")
  return <p>{a.data() ?? "loading"}</p>
}
