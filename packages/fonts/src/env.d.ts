declare module "#hamur/fonts/preloads" {
  /** The font files each stylesheet of the client manifest asks for, by the stylesheet's URL. */
  const preloads: Record<string, string[]>
  export default preloads
}

declare module "#hamur/fonts/global.css" {}

declare module "#hamur/fonts/data" {
  /** The self-hosted files of each resolved family, by the family's name. */
  const data: Record<string, Array<{ src: string; weight: string; style: string; format: string }>>
  export default data
}
