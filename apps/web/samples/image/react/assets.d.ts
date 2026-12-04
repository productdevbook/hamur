declare module "*?meta" {
  const meta: import("hamur").ImageMeta
  export default meta
}
declare module "*?placeholder" {
  const url: string
  export default url
}
declare module "*.svg?component" {
  const component: import("react").FC<import("react").SVGProps<SVGSVGElement> & { title?: string }>
  export default component
}
