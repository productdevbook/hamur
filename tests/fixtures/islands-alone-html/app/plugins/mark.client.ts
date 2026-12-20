import { definePlugin } from "hamur/app"
import "../assets/plugin.css"

export default definePlugin(() => {
  document.documentElement.dataset.plugin = "ALONE_PLUGIN"
})
