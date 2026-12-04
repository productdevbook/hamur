import { useScript } from "@hamur/scripts/react"

interface Widget {
  open(): void
}

export default function Help() {
  const { status, proxy, load } = useScript<Widget>(
    { src: "https://cdn.example.com/widget.js", key: "widget" },
    { trigger: "manual", use: () => (window as unknown as { widget: Widget }).widget },
  )
  return (
    <button
      type="button"
      onClick={() => {
        proxy.open()
        void load()
      }}
    >
      Help ({status})
    </button>
  )
}
