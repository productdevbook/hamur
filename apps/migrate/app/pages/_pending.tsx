/** The frame of the page a link leads to, when its data takes more than a moment. */
import { Wall } from "../../../ui/app/components/parts.tsx"
import { Down } from "../../../ui/app/components/Down.tsx"
import { Shell } from "../components/Shell.tsx"

const TITLE = ["520,60;l0,8,520,44", "300,44;l0,6,300,30"]
const LEAD = ["560,48;l0,4,540,12;l0,30,380,12", "320,48;l0,4,310,12;l0,30,220,12"]

export default function Pending() {
  return (
    <Shell>
      <Wall title={<Down shape={TITLE} />} lead={<Down shape={LEAD} />} />
    </Shell>
  )
}
