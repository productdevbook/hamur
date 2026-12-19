<script lang="ts">
  import { Link, useRoute } from "@hamur/adapter-svelte"
  import { MarkdownRenderer } from "@hamur/adapter-svelte/markdown"
  import { ContentRenderer } from "@hamur/content/svelte"
  import type { MdRoot } from "hamur/markdown"
  import OwnBadge from "../components/OwnBadge.svelte"
  import "../assets/run-time-components.css"

  const documents: Record<string, MdRoot> = {
    none: ["root", {}],
    next: ["root", {}, ["p", {}, "Next ", ["badge", { color: "green" }, "New"], " document."]],
    first: [
      "root",
      {},
      [
        "alert",
        { type: "info" },
        ["template", { slot: "title" }, ["p", {}, "Heads up"]],
        ["p", {}, "Count ", ["tally", { label: "Tally" }], " here."],
      ],
      ["p", {}, "Unknown ", ["gone", {}, "kept text"], "."],
    ],
  }
  const own: MdRoot = ["root", {}, ["p", {}, "Own ", ["badge", { color: "red" }, "Mine"], " badge."]]

  const route = useRoute()
  const value = $derived(documents[String(route.query.doc ?? "first")]!)
</script>

<main>
  <h1>Run-time components</h1>
  <ContentRenderer {value} />
  <MarkdownRenderer value={own} components={{ badge: OwnBadge }} />
  <Link to="/run-time-components">First document</Link>
  <Link to="/run-time-components?doc=next">Next document</Link>
  <Link to="/about">Runtime about</Link>
</main>
