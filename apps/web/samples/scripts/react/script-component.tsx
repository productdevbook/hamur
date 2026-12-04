import { Script } from "@hamur/scripts/react"

export default function Chat() {
  return (
    <>
      <div id="chat" />
      <Script
        src="https://cdn.example.com/widget.js"
        onReady={() => (window as unknown as { widget: { mount(selector: string): void } }).widget.mount("#chat")}
      />
    </>
  )
}
