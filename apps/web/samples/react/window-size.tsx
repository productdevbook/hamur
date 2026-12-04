import { useAsyncData } from "@hamur/adapter-react"

export default function WindowSize() {
  const { data } = useAsyncData("window-width", async () => window.innerWidth, { server: false })
  return <p>{data ? `${data} pixels wide` : "Measuring"}</p>
}
