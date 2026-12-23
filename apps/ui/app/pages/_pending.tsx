/**
 * The frame of the page a link leads to, when its data takes more than a moment: the header, the
 * sidebar and the wall are the page's own, its text is still to come.
 */
import { useNavigation } from '@hamur/adapter-react'
import { Wall } from '../components/parts'
import { Article, Shell } from '../components/Shell'
import { Down } from '../components/Down'
import { areaOf } from '../lib/nav'
import { pageOf } from '../lib/pages'

const TITLE = '420,56;l0,8,420,40'
const LEAD = '560,48;l0,4,540,12;l0,30,380,12'
const TEXT =
  '680,470;l0,8,240,24;l0,58,660,10;l0,84,680,10;l0,110,590,10;l0,136,300,10;p0,176,680,132;l20,204,300,9;l20,230,420,9;l20,256,260,9;l0,344,200,24;l0,394,680,10;l0,420,640,10;l0,446,410,10'
const PHONE_TEXT =
  '330,470;l0,8,190,24;l0,58,320,10;l0,84,330,10;l0,110,290,10;l0,136,160,10;p0,176,330,132;l20,204,200,9;l20,230,260,9;l20,256,160,9;l0,344,170,24;l0,394,330,10;l0,420,310,10;l0,446,200,10'

export default function Pending() {
  const { to = '/' } = useNavigation()
  const path = to.replace(/[?#].*$/, '')
  const id = /^\/(?:docs|compare)\/([^/]+)$/.exec(path)?.[1]
  return (
    <Shell area={areaOf(path)}>
      <Wall
        title={id ? pageOf(id)?.label : <Down shape={[TITLE, '260,44;l0,6,260,30']} />}
        lead={<Down shape={[LEAD, '320,48;l0,4,310,12;l0,30,220,12']} />}
      />
      <Article>
        <Down shape={[TEXT, PHONE_TEXT]} />
      </Article>
    </Shell>
  )
}
