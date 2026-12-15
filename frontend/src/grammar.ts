import type { Language } from './types'

export interface GrammarExample {
  text: string
  meaning: string
}

export interface GrammarPoint {
  title: string
  rule: string
  examples: GrammarExample[]
}

export interface GrammarLesson {
  id: string
  language: Language
  title: string
  summary: string
  length: string
  video: string
  poster: string
  points: GrammarPoint[]
}

// Add a lesson here and it appears in the Grammar tab.
// `video` can be a file in public/grammar or a full web address.
export const GRAMMAR_LESSONS: GrammarLesson[] = [
  {
    id: 'ser-vs-estar',
    language: 'ES',
    title: 'Ser vs. estar',
    summary: 'Two verbs that both mean “to be”',
    length: '37 seconds',
    video: '/grammar/ser-vs-estar.mp4',
    poster: '/grammar/ser-vs-estar.jpg',
    points: [
      {
        title: 'Ser: what something is',
        rule: 'Use ser to say what someone or something is like.',
        examples: [
          { text: 'El gato es negro.', meaning: 'The cat is black.' },
          { text: 'Ana es alta.', meaning: 'Ana is tall.' },
        ],
      },
      {
        title: 'Estar: how it feels, or where it is',
        rule: 'Use estar for feelings, conditions and places.',
        examples: [
          { text: 'El gato está en la mesa.', meaning: 'The cat is on the table.' },
          { text: 'Ana está cansada.', meaning: 'Ana is tired.' },
        ],
      },
      {
        title: 'Be careful: the verb can change the meaning',
        rule: 'Some words mean one thing with ser and another with estar.',
        examples: [
          { text: 'Ana es aburrida.', meaning: 'Ana is boring.' },
          { text: 'Ana está aburrida.', meaning: 'Ana is bored.' },
        ],
      },
    ],
  },
]
