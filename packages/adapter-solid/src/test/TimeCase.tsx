import { Time } from "../index.ts"

const datetime = "2026-11-15T15:45:00Z"

export default function TimeCase() {
  return (
    <div>
      <Time datetime={datetime} locale="en-US" timeZone="Asia/Tokyo" year="numeric" month="2-digit" day="2-digit" />
      <Time datetime={datetime} />
      <Time datetime={new Date(datetime)} locale="en" relative />
    </div>
  )
}

export function Extra() {
  return <Time datetime={datetime} locale="en-US" year="numeric" class="note" />
}
