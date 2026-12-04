import { useRef } from "react"
import {
  useScript,
  useScriptTriggerElement,
  useScriptTriggerIdleTimeout,
  useScriptTriggerInteraction,
} from "@hamur/scripts/react"

export default function Page() {
  const map = useRef<HTMLDivElement>(null)
  useScript("https://cdn.example.com/chat.js", { trigger: useScriptTriggerIdleTimeout({ timeout: 4000 }) })
  useScript("https://cdn.example.com/ads.js", {
    trigger: useScriptTriggerInteraction({ events: ["scroll", "pointerdown"] }),
    warmupStrategy: "preconnect",
  })
  useScript("https://cdn.example.com/map.js", { trigger: useScriptTriggerElement({ trigger: "visible", el: map }) })
  return <div ref={map} style={{ height: 320 }} />
}
