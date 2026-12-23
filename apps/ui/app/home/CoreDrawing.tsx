/** The adapters as five keys on one switch body, the shared core: the blog's drawing. */
import { frameworks } from '../../../ui-showcase/src/shared'

const STEP = 126

export function CoreDrawing() {
  return (
    <svg className="bl-core" viewBox="0 0 660 330" aria-hidden="true">
      <rect y="236" width="660" height="14" rx="3" fill="#8d95a5" />
      <path
        d="M34 250h592l-12 62a12 12 0 0 1-12 10H58a12 12 0 0 1-12-10z"
        className="bl-core-body"
      />
      <text x="330" y="297" fontSize="28" fill="#fff">
        one core
      </text>
      {frameworks.map(({ id, label }, i) => (
        <g key={id} transform={`translate(${20 + i * STEP})`}>
          <path d="M46 84h24v60H46z" fill="#ff9fb8" />
          <path d="M16 158a10 10 0 0 1 10-9h64a10 10 0 0 1 10 9l12 78H4z" fill="#dfe4ec" />
          <path d="M84 149h6a10 10 0 0 1 10 9l12 78H94z" fill="rgb(16 22 32 / 0.17)" />
          <path d="M38 170h40v66H38z" fill="#aeb6c4" />
          <path
            d="M46 188l24 8M46 203l24 8M46 218l24 8"
            stroke="#17181c"
            strokeWidth="5"
            strokeLinecap="round"
          />
          <rect width="116" height="92" rx="17" fill="#bcc3d0" />
          <rect x="9" y="5" width="98" height="68" rx="12" fill="#fff" />
          <path d="M96 5a11 11 0 0 1 11 11v46a11 11 0 0 1-11 11z" fill="rgb(16 22 32 / 0.17)" />
          <text x="56" y="46" fontSize="18">
            {label}
          </text>
        </g>
      ))}
    </svg>
  )
}
