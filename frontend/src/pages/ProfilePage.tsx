import { useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '../api'
import { ErrorMessage } from '../components/ErrorMessage'
import { Flag } from '../components/Flag'
import { useLanguages } from '../queries'
import { setSession, useSession } from '../session'
import { LANGUAGE_NAMES, LANGUAGES, LEVELS, type Language, type Level } from '../types'

export function ProfilePage() {
  const session = useSession()
  const languages = useLanguages()

  return (
    <>
      <h1>{session?.user.displayName}</h1>
      <p className="muted">{session?.user.email}</p>
      <section>
        <h2>Languages you’re learning</h2>
        {languages.isPending && <p className="muted">Loading languages…</p>}
        <ErrorMessage error={languages.error} onRetry={() => languages.refetch()} />
        {languages.data && (
          <ul className="language-cards">
            {LANGUAGES.map((language) => (
              <LanguageCard
                key={language}
                language={language}
                level={languages.data.find((entry) => entry.language === language)?.level}
              />
            ))}
          </ul>
        )}
      </section>
      <section>
        <button type="button" onClick={() => setSession(null)}>Log out</button>
      </section>
    </>
  )
}

function LanguageCard({ language, level }: { language: Language; level?: Level }) {
  const queryClient = useQueryClient()
  const save = useMutation({
    mutationFn: async (next: Level | null) => {
      if (next === null) await api.removeLanguage(language)
      else if (level) await api.updateLanguage(language, next)
      else await api.addLanguage(language, next)
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['languages'] }),
  })
  const name = LANGUAGE_NAMES[language]

  return (
    <li className="language-card" data-active={Boolean(level)}>
      <Flag language={language} size={52} />
      <strong>{name}</strong>
      {level ? (
        <>
          <label>
            Level
            <select value={level} disabled={save.isPending} onChange={(event) => save.mutate(event.target.value as Level)}>
              {LEVELS.map((option) => <option key={option}>{option}</option>)}
            </select>
          </label>
          <button type="button" className="quiet" disabled={save.isPending} onClick={() => save.mutate(null)}>
            Stop learning
          </button>
        </>
      ) : (
        <button type="button" disabled={save.isPending} aria-label={`Start learning ${name}`} onClick={() => save.mutate('A1')}>
          Start learning
        </button>
      )}
      <ErrorMessage error={save.error} />
    </li>
  )
}
