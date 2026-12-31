import { ProviderSettings } from '../components/Provider'
import { useContext } from 'react'
import { Monitor, ShieldCheck, Database } from 'lucide-react'
import { Theme, ThemeSwitch } from '../components/UI'
import { projects } from '../services/client'
import { useResource } from '../hooks/useResource'
export default function Settings() {
  const { dark } = useContext(Theme)
  const { data, error, retry } = useResource(projects.health)
  return (
    <>
      <div className="eyebrow">Preferences</div>
      <h1>Settings</h1>
      <section className="panel settings-list">
        <div>
          <Monitor />
          <div>
            <h2>Appearance</h2>
            <p>{dark ? 'Dark' : 'Light'} mode is selected for this browser.</p>
          </div>
          <ThemeSwitch />
        </div>
        <div>
          <ShieldCheck />
          <div>
            <h2>Anonymous workspace</h2>
            <p>
              Your projects are stored in the configured database. A private cookie gives this browser
              profile access for one year. Clearing cookies, changing hostnames or switching browsers
              will open a different workspace. There is no account recovery in this workspace.
            </p>
          </div>
        </div>
        <div>
          <Database />
          <div>
            <h2>Database connection</h2>
            <p role="status">
              {error ||
                (data?.database === 'connected'
                  ? 'Connected to the BriefReady API.'
                  : 'Checking connection…')}
            </p>
          </div>
          <button className="text-link" onClick={retry}>
            Check again
          </button>
        </div>
        <ProviderSettings />
      </section>
    </>
  )
}
