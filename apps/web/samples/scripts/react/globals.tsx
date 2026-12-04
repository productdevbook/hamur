import { useScripts } from "@hamur/scripts/react"

interface Named {
  status: string
  load(): Promise<unknown>
}

export default function Help() {
  const support = (useScripts() as Record<string, Named | undefined>).support
  return (
    <button type="button" onClick={() => void support?.load()}>
      {support?.status ?? "off"}
    </button>
  )
}
