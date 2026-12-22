import { useClientRoute } from '../../hooks'
import { useClientView } from '../../hooks/useClientView'
import { ClientTabs } from '../../components'
import Results from './Results'
import { JourneyLinks } from '../journey/JourneyLinks'
import BlueprintPage from '../blueprint/BlueprintPage'

/**
 * A client's Blueprint (/clients/:client/blueprint) or Results
 * (/clients/:client/results), under the client's tabs. With the
 * platform's Client view on, Results keeps to what the client has been shown.
 */
export default function ClientPage({ results = false }) {
  const { client } = useClientRoute()
  const { clientView } = useClientView()
  return (
    <>
      <ClientTabs client={client} />
      {results ? <Results clientView={clientView} /> : <JourneyLinks client={client}><BlueprintPage backTo="/clients" /></JourneyLinks>}
    </>
  )
}
