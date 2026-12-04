import { createPortal } from "preact/compat"
import { ClientOnly } from "@hamur/adapter-preact"

function Modal() {
  return createPortal(<p id="p">portaled</p>, document.body)
}

export default function PortalPage() {
  return (
    <main>
      <h1>Portal</h1>
      <ClientOnly>
        <Modal />
      </ClientOnly>
    </main>
  )
}
