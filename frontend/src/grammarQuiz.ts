import { shuffled } from './blanks'

export interface QuizQuestion {
  /** The chapter of the video that teaches it. */
  chapter: number
  /** Also identifies the question, so no two in a lesson can be the same. */
  prompt: string
  answer: string
  wrong: string[]
  /** Shown after answering. */
  why: string
}

export const QUIZ_SIZE = 10

type Row = [prompt: string, answer: string, wrong: string[], why: string]
const chapter = (number: number, rows: Row[]): QuizQuestion[] =>
  rows.map(([prompt, answer, wrong, why]) => ({ chapter: number, prompt, answer, wrong, why }))

const SPANISH_TO_ENGLISH: QuizQuestion[] = [
  ...chapter(1, [
    ['¿Cómo se escribe «animal» en inglés?', 'animal', ['animale', 'animel', 'anymal'], 'Muchas palabras con -al se escriben igual en los dos idiomas.'],
    ['¿Dónde va la fuerza en «animal» cuando hablas inglés?', 'AN-i-mal', ['an-I-mal', 'an-i-MAL'], 'En español la fuerza va al final. En inglés, en esta palabra, va al principio.'],
    ['¿Dónde va la fuerza en «hospital» cuando hablas inglés?', 'HOS-pi-tal', ['hos-PI-tal', 'hos-pi-TAL'], 'En español la fuerza va al final. En inglés, en esta palabra, va al principio.'],
    ['¿Dónde va la fuerza en «festival» cuando hablas inglés?', 'FES-ti-val', ['fes-TI-val', 'fes-ti-VAL'], 'En español la fuerza va al final. En inglés, en esta palabra, va al principio.'],
    ['Muchas palabras con -al se escriben igual en inglés. ¿Qué cambia?', 'La fuerza y el sonido', ['La última letra', 'La primera letra', 'No cambia nada'], 'Se escriben igual, pero no suenan igual.'],
    ['¿Cómo suena la «i» de «final» en inglés?', 'ai', ['i', 'ei', 'u'], 'En inglés se dice FI-nal, con la «i» como «ai».'],
    ['En inglés, ¿qué significa «actual»?', 'real', ['de ahora', 'antiguo', 'próximo'], '«Actual» engaña: en inglés significa «real».'],
    ['¿Cómo se dice «el presidente actual»?', 'the current president', ['the actual president', 'the final president', 'the natural president'], 'Para decir «actual», en el sentido de «ahora», se usa «current».'],
    ['¿Cómo se escribe «natural» en inglés?', 'natural', ['naturel', 'naturale', 'naturary'], 'Termina en -al, así que se escribe igual.'],
    ['Usa la regla con una palabra nueva: ¿cómo se escribe «central» en inglés?', 'central', ['centrel', 'centrale', 'centrary'], 'Termina en -al, así que se escribe igual.'],
    ['¿Cuál de estas palabras se escribe igual en español y en inglés?', 'digital', ['calendario', 'planta', 'elegante'], '«Digital» termina en -al. En inglés, las otras son «calendar», «plant» y «elegant».'],
  ]),
  ...chapter(2, [
    ['¿Cómo se dice «salario» en inglés?', 'salary', ['salario', 'salarie', 'salar'], 'La terminación -ario cambia a -ary: salario, salary.'],
    ['¿Cómo se dice «secretario» en inglés?', 'secretary', ['secretario', 'secretarie', 'secreter'], 'La terminación -ario cambia a -ary: secretario, secretary.'],
    ['Escribes tus secretos en un diario. ¿Cómo se dice «diario»?', 'diary', ['dairy', 'diarie', 'diar'], 'Se escribe «diary». ¡Cuidado! «Dairy» significa «lácteo».'],
    ['¿Cómo se dice «imaginario» en inglés?', 'imaginary', ['imaginario', 'imaginar', 'imaginery'], 'La terminación -ario cambia a -ary: imaginario, imaginary.'],
    ['¿Cómo se dice «calendario» en inglés?', 'calendar', ['calendary', 'calendario', 'calender'], '«Calendario» no sigue la regla: no lleva «y».'],
    ['Muchas palabras con -ario terminan en inglés en…', '-ary', ['-arie', '-ario', '-ery'], 'Quitas «io» y pones «y».'],
    ['¿Dónde va la fuerza en «salary»?', 'SAL-a-ry', ['sal-A-ry', 'sal-a-RY'], 'En español es sa-LA-rio. En inglés, la fuerza va al principio.'],
    ['¿Dónde va la fuerza en «imaginary»?', 'i-MAG-i-nar-y', ['I-mag-i-nar-y', 'i-mag-i-NAR-y', 'i-mag-i-nar-Y'], 'En inglés, la fuerza va en la segunda sílaba: MAG.'],
    ['Usa la regla con una palabra nueva: ¿cómo se dice «primario»?', 'primary', ['primario', 'primar', 'primery'], 'La terminación -ario cambia a -ary: primario, primary.'],
    ['Usa la regla con una palabra nueva: ¿cómo se dice «solitario»?', 'solitary', ['solitario', 'solitar', 'solitery'], 'La terminación -ario cambia a -ary: solitario, solitary.'],
    ['¿Cuál de estas palabras NO sigue la regla de -ario a -ary?', 'calendario', ['salario', 'secretario', 'imaginario'], 'En inglés es «calendar», sin «y».'],
  ]),
  ...chapter(3, [
    ['¿Cómo se dice «mapa» en inglés?', 'map', ['mapa', 'mape', 'mapo'], 'Quitas la última vocal: mapa, map.'],
    ['¿Cómo se dice «planta» en inglés?', 'plant', ['planta', 'plante', 'planty'], 'Quitas la última vocal: planta, plant.'],
    ['¿Cómo se dice «artista» en inglés?', 'artist', ['artista', 'artisty', 'artisto'], 'Quitas la última vocal: artista, artist.'],
    ['¿Cómo se dice «documento» en inglés?', 'document', ['documento', 'documente', 'documenty'], 'Quitas la última vocal: documento, document.'],
    ['¿Qué palabra en inglés significa «el», «la», «los» y «las»?', 'the', ['is', 'they', 'and'], 'En inglés hay una sola palabra para las cuatro: «the».'],
    ['Para decir el primer sonido de «the», ¿dónde pones la lengua?', 'Entre los dientes', ['Contra la garganta', 'Debajo de los dientes de abajo', 'Fuera, sobre el labio de abajo'], 'La lengua va entre los dientes.'],
    ['¿Cómo se dice «La planta es perfecta»?', 'The plant is perfect.', ['The planta is perfecta.', 'The plant the perfect.', 'Is the plant perfecta.'], 'La = the, planta = plant, es = is, perfecta = perfect.'],
    ['Completa la oración: «The cat ___ perfect.»', 'is', ['the', 'es', 'and'], '«Es» se dice «is»: The cat is perfect.'],
    ['¿Cómo se dicen «perfecto» y «perfecta» en inglés?', 'perfect, para los dos', ['perfecto y perfecta', 'perfect y perfecta', 'perfecty, para los dos'], 'En inglés, el adjetivo no cambia.'],
    ['Usa la regla con una palabra nueva: ¿cómo se dice «momento»?', 'moment', ['momento', 'momente', 'momenty'], 'Quitas la última vocal: momento, moment.'],
    ['Usa la regla con una palabra nueva: ¿cómo se dice «problema»?', 'problem', ['problema', 'probleme', 'problemy'], 'Quitas la última vocal: problema, problem.'],
  ]),
  ...chapter(4, [
    ['¿Cómo suena la «a» de «table»?', 'ei', ['a', 'i', 'o'], 'En «table», la «a» suena como «ei».'],
    ['¿Cómo suena la «a» de «cat»?', 'Entre «a» y «e»', ['Como «ei»', 'Como «o»', 'Como «u»'], 'En «cat», es un sonido entre «a» y «e».'],
    ['¿Cómo es la última «a» de «panda» en inglés?', 'Muy débil', ['Muy fuerte', 'Como «ei»', 'Como «ai»'], 'La última «a» casi no se oye.'],
    ['¿En qué palabra suena la «i» como «ai»?', 'tiger', ['fish', 'animal', 'hospital'], 'En «tiger», la «i» suena como «ai».'],
    ['La «i» de «final» suena como la «i» de…', 'tiger', ['fish', 'festival', 'hospital'], 'En «final» y en «tiger», la «i» suena como «ai».'],
    ['¿Cómo es la «i» de «fish»?', 'Corta y relajada', ['Larga y fuerte', 'Como «ai»', 'No se oye'], 'En «fish», la «i» es corta y relajada.'],
    ['En inglés, la «b» y la «v»…', 'son dos sonidos diferentes', ['suenan igual', 'no se pronuncian', 'solo cambian al final de la palabra'], 'Para la «b» se tocan los labios. Para la «v», no.'],
    ['¿Qué haces para decir la «b» de «bat»?', 'Juntar los labios', ['Poner los dientes sobre el labio', 'Poner la lengua entre los dientes', 'Abrir mucho la boca'], 'Para la «b», los labios se tocan.'],
    ['¿Qué haces para decir la «v» de «vampire»?', 'Poner los dientes de arriba sobre el labio de abajo', ['Juntar los labios', 'Poner la lengua entre los dientes', 'Tocar el paladar con la lengua'], 'Los dientes de arriba van sobre el labio de abajo, y el sonido vibra.'],
    ['¿Cuál de estas palabras empieza con los labios juntos?', 'bat', ['vampire', 'fish', 'tiger'], 'La «b» de «bat» se dice juntando los labios.'],
    ['Según el video, ¿cuál es la mejor forma de aprender los sonidos?', 'Escuchar mucho', ['Memorizarlos todos', 'Leer sin escuchar', 'Pronunciar como en español'], 'Escucha mucho, y confía en tu oído.'],
  ]),
  ...chapter(5, [
    ['¿Cómo se dice «elegante» en inglés?', 'elegant', ['elegante', 'elegent', 'eleganty'], 'Solo quitas la última «e»: elegante, elegant.'],
    ['¿Cómo se dice «inteligente» en inglés?', 'intelligent', ['inteligent', 'intelligente', 'intelligant'], 'Quitas la última «e». En inglés se escribe con doble «l».'],
    ['¿Cómo se dice «presidente» en inglés?', 'president', ['presidente', 'presidant', 'presidenty'], 'Solo quitas la última «e»: presidente, president.'],
    ['¿Cómo se dice «restaurante» en inglés?', 'restaurant', ['restaurante', 'restaurent', 'restauranty'], 'Solo quitas la última «e»: restaurante, restaurant.'],
    ['¿Cómo se dice «interesante» en inglés?', 'interesting', ['interesant', 'interesante', 'interestant'], '«Interesante» no sigue la regla.'],
    ['¿Qué letra quitas en las palabras con -ante y -ente?', 'La última «e»', ['La «n»', 'La «t»', 'La primera vocal'], 'Las terminaciones quedan así: -ant y -ent.'],
    ['¿Cómo se dice «El presidente es elegante»?', 'The president is elegant.', ['The presidente is elegante.', 'The president the elegant.', 'The president is elegante.'], 'El = the, presidente = president, es = is, elegante = elegant.'],
    ['¿Dónde va la fuerza en «president»?', 'PRES-i-dent', ['pres-I-dent', 'pres-i-DENT'], 'En español es pre-si-DEN-te. En inglés, la fuerza va al principio.'],
    ['¿Dónde va la fuerza en «intelligent»?', 'in-TEL-li-gent', ['IN-tel-li-gent', 'in-tel-LI-gent', 'in-tel-li-GENT'], 'En inglés, la fuerza va en la segunda sílaba: TEL.'],
    ['¿En qué palabra tiene -ant el sonido fuerte?', 'plant', ['elephant', 'elegant', 'restaurant'], 'En «plant», la fuerza cae en -ant. En las otras palabras cae al principio, y -ant suena suave.'],
    ['¿En qué palabra tiene -ent el sonido suave?', 'president', ['tent', 'event', 'went'], 'En «president», la fuerza cae al principio: PRES-i-dent. Por eso -ent suena suave.'],
    ['¿Cuándo tienen -ant y -ent el sonido fuerte?', 'Cuando la fuerza cae en la terminación', ['Cuando la palabra es larga', 'Siempre', 'Nunca'], 'Por ejemplo: «plant» y «event». En las palabras largas casi siempre son suaves.'],
    ['Cuando son suaves, -ant y -ent…', 'suenan casi igual', ['no se pronuncian', 'suenan como -ly', 'suenan como en español'], 'Compara «elephant» y «president»: se escriben diferente, pero suenan casi igual.'],
    ['Usa la regla con una palabra nueva: ¿cómo se dice «urgente»?', 'urgent', ['urgente', 'urgant', 'urgenty'], 'Solo quitas la última «e»: urgente, urgent.'],
    ['Usa la regla con una palabra nueva: ¿cómo se dice «permanente»?', 'permanent', ['permanente', 'permanant', 'permanenty'], 'Solo quitas la última «e»: permanente, permanent.'],
  ]),
  ...chapter(6, [
    ['¿Cómo se dice «finalmente» en inglés?', 'finally', ['finaly', 'finalment', 'finalmently'], 'Final + ly = finally, con doble «l».'],
    ['¿Cómo se dice «perfectamente» en inglés?', 'perfectly', ['perfectaly', 'perfectment', 'perfectely'], 'Perfect + ly = perfectly.'],
    ['¿Cómo se dice «exactamente» en inglés?', 'exactly', ['exactaly', 'exactment', 'exactely'], 'Exact + ly = exactly.'],
    ['¿Cómo se dice «naturalmente» en inglés?', 'naturally', ['naturaly', 'naturalment', 'naturalmently'], 'Natural + ly = naturally, con doble «l».'],
    ['¿Cómo se dice «actualmente» en inglés?', 'currently', ['actually', 'actualment', 'finally'], '«Actually» engaña: significa «en realidad».'],
    ['En inglés, ¿qué significa «actually»?', 'en realidad', ['actualmente', 'finalmente', 'exactamente'], '«Actualmente» se dice «currently».'],
    ['Muchas palabras con -mente terminan en inglés en…', '-ly', ['-ment', '-ary', '-ent'], 'Tomas la palabra en inglés y agregas -ly.'],
    ['¿Cómo se dice «Naturalmente, el presidente es inteligente»?', 'Naturally, the president is intelligent.', ['Natural, the president is intelligent.', 'Naturalment, the president is intelligent.', 'Naturally, the president the intelligent.'], 'Naturalmente = naturally, es = is, inteligente = intelligent.'],
    ['¿Dónde va la fuerza en «exactly»?', 'ex-ACT-ly', ['EX-act-ly', 'ex-act-LY'], 'En inglés, la fuerza va en la segunda sílaba: ACT.'],
    ['Usa la regla con una palabra nueva: «general» se escribe igual en inglés. ¿Cómo se dice «generalmente»?', 'generally', ['generaly', 'generalment', 'generalmently'], 'General + ly = generally, con doble «l».'],
    ['Usa dos reglas: si «reciente» es «recent», ¿cómo se dice «recientemente»?', 'recently', ['recentely', 'recentment', 'recientely'], 'Recent + ly = recently.'],
  ]),
]

