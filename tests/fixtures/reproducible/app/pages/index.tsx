import { useEffect, useState } from "react"
import { useI18n } from "@hamur/i18n/react"
import logo from "../logo.svg?url"
import { greet } from "#server"

export default function Home() {
  const { t } = useI18n()
  const [count, setCount] = useState(0)
  useEffect(() => {
    const worker = new Worker(new URL("../workers/count.ts", import.meta.url), { type: "module" })
    worker.onmessage = (event: MessageEvent<number>) => setCount(event.data)
    worker.postMessage(1)
    return () => worker.terminate()
  }, [])
  return (
    <main>
      <h1>{t("home.title")}</h1>
      <img src={logo} alt="" />
      <button onClick={() => greet({ name: "Ada" })}>{count}</button>
    </main>
  )
}
