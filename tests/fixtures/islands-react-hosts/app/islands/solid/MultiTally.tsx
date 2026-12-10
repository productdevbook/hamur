import { Tally } from "@acme/multi-kit/solid/Tally"

export default function MultiTally(props: { start: number }) {
  return <Tally start={props.start} />
}
