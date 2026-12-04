import { pwaStore } from "@hamur/pwa/client"

document.addEventListener("click", (event) => {
  const action = (event.target as Element).closest("[data-pwa]")?.getAttribute("data-pwa")
  if (action === "update") void pwaStore().update()
  if (action === "install") void pwaStore().install()
})
