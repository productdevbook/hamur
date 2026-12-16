type Layer = ReturnType<typeof import("hamur").defineConfig>

declare module "@acme/hamur-layer" {
  const layer: Layer
  export default layer
}

declare module "@acme/base" {
  const layer: Layer
  export default layer
}

declare module "acme-layer" {
  const layer: Layer
  export default layer
}
