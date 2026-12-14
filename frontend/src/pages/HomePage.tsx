import { ArrowRight } from 'lucide-react'
import { Link } from 'react-router'
import { ErrorMessage } from '../components/ErrorMessage'
import { FeatureArt } from '../components/FeatureArt'
import { WeekStrip } from '../components/WeekStrip'
import { FEATURES, type Feature } from '../features'
import { useProgress } from '../queries'
import { useSession } from '../session'
import { studyCounts } from '../studyCounts'

export function HomePage() {
  const session = useSession()
  const progress = useProgress()
  const ready = progress.data && studyCounts(progress.data).ready

  function status(feature: Feature) {
    if (!feature.ready) return 'Coming soon'
    if (feature.id !== 'flashcards') return 'Open'
    return flashcardStatus()
  }

  function flashcardStatus() {
    if (ready === undefined) return 'Open'
    if (ready === 0) return 'Nothing due right now'
    return ready === 1 ? '1 card ready' : `${ready} cards ready`
  }

  return (
    <>
      <p className="greeting">Hi, {session?.user.firstName ?? session?.user.displayName}</p>
      <h1>What do you want to practice?</h1>
      <ul className="features">
        {FEATURES.map((feature) => (
          <li key={feature.id}>
            <Link to={feature.path} className={`feature ${feature.id}`}>
              <FeatureArt feature={feature.id} />
              <span className="feature-text">
                <strong>{feature.name}</strong>
                <span>{feature.tagline}</span>
              </span>
              <span className="feature-status">
                {status(feature)}
                <ArrowRight aria-hidden size={18} />
              </span>
            </Link>
          </li>
        ))}
      </ul>
      <ErrorMessage error={progress.error} onRetry={() => progress.refetch()} />
      {progress.data && <WeekStrip progress={progress.data} />}
    </>
  )
}
