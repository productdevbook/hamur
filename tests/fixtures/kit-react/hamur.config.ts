import hello from "./modules/hello/module.ts"

export default {
  framework: "react",
  modules: [[hello, { greeting: "Hello from the module" }]],
  app: { head: { title: "App title" } },
  runtimeConfig: { public: { theme: "app" } },
  hello: { mark: "CONFIG_KEY_MARK" },
}
