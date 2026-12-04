import { MarkdownRenderer } from "@hamur/adapter-html"
import type { MarkdownDocument } from "hamur/markdown"
import Alert from "./app/components/content/Alert.ts"
import Badge from "./app/components/content/Badge.ts"

export function notes(post: MarkdownDocument): string {
  return MarkdownRenderer({ value: post, components: { alert: Alert, badge: Badge } })
}
