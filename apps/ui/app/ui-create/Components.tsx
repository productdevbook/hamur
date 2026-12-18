/** Every styled component in the theme: the preview of its `/ui/components` page, in React. */
import { frameworks } from '../../../ui-showcase/src/site'
import { UiMount } from '../components/UiExample'
import { hasUiExample } from '../lib/ui-examples'

const REACT = frameworks.find(({ id }) => id === 'react')!

export function Components({
  items,
  onCopy,
}: {
  items: { name: string; title: string }[]
  onCopy: (name: string) => void
}) {
  return (
    <div className="uc-wall">
      {items
        .filter(({ name }) => hasUiExample('react', name))
        .map(({ name, title }) => (
          <section key={name} className="uc-card" data-ui-create-component={name}>
            <button
              type="button"
              className="uc-card-name"
              title="Copy the add command"
              onClick={() => onCopy(name)}
            >
              {title}
              <span>Copy command</span>
            </button>
            <div className="uc-component">
              <UiMount fw={REACT} id={name} />
            </div>
          </section>
        ))}
    </div>
  )
}
