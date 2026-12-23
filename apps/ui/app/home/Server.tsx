import { MoveApp } from '../components/MoveApp'
import { SERVER_URL } from '../lib/urls'
import type { Copy } from './copy'

/** Hamur Server, and the prompt that moves an app to it. */
export function Server({ t }: { t: Pick<Copy, 'server' | 'move' | 'copied'> }) {
  return (
    <div className="hm-server">
      <div>
        <h2>Hamur Server</h2>
        <p className="hm-lead">{t.server.lead}</p>
        <p className="hm-lead">{t.server.need}</p>
        <p className="hm-buttons">
          <a href={SERVER_URL} className="u-btn" data-variant="primary">
            {t.server.go}
          </a>
          <a href="/integrations/hamur-server" className="u-btn" data-size="lg">
            {t.server.both}
          </a>
        </p>
      </div>
      <MoveApp t={t} />
    </div>
  )
}
