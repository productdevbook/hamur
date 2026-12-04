import { createPortal } from "react-dom"
import { ClientOnly } from "@hamur/adapter-react"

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
