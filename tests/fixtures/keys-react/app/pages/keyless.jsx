import { useAsyncData, useLazyAsyncData, useState } from "@hamur/adapter-react"

const thrown = (call) => {
  try {
    call()
    return ""
  } catch (error) {
    return `${error.code} ${error.text}`
  }
}

export default function Keyless() {
  return (
    <main>
      <p id="state">{thrown(() => useState(() => 1))}</p>
      <p id="data">{thrown(() => useAsyncData(async () => 1))}</p>
      <p id="lazy">{thrown(() => useLazyAsyncData(async () => 1))}</p>
    </main>
  )
}
