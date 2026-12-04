export default {
  framework: "solid",
  buildDir: "generated",
  runtimeConfig: {
    secret: "",
    apiSecret: "",
    retries: 3,
    public: { apiBase: "/api", features: ["search"], theme: { color: "dark" }, title: "Typed" },
  },
}
