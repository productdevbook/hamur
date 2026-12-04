import { use } from "react"

let ready: Promise<string> | undefined

export default function AwaitPage() {
  const text = use((ready ??= new Promise<string>((resolve) => setTimeout(() => resolve("Await ok"), 50))))
  return (
    <main>
      <h1>{text}</h1>
    </main>
  )
}
