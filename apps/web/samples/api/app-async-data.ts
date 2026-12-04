import { clearAsyncData } from "hamur/app"
import { createAsyncData } from "hamur/adapter"

const store = createAsyncData({ ssr: true })

const entry = store.fetch("user", async () => ({ name: "Ada" }), { default: () => ({ name: "" }) })
console.log(entry.status)

await store.settled()
console.log(store.get<{ name: string }>("user")?.data?.name)
console.log(store.dump())

await store.refresh("user")
clearAsyncData({ asyncData: store }, "user")
