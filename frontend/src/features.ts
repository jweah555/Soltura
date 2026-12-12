import {
  AudioLines,
  BookOpen,
  ChartNoAxesColumn,
  Ear,
  FileText,
  Keyboard,
  Layers,
  Library,
  ListChecks,
  MessageCircle,
  PencilLine,
  Play,
  RotateCcw,
  TextCursorInput,
  WholeWord,
  type LucideIcon,
} from 'lucide-react'

export interface SubFeature {
  name: string
  description: string
  icon: LucideIcon
  path?: string
}

export interface Feature {
  id: 'flashcards' | 'reader' | 'sentences' | 'blanks'
  name: string
  navName: string
  path: string
  tagline: string
  icon: LucideIcon
  ready: boolean
  parts: SubFeature[]
}

export const FLASHCARDS: Feature = {
  id: 'flashcards',
  name: 'Flashcards',
  navName: 'Cards',
  path: '/cards',
  tagline: 'Review each word just before you would forget it.',
  icon: Layers,
  ready: true,
  parts: [
    { name: 'Study', description: 'Cards that are ready now', icon: Play, path: '/cards' },
    { name: 'Decks', description: 'Create decks and add cards', icon: Layers, path: '/cards/decks' },
    { name: 'Progress', description: 'Your streak and what you have learned', icon: ChartNoAxesColumn, path: '/cards/progress' },
  ],
}

export const READER: Feature = {
  id: 'reader',
  name: 'Reader',
  navName: 'Reader',
  path: '/reader',
  tagline: 'Read real texts and tap any word you don’t know.',
  icon: BookOpen,
  ready: false,
  parts: [
    { name: 'Library', description: 'Every text you are reading, with your place saved', icon: Library },
    { name: 'Import a text', description: 'Paste an article or story to read it here', icon: FileText },
    { name: 'My words', description: 'Words you know and words you are still learning', icon: WholeWord },
  ],
}

export const SENTENCES: Feature = {
  id: 'sentences',
  name: 'Sentences',
  navName: 'Sentences',
  path: '/sentences',
  tagline: 'Hear whole sentences and repeat them until they feel natural.',
  icon: MessageCircle,
  ready: false,
  parts: [
    { name: 'Listen', description: 'Hear a sentence with its translation', icon: Ear },
    { name: 'Shadow', description: 'Speak along with the recording', icon: AudioLines },
    { name: 'Type', description: 'Translate the sentence in writing', icon: Keyboard },
    { name: 'Dictation', description: 'Write down exactly what you hear', icon: PencilLine },
  ],
}

export const BLANKS: Feature = {
  id: 'blanks',
  name: 'Fill in the blank',
  navName: 'Blanks',
  path: '/blanks',
  tagline: 'Find the missing word and learn it in a real sentence.',
  icon: TextCursorInput,
  ready: false,
  parts: [
    { name: 'Multiple choice', description: 'Pick the missing word from a few options', icon: ListChecks },
    { name: 'Type it', description: 'Write the missing word yourself', icon: Keyboard },
    { name: 'Common words first', description: 'Start with the words you’ll meet most often', icon: ChartNoAxesColumn },
    { name: 'Missed words', description: 'Practice the ones you got wrong', icon: RotateCcw },
  ],
}

export const FEATURES = [FLASHCARDS, READER, SENTENCES, BLANKS]
