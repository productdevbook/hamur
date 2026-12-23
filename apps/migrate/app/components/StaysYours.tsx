import { useRoute } from "@hamur/adapter-react"
import { readAppChoice } from "../../data/choices.ts"
import { frameworkOf } from "../../data/frameworks.ts"

const YOURS = [
  [
    "Your URLs",
    <>
      Pages keep their address, status, redirect and title. A few answers differ by design, most of them of forms:{" "}
      <a href="#differs">what differs</a>.
    </>,
  ],
  ["The main branch", "The agent works on a new one. It never pushes and never deploys."],
  [
    "Your data",
    "No migration and no seed on a database with real data. Files git does not track, such as .env, are not touched.",
  ],
  ["Your packages", "None is swapped for a Hamur module on the way. That can come later, if you want it."],
  ["The last word", "You read the branch, you say what may be deleted, you merge."],
] as const

const Switch = ({ x, name }: { x: number; name: string }) => (
  <g transform={`translate(${x} 0)`}>
    <path d="M54 214h152l26 130H28z" fill="#dfe4ec" />
    <path d="M178 214h28l26 130h-34z" fill="rgb(16 22 32 / 0.17)" />
    <path d="M84 238h92v106H84z" fill="#aeb6c4" />
    <path
      d="M100 262l60 12M100 282l60 12M100 302l60 12M100 322l60 12"
      stroke="#17181c"
      strokeWidth="7"
      strokeLinecap="round"
    />
    <rect y="344" width="260" height="16" rx="4" fill="#8d95a5" />
    <path d="M12 360h236l-12 72a12 12 0 0 1-12 10H36a12 12 0 0 1-12-10z" fill="#2b2e36" />
    <text x="130" y="409" fontSize="25" fontWeight="700" fill="#fff" textAnchor="middle">
      {name}
    </text>
  </g>
)

function Art() {
  const framework = frameworkOf(readAppChoice(useRoute().query).from)
  return (
    <svg
      viewBox="0 0 640 446"
      role="img"
      aria-label="Two switches. The cap, your app, is lifted from the old one and goes onto Hamur."
    >
      <rect
        x="24"
        y="66"
        width="212"
        height="132"
        rx="24"
        fill="none"
        stroke="currentColor"
        strokeWidth="4"
        strokeDasharray="13 12"
        opacity=".55"
      />
      <Switch x={0} name={framework.last ? "Your framework" : framework.name} />
      <Switch x={376} name="Hamur" />
      <g fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round">
        <path d="M244 78C290 18 350 6 392 26" />
        <path d="M378 12l16 15-20 9" />
      </g>
      <g transform="rotate(4 506 120)" fill="#17181c">
        <rect
          x="394"
          y="40"
          width="226"
          height="150"
          rx="28"
          style={{ fill: "color-mix(in srgb, var(--wall) 68%, #17181c)" }}
        />
        <rect x="414" y="48" width="186" height="110" rx="20" style={{ fill: "var(--wall)" }} />
        <text x="432" y="92" fontSize="27" fontWeight="700">
          Your app
        </text>
        <text x="432" y="122" fontSize="17" fontWeight="500">
          the same URLs
        </text>
      </g>
    </svg>
  )
}

export const StaysYours = () => (
  <>
    <Art />
    <div>
      <h2>What stays yours</h2>
      <ul>
        {YOURS.map(([name, text]) => (
          <li key={name}>
            <b>{name}</b> {text}
          </li>
        ))}
      </ul>
    </div>
  </>
)
