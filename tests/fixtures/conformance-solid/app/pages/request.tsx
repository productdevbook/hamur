import { useRequestHeader, useRequestHeaders, useRequestURL, useState } from "@hamur/adapter-solid"

export default function Request() {
  const url = useRequestURL()
  useRequestHeaders(["cookie", "authorization"])
  const [language] = useState("request-language", () => useRequestHeader("accept-language") ?? "none")
  return (
    <main>
      <h1>Request</h1>
      <p>{`Host: ${url.host}`}</p>
      <p>{`Language: ${language()}`}</p>
    </main>
  )
}
