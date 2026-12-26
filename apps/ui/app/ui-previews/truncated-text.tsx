import {
  TruncatedText,
  TruncatedTextArrow,
  TruncatedTextPopup,
  TruncatedTextPortal,
  TruncatedTextPositioner,
  TruncatedTextText,
} from '@hamur/ui/react/truncated-text'

export default function TruncatedTextDemo() {
  return (
    <TruncatedText>
      <TruncatedTextText className="w-52">
        Quarterly revenue report for the northern region
      </TruncatedTextText>
      <TruncatedTextPortal>
        <TruncatedTextPositioner sideOffset={8}>
          <TruncatedTextPopup>
            Quarterly revenue report for the northern region
            <TruncatedTextArrow />
          </TruncatedTextPopup>
        </TruncatedTextPositioner>
      </TruncatedTextPortal>
    </TruncatedText>
  )
}
