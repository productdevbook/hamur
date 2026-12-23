import { Button } from '@hamur/ui/react/button'
import { useState } from 'react'

const looks = [
  ['default', 'Send invite'],
  ['outline', 'Export'],
  ['secondary', 'Save draft'],
  ['ghost', 'Cancel'],
  ['destructive', 'Remove'],
  ['link', 'Read more'],
] as const
const sizes = ['xs', 'sm', 'default', 'lg'] as const
const icons = ['icon-xs', 'icon-sm', 'icon', 'icon-lg'] as const

function Plus() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <path d="M12 5v14M5 12h14" />
    </svg>
  )
}

export default function ButtonLooks() {
  const [pressed, setPressed] = useState('Nothing pressed yet')
  return (
    <div className="grid w-full gap-4">
      <div className="overflow-x-auto p-1">
        <table className="mx-auto text-sm">
          <thead>
            <tr>
              <td />
              {looks.map(([variant]) => (
                <th
                  key={variant}
                  scope="col"
                  className="px-3 py-1 font-medium text-muted-foreground"
                >
                  {variant}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {sizes.map((size) => (
              <tr key={size}>
                <th scope="row" className="px-3 font-medium text-muted-foreground">
                  {size}
                </th>
                {looks.map(([variant, text]) => (
                  <td key={variant} className="px-3 py-2 text-center">
                    <Button
                      variant={variant}
                      size={size}
                      onClick={() => setPressed(`${text}, ${variant}, ${size}`)}
                    >
                      {text}
                    </Button>
                  </td>
                ))}
              </tr>
            ))}
            <tr>
              <th scope="row" className="px-3 font-medium text-muted-foreground">
                icon
              </th>
              {looks.map(([variant]) => (
                <td key={variant} className="px-3 py-2 text-center">
                  <Button
                    variant={variant}
                    size="icon"
                    aria-label={`Add, ${variant}`}
                    onClick={() => setPressed(`Add, ${variant}, icon`)}
                  >
                    <Plus />
                  </Button>
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
      <div className="flex flex-wrap items-center justify-center gap-3">
        {icons.map((size) => (
          <Button
            key={size}
            variant="outline"
            size={size}
            aria-label={`Add, ${size}`}
            onClick={() => setPressed(`Add, outline, ${size}`)}
          >
            <Plus />
          </Button>
        ))}
        <Button disabled>Disabled</Button>
        <p role="status" className="min-w-52 text-sm font-medium">
          {pressed}
        </p>
      </div>
    </div>
  )
}
