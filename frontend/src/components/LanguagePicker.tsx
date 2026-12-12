import { LANGUAGE_NAMES, LANGUAGES, type Language } from '../types'
import { Flag } from './Flag'

interface Props {
  value: Language
  onChange: (language: Language) => void
}

export function LanguagePicker({ value, onChange }: Props) {
  return (
    <fieldset className="language-picker">
      <legend>Language</legend>
      {LANGUAGES.map((language) => (
        <label key={language}>
          <input
            type="radio"
            name="language"
            value={language}
            checked={value === language}
            onChange={() => onChange(language)}
          />
          <Flag language={language} size={32} />
          {LANGUAGE_NAMES[language]}
        </label>
      ))}
    </fieldset>
  )
}
