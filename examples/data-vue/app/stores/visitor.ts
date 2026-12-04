import { defineStore } from "pinia"

export const useVisitor = defineStore("visitor", {
  state: () => ({ servedAt: "", name: "guest" }),
  actions: {
    rename(name: string) {
      this.name = name
    },
  },
})
