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
  {
    id: 'spanish-to-english',
    language: 'EN',
    title: 'Ya sabes más inglés de lo que crees',
    summary: 'Seis reglas para convertir palabras del español al inglés',
    length: '9 minutes',
    video: '/grammar/spanish-to-english.mp4',
    poster: '/grammar/spanish-to-english.jpg',
    points: [
      {
        title: '1. Palabras con -al',
        rule: 'Se escriben igual, pero la fuerza cambia.',
        examples: [
          { text: 'animal', meaning: 'animal' },
          { text: 'hospital', meaning: 'hospital' },
          { text: 'current', meaning: 'actual (¡cuidado!: «actual» en inglés significa «real»)' },
        ],
      },
      {
        title: '2. De -ario a -ary',
        rule: 'Quita «io» y pon «y».',
        examples: [
          { text: 'salary', meaning: 'salario' },
          { text: 'secretary', meaning: 'secretario' },
          { text: 'calendar', meaning: 'calendario (no sigue la regla)' },
        ],
      },
      {
        title: '3. Quita la última vocal',
        rule: 'Muchas palabras pierden la «o» o la «a» del final.',
        examples: [
          { text: 'map', meaning: 'mapa' },
          { text: 'document', meaning: 'documento' },
          { text: 'The plant is perfect.', meaning: 'La planta es perfecta.' },
        ],
      },
      {
        title: '4. Una letra, varios sonidos',
        rule: 'La «a» y la «i» cambian de sonido. La «b» y la «v» suenan diferente.',
        examples: [
          { text: 'cat, table, panda', meaning: 'gato, mesa, panda' },
          { text: 'fish, tiger', meaning: 'pez, tigre' },
          { text: 'bat, vampire', meaning: 'murciélago, vampiro' },
        ],
      },
      {
        title: '5. -ante y -ente',
        rule: 'Quita la última «e».',
        examples: [
          { text: 'elegant', meaning: 'elegante' },
          { text: 'president', meaning: 'presidente' },
          { text: 'interesting', meaning: 'interesante (no sigue la regla)' },
        ],
      },
      {
        title: 'Los dos sonidos de -ant y -ent',
        rule: 'Suenan fuerte cuando la fuerza cae en la terminación. Si no, suenan suave, casi igual.',
        examples: [
          { text: 'ant, plant, tent, event', meaning: 'fuerte: hormiga, planta, carpa, evento' },
          { text: 'elephant, elegant, president, intelligent', meaning: 'suave: elefante, elegante, presidente, inteligente' },
        ],
      },
      {
        title: '6. De -mente a -ly',
        rule: 'Toma la palabra en inglés y agrega -ly.',
        examples: [
          { text: 'finally', meaning: 'finalmente' },
          { text: 'perfectly', meaning: 'perfectamente' },
          { text: 'currently', meaning: 'actualmente (¡cuidado!: «actually» significa «en realidad»)' },
        ],
      },
    ],
  },
]
