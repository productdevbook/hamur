import { Button } from '@hamur/ui/solid/button'
import {
  Popconfirm,
  PopconfirmArrow,
  PopconfirmCancel,
  PopconfirmConfirm,
  PopconfirmDescription,
  PopconfirmFooter,
  PopconfirmHeader,
  PopconfirmPopup,
  PopconfirmPortal,
  PopconfirmPositioner,
  PopconfirmTitle,
  PopconfirmTrigger,
} from '@hamur/ui/solid/popconfirm'

export default function PopconfirmDemo() {
  return (
    <Popconfirm>
      <PopconfirmTrigger render={(props) => <Button variant="outline" {...props} />}>
        Delete project
      </PopconfirmTrigger>
      <PopconfirmPortal>
        <PopconfirmPositioner>
          <PopconfirmPopup>
            <PopconfirmArrow />
            <PopconfirmHeader>
              <PopconfirmTitle>Delete this project?</PopconfirmTitle>
              <PopconfirmDescription>
                Its files and history are removed for everyone on the team.
              </PopconfirmDescription>
            </PopconfirmHeader>
            <PopconfirmFooter>
              <PopconfirmCancel>Cancel</PopconfirmCancel>
              <PopconfirmConfirm variant="destructive">Delete</PopconfirmConfirm>
            </PopconfirmFooter>
          </PopconfirmPopup>
        </PopconfirmPositioner>
      </PopconfirmPortal>
    </Popconfirm>
  )
}
