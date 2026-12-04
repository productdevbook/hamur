import { useHead } from "@hamur/adapter-react"
import type { ReactNode } from "react"
import { ServerStyleSheet, StyleSheetManager } from "styled-components"

const onServer = typeof document === "undefined"

function CollectedStyles({ sheet }: { sheet: ServerStyleSheet }) {
  useHead({ style: [{ innerHTML: sheet.getStyleTags().replace(/<\/?style[^>]*>/g, "") }] })
  return null
}

export default function Layout({ children }: { children?: ReactNode }) {
  const sheet = onServer ? new ServerStyleSheet() : undefined
  return (
    <StyleSheetManager sheet={sheet?.instance}>
      {children}
      {sheet && <CollectedStyles sheet={sheet} />}
    </StyleSheetManager>
  )
}
