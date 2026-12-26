import {
  TokenField,
  TokenFieldCollection,
  TokenFieldEmpty,
  TokenFieldInput,
  TokenFieldItem,
  TokenFieldList,
  TokenFieldPopup,
  TokenFieldPortal,
  TokenFieldPositioner,
} from '@hamur/ui/react/token-field'

const people = ['Ada', 'Ben', 'Chloé', 'Daria']
const toToken = (person: string) => ({ text: '@' + person, value: person })
export default function TokenFieldDemo() {
  return (
    <TokenField
      items={people}
      trigger="@"
      itemToToken={toToken}
      placeholder="Type @ to mention someone"
    >
      <TokenFieldInput className="w-72 max-w-full" aria-label="Message" />
      <TokenFieldPortal>
        <TokenFieldPositioner>
          <TokenFieldPopup>
            <TokenFieldEmpty>No matches</TokenFieldEmpty>
            <TokenFieldList aria-label="Teammates">
              <TokenFieldCollection>
                {(person: string) => (
                  <TokenFieldItem key={person} value={person}>
                    {person}
                  </TokenFieldItem>
                )}
              </TokenFieldCollection>
            </TokenFieldList>
          </TokenFieldPopup>
        </TokenFieldPositioner>
      </TokenFieldPortal>
    </TokenField>
  )
}