/** Quizzes by lesson id. */
export const QUIZZES: Partial<Record<string, QuizQuestion[]>> = {
  'spanish-to-english': SPANISH_TO_ENGLISH,
}

const storageKey = (lessonId: string) => `soltura.quiz.${lessonId}`

function seenPrompts(lessonId: string): string[] {
  try {
    const seen: unknown = JSON.parse(localStorage.getItem(storageKey(lessonId)) ?? '[]')
    return Array.isArray(seen) ? seen.filter((prompt) => typeof prompt === 'string') : []
  } catch {
    return []
  }
}

/** Random questions from every chapter. The ones this person hasn't had yet come first. */
export function pickQuiz(lessonId: string): QuizQuestion[] {
  const questions = QUIZZES[lessonId] ?? []
  const seen = new Set(seenPrompts(lessonId))
  const chapters = shuffled([...new Set(questions.map(({ chapter }) => chapter))]).map((number) =>
    shuffled(questions.filter(({ chapter }) => chapter === number))
      .sort((a, b) => Number(seen.has(a.prompt)) - Number(seen.has(b.prompt))),
  )
  const longest = Math.max(0, ...chapters.map(({ length }) => length))
  const turns = Array.from({ length: longest }, (_, turn) => chapters.flatMap((pool) => pool[turn] ?? [])).flat()
  return shuffled(turns.slice(0, QUIZ_SIZE))
}

/** Remembers a question on this device. Once a whole chapter has been seen, that chapter starts over. */
export function markSeen(lessonId: string, question: QuizQuestion) {
  const seen = new Set(seenPrompts(lessonId)).add(question.prompt)
  const same = (QUIZZES[lessonId] ?? []).filter(({ chapter }) => chapter === question.chapter)
  if (same.every(({ prompt }) => seen.has(prompt))) {
    for (const { prompt } of same) if (prompt !== question.prompt) seen.delete(prompt)
  }
  localStorage.setItem(storageKey(lessonId), JSON.stringify([...seen]))
}
