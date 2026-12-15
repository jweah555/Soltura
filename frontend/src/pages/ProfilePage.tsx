import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { api } from '../api'
import { AutoplaySwitch } from '../components/AutoplaySwitch'
import { BarColorPicker } from '../components/BarColorPicker'
import { ErrorMessage } from '../components/ErrorMessage'
import { Flag } from '../components/Flag'
import { FlaggedCards } from '../components/FlaggedCards'
import { OfflineSettings } from '../components/OfflineSettings'
import { SaveOnTapSwitch } from '../components/SaveOnTapSwitch'
import { SignupsSwitch } from '../components/SignupsSwitch'
import { SoundsSwitch } from '../components/SoundsSwitch'
import { disableOffline } from '../offline/actions'
import { useOffline } from '../offline/store'
import { useLanguages, useMe } from '../queries'
import { setSession, useSession } from '../session'
import { LANGUAGE_NAMES, LANGUAGES, LEVELS, type Language, type Level } from '../types'

export function ProfilePage() {
  const session = useSession()
  const languages = useLanguages()
  const me = useMe()
  const { enabled, checkout } = useOffline()
  const logOut = useMutation({
    mutationFn: async () => {
      if (enabled) await disableOffline()
    },
    onSuccess: () => setSession(null),
  })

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
      <section className="panel">
        <h2>New cards per day</h2>
        <p className="muted">How many cards you start each day, across all your decks. Reviews don’t count.</p>
        <ErrorMessage error={me.error} onRetry={() => me.refetch()} />
        {me.data && <NewCardsForm perDay={me.data.newCardsPerDay} />}
      </section>
      <section className="panel">
        <h2>Audio</h2>
        <AutoplaySwitch />
        <SoundsSwitch />
      </section>
      <section className="panel">
        <h2>Reader</h2>
        <SaveOnTapSwitch />
      </section>
      <FlaggedCards />
      {me.data?.admin && (
        <section className="panel">
          <h2>Admin</h2>
          <SignupsSwitch />
        </section>
      )}
      <section className="panel">
        <h2>Menu color</h2>
        <BarColorPicker />
      </section>
      <section className="panel">
        <h2>Offline mode</h2>
        <OfflineSettings />
      </section>
      <section>
        <button type="button" disabled={checkout !== null || logOut.isPending} onClick={() => logOut.mutate()}>Log out</button>
        {checkout && <p className="hint">Turn off Study offline before you log out, so your ratings aren’t lost.</p>}
        <ErrorMessage error={logOut.error} />
      </section>
    </>
  )
}

function NewCardsForm({ perDay }: { perDay: number }) {
  const [value, setValue] = useState(String(perDay))
  const queryClient = useQueryClient()
  const save = useMutation({
    mutationFn: () => api.setNewCardsPerDay(Number(value)),
    onSuccess: (user) => {
      queryClient.setQueryData(['me'], user)
      return queryClient.invalidateQueries({ queryKey: ['progress'] })
    },
  })

  function submit(event: FormEvent) {
    event.preventDefault()
    save.mutate()
  }

  return (
    <form className="new-cards-form" onSubmit={submit}>
      <input
        type="number"
        aria-label="New cards per day"
        value={value}
        min={0}
        max={9999}
        required
        onChange={(event) => setValue(event.target.value)}
      />
      <button type="submit" className="primary" disabled={save.isPending || value === String(perDay)}>Save</button>
      {save.isSuccess && value === String(perDay) && <span role="status">Saved</span>}
      <ErrorMessage error={save.error} />
    </form>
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
