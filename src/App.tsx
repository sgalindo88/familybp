import { useEffect } from 'react'
import { useData } from './data/useData'
import { Graphs } from './features/Graphs'
import { History } from './features/History'
import { Home } from './features/Home'
import { People, PersonForm } from './features/People'
import { ReadingForm } from './features/ReadingForm'
import { Result } from './features/Result'
import { Settings } from './features/Settings'
import { WeekCheck } from './features/WeekCheck'
import { DISCLAIMER } from './domain/classify'
import { useRoute } from './router'

export function App() {
  const [screen, id] = useRoute()
  const data = useData()
  useEffect(() => {
    // Braces matter: some browsers return a promise from scrollTo, which is not a cleanup function.
    window.scrollTo(0, 0)
  }, [screen, id])
  if (!data) return <main className="app" aria-busy="true" />

  const render = () => {
    if (screen === 'person') return <PersonForm key={id} data={data} id={id} />
    if (screen === 'settings') return <Settings data={data} />
    if (screen === 'people') return <People data={data} />
    const { person } = data
    if (!person) return <Home data={data} />
    const own = data.readings.filter((r) => r.personId === person.id)
    switch (screen) {
      case 'new': return <ReadingForm key={person.id} person={person} data={data} />
      case 'edit': return <ReadingForm key={id} person={person} data={data} id={id} />
      case 'result': return <Result data={data} id={id} />
      case 'graphs': return <Graphs key={person.id} data={data} person={person} readings={own} />
      case 'history': return <History data={data} person={person} readings={own} />
      case 'check': return <WeekCheck data={data} person={person} readings={own} />
      default: return <Home data={data} />
    }
  }

  return (
    <main className="app">
      {render()}
      <footer className="disclaimer">{DISCLAIMER}</footer>
    </main>
  )
}
