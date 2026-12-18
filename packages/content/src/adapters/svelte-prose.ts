import ProseA from "./ProseA.svelte"
import ProseH1 from "./ProseH1.svelte"
import ProseH2 from "./ProseH2.svelte"
import ProseH3 from "./ProseH3.svelte"
import ProseH4 from "./ProseH4.svelte"
import ProseH5 from "./ProseH5.svelte"
import ProseH6 from "./ProseH6.svelte"
import ProseP from "./ProseP.svelte"
import ProseUl from "./ProseUl.svelte"
import ProseOl from "./ProseOl.svelte"
import ProseLi from "./ProseLi.svelte"
import ProseBlockquote from "./ProseBlockquote.svelte"
import ProsePre from "./ProsePre.svelte"
import ProseCode from "./ProseCode.svelte"
import ProseImg from "./ProseImg.svelte"
import ProseTable from "./ProseTable.svelte"
import ProseHr from "./ProseHr.svelte"
import ProseStrong from "./ProseStrong.svelte"
import ProseEm from "./ProseEm.svelte"

export const DEFAULTS = {
  a: ProseA,
  h1: ProseH1,
  h2: ProseH2,
  h3: ProseH3,
  h4: ProseH4,
  h5: ProseH5,
  h6: ProseH6,
  p: ProseP,
  ul: ProseUl,
  ol: ProseOl,
  li: ProseLi,
  blockquote: ProseBlockquote,
  pre: ProsePre,
  code: ProseCode,
  img: ProseImg,
  table: ProseTable,
  hr: ProseHr,
  strong: ProseStrong,
  em: ProseEm,
}

export {
  ProseA,
  ProseBlockquote,
  ProseCode,
  ProseEm,
  ProseH1,
  ProseH2,
  ProseH3,
  ProseH4,
  ProseH5,
  ProseH6,
  ProseHr,
  ProseImg,
  ProseLi,
  ProseOl,
  ProseP,
  ProsePre,
  ProseStrong,
  ProseTable,
  ProseUl,
}
