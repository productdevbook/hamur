import { useSchemaOrg } from "@hamur/seo/react"
import { useState } from "react"

export default function Schema() {
  useSchemaOrg({ "@type": "WebPage", name: "Island plugins" })
  const [count, setCount] = useState(0)
  return (
    <button type="button" id="count" onClick={() => setCount(count + 1)}>
      {`count ${count}`}
    </button>
  )
}
