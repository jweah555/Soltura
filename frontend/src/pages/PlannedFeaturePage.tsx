import { FeatureArt } from '../components/FeatureArt'
import type { Feature } from '../features'

export function PlannedFeaturePage({ feature }: { feature: Feature }) {
  return (
    <>
      <header className={`hero ${feature.id}`}>
        <div>
          <h1>{feature.name}</h1>
          <p>{feature.tagline}</p>
        </div>
        <FeatureArt feature={feature.id} />
      </header>
      <section>
        <h2>Coming soon</h2>
        <p className="muted">This part of Soltura isn’t built yet. Here’s what it will do.</p>
        <ul className="parts">
          {feature.parts.map(({ name, description, icon: Icon }) => (
            <li key={name}>
              <span className={`part-icon ${feature.id}`}><Icon aria-hidden size={22} /></span>
              <strong>{name}</strong>
              <span className="muted">{description}</span>
            </li>
          ))}
        </ul>
      </section>
    </>
  )
}
