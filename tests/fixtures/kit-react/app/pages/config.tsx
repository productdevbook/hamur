import { useRuntimeConfig } from "@hamur/adapter-react"

export default function Config() {
  const config = useRuntimeConfig().public as { theme: string; fromModule: string }
  return <p>{`${config.theme}|${config.fromModule}`}</p>
}
