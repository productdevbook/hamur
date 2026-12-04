import { InjectionToken } from "@angular/core"
import type { AngularSetup } from "@hamur/adapter-angular"
import { definePlugin } from "hamur/app"

export const API_URL = new InjectionToken<string>("API_URL")

export default definePlugin({
  hooks: {
    "app:adapter": (instance) => {
      ;(instance as AngularSetup).providers.push({ provide: API_URL, useValue: "https://api.example.com" })
    },
  },
})
