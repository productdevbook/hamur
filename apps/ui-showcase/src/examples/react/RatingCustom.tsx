import { DirectionProvider } from '@hamur/ui-react/direction-provider'
import { Rating } from '@hamur/ui-react/rating'

const faces = [
  { value: 1, label: 'Very bad', mouth: 'M8 17q4-4 8 0' },
  { value: 2, label: 'Bad', mouth: 'M8 16.5q4-2 8 0' },
  { value: 3, label: 'Okay', mouth: 'M8 15.5h8' },
  { value: 4, label: 'Good', mouth: 'M8 14.5q4 2 8 0' },
  { value: 5, label: 'Very good', mouth: 'M8 14q4 4 8 0' },
]

export default function RatingCustomExample() {
  return (
    <DirectionProvider direction="rtl">
      <div dir="rtl" className="field">
        <span id="rating-custom-label" className="rating-label">
          How was your visit?
        </span>
        <Rating.Root
          className="rating rating-faces"
          orientation="vertical"
          defaultValue={4}
          aria-labelledby="rating-custom-label"
        >
          {faces.map((face) => (
            <Rating.Item
              key={face.value}
              value={face.value}
              aria-label={face.label}
              className="rating-face"
            >
              <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
                <circle cx="12" cy="12" r="9.5" />
                <circle cx="9" cy="10" r="1" className="rating-face-eye" />
                <circle cx="15" cy="10" r="1" className="rating-face-eye" />
                <path d={face.mouth} />
              </svg>
              {face.label}
            </Rating.Item>
          ))}
        </Rating.Root>
      </div>
    </DirectionProvider>
  )
}
