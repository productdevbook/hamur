import { MarkdownRenderer } from "@hamur/adapter-html/markdown"
import type { MarkdownDocument } from "hamur/markdown"

// `::alert` and `:badge` in the document are app/components/content/Alert.ts and Badge.ts.
export function notes(post: MarkdownDocument): string {
  return MarkdownRenderer({ value: post })
}
