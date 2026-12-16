import { Navigate, Outlet, Route, Routes } from 'react-router'
import { FlashcardsLayout } from './components/FlashcardsLayout'
import { Frame } from './components/Frame'
import { Shell } from './components/Shell'
import { SENTENCES } from './features'
import { AuthPage } from './pages/AuthPage'
import { BlanksDeckPage } from './pages/BlanksDeckPage'
import { BlanksPage } from './pages/BlanksPage'
import { BlanksRoundPage } from './pages/BlanksRoundPage'
import { DeckPage } from './pages/DeckPage'
import { DecksPage } from './pages/DecksPage'
import { FlipChoicePage } from './pages/FlipChoicePage'
import { FlipPage } from './pages/FlipPage'
import { ForgotPasswordPage } from './pages/ForgotPasswordPage'
import { GrammarLessonPage } from './pages/GrammarLessonPage'
import { GrammarPage } from './pages/GrammarPage'
import { GrammarQuizPage } from './pages/GrammarQuizPage'
import { HomePage } from './pages/HomePage'
import { ImportDeckPage } from './pages/ImportDeckPage'
import { ImportPage } from './pages/ImportPage'
import { PlannedFeaturePage } from './pages/PlannedFeaturePage'
import { ProfilePage } from './pages/ProfilePage'
import { ProgressPage } from './pages/ProgressPage'
import { ReaderPage } from './pages/ReaderPage'
import { ReaderPracticePage } from './pages/ReaderPracticePage'
import { ReaderWordsPage } from './pages/ReaderWordsPage'
import { ResetPasswordPage } from './pages/ResetPasswordPage'
import { ReviewPage } from './pages/ReviewPage'
import { SpellingPage } from './pages/SpellingPage'
import { StoryPage } from './pages/StoryPage'
import { StudyPage } from './pages/StudyPage'
import { SuggestedDecksPage } from './pages/SuggestedDecksPage'
import { useSession } from './session'

export default function App() {
  return (
    <Routes>
      <Route element={<SignedOut />}>
        <Route path="/login" element={<AuthPage key="login" mode="login" />} />
        <Route path="/register" element={<AuthPage key="register" mode="register" />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      </Route>
      <Route path="/reset-password" element={<ResetPasswordPage />} />
      <Route element={<SignedIn />}>
        <Route element={<Shell />}>
          <Route index element={<HomePage />} />
          <Route path="/cards" element={<FlashcardsLayout />}>
            <Route index element={<StudyPage />} />
            <Route path="decks" element={<DecksPage />} />
            <Route path="progress" element={<ProgressPage />} />
          </Route>
          <Route path="/cards/suggested" element={<SuggestedDecksPage />} />
          <Route path="/cards/import" element={<ImportDeckPage />} />
          <Route path="/cards/decks/:deckId" element={<DeckPage />} />
          <Route path="/cards/decks/:deckId/flip" element={<FlipChoicePage />} />
          <Route path="/cards/decks/:deckId/import" element={<ImportPage />} />
          <Route path="/reader" element={<ReaderPage />} />
          <Route path="/reader/stories/:language/:story" element={<StoryPage />} />
          <Route path="/reader/words/:language" element={<ReaderWordsPage />} />
          <Route path="/sentences" element={<PlannedFeaturePage key="sentences" feature={SENTENCES} />} />
          <Route path="/blanks" element={<BlanksPage />} />
          <Route path="/blanks/:deckId" element={<BlanksDeckPage />} />
          <Route path="/blanks/spelling/:spelling" element={<SpellingPage />} />
          <Route path="/blanks/spelling/:spelling/:deckId" element={<BlanksDeckPage />} />
          <Route path="/grammar" element={<GrammarPage />} />
          <Route path="/grammar/:lessonId" element={<GrammarLessonPage />} />
          <Route path="/profile" element={<ProfilePage />} />
        </Route>
        <Route path="/cards/decks/:deckId/flip/:amount" element={<FlipPage />} />
        <Route path="/cards/decks/:deckId/review" element={<ReviewPage />} />
        <Route path="/reader/words/:language/practice" element={<ReaderPracticePage />} />
        <Route path="/grammar/:lessonId/quiz" element={<GrammarQuizPage />} />
        <Route path="/blanks/missed" element={<BlanksRoundPage key="missed" />} />
        <Route path="/blanks/:deckId/:order" element={<BlanksRoundPage key="deck" />} />
        <Route path="/blanks/spelling/:spelling/:deckId/:order" element={<BlanksRoundPage key="spelling" />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

function SignedOut() {
  return useSession() ? <Navigate to="/" replace /> : <Outlet />
}

function SignedIn() {
  if (!useSession()) return <Navigate to="/login" replace />
  return (
    <Frame>
      <Outlet />
    </Frame>
  )
}
