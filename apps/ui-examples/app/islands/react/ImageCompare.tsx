import { ImageCompare } from '@hamur/ui-react/image-compare'
import photo from '../../assets/image-cropper-photo.jpg'
import { play } from './_play'

export default function ImageCompareExample() {
  return (
    <ImageCompare.Root className="image-compare" {...play('Root')}>
      <ImageCompare.Before className="image-compare-layer image-compare-before" {...play('Before')}>
        <img src={photo} alt="The lake photo before editing, in muted grey" />
        <span className="image-compare-label">Before</span>
      </ImageCompare.Before>
      <ImageCompare.After className="image-compare-layer image-compare-after" {...play('After')}>
        <img src={photo} alt="The lake photo after editing, in full color" />
        <span className="image-compare-label">After</span>
      </ImageCompare.After>
      <ImageCompare.Divider className="image-compare-divider" {...play('Divider')} />
      <ImageCompare.Handle
        className="image-compare-handle"
        aria-label="Photo before and after editing"
        {...play('Handle')}
      />
    </ImageCompare.Root>
  )
}
