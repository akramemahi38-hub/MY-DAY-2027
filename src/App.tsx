import { useEffect, useState } from 'react';
import { Bell, Menu } from 'lucide-react';
import type { PageId } from './types/database';
import { useTrackerData } from './hooks/useTrackerData';
import { useFirebaseAuth } from './hooks/useFirebaseAuth';
import { registerServiceWorker } from './lib/push';
import { NAV_ITEMS, Sidebar } from './components/Sidebar';
import { SaveStatusBar } from './components/SaveStatusBar';
import { RemindersDrawer } from './components/RemindersDrawer';
import { HomePage } from './pages/HomePage';
import { HabitsPage } from './pages/HabitsPage';
import { WorkoutsPage } from './pages/WorkoutsPage';
import { StatisticsPage } from './pages/StatisticsPage';
import { AuthPage } from './pages/AuthPage';

const VALID_PAGES = new Set<PageId>(['home', 'habits', 'workouts', 'stats']);

function getInitialRoute(): { page: PageId; showAuth: boolean } {
  if (typeof window === 'undefined') return { page: 'home', showAuth: false };
  const param = new URLSearchParams(window.location.search).get('page');
  if (param === 'auth' || param === 'login' || param === 'signup') {
    return { page: 'home', showAuth: true };
  }
  if (param && VALID_PAGES.has(param as PageId)) {
    return { page: param as PageId, showAuth: false };
  }
  return { page: 'home', showAuth: false };
}

export default function App() {
  const initial = getInitialRoute();
  const [activePage, setActivePage] = useState<PageId>(initial.page);
  const [showAuthPage, setShowAuthPage] = useState<boolean>(initial.showAuth);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [remindersOpen, setRemindersOpen] = useState(false);

  const firebaseAuth = useFirebaseAuth();
  const tracker = useTrackerData(firebaseAuth.user);

  useEffect(() => {
    registerServiceWorker();
  }, []);

  const syncUrl = (page: PageId, authOpen: boolean) => {
    if (typeof window === 'undefined') return;
    const url = new URL(window.location.href);
    if (authOpen) {
      url.searchParams.set('page', 'auth');
    } else if (page === 'home') {
      url.searchParams.delete('page');
    } else {
      url.searchParams.set('page', page);
    }
    window.history.replaceState({}, '', url.toString());
  };

  const handleSelectPage = (page: PageId) => {
    setShowAuthPage(false);
    setActivePage(page);
    syncUrl(page, false);
  };

  const handleOpenAuth = () => {
    setShowAuthPage(true);
    syncUrl(activePage, true);
  };

  const handleSignOut = async () => {
    return firebaseAuth.signOut();
  };

  const activeNavLabel = showAuthPage
    ? 'الحساب'
    : NAV_ITEMS.find((item) => item.id === activePage)?.label ?? 'الرئيسية';

  const hasActiveWorkout = tracker.workoutSessions.some((s) => s.status === 'active');
  const showAuthPrompt = !showAuthPage && activePage !== 'home' && firebaseAuth.authReady && !firebaseAuth.user;

  return (
    <div dir="rtl" className="min-h-dvh bg-[#080809] text-[#f5f5f4]">
      <Sidebar
        activePage={showAuthPage ? 'home' : activePage}
        onSelectPage={handleSelectPage}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        user={firebaseAuth.user}
        onOpenAuth={handleOpenAuth}
        onSignOut={() => {
          void handleSignOut();
        }}
        onOpenReminders={() => setRemindersOpen(true)}
        hasActiveWorkout={hasActiveWorkout}
      />

      {/* Mobile Header */}
      <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-[#1d1d22] bg-[#080809]/95 px-4 backdrop-blur-md lg:hidden">
        <button
          type="button"
          onClick={() => setMobileMenuOpen(true)}
          aria-label="فتح القائمة"
          className="flex h-10 w-10 items-center justify-center rounded-lg text-zinc-300 hover:bg-zinc-900 hover:text-white"
        >
          <Menu className="h-5 w-5" />
        </button>

        <span className="truncate text-sm font-semibold text-[#f5f5f4] whitespace-nowrap">
          {!showAuthPage && activePage === 'home' ? 'My Day' : activeNavLabel}
        </span>

        <button
          type="button"
          onClick={() => setRemindersOpen(true)}
          aria-label="التذكيرات"
          className="flex h-10 w-10 items-center justify-center rounded-lg text-zinc-300 hover:bg-zinc-900 hover:text-white"
        >
          <Bell className="h-5 w-5" />
        </button>
      </header>

      <main className="min-h-dvh lg:mr-64">
        {showAuthPage ? (
          <AuthPage
            user={firebaseAuth.user}
            authReady={firebaseAuth.authReady}
            onBackHome={() => handleSelectPage('home')}
            onSignInGoogle={firebaseAuth.signInWithGoogle}
            onSignInEmail={firebaseAuth.signInWithEmail}
            onSignUpEmail={firebaseAuth.signUpWithEmail}
            onResetPassword={firebaseAuth.resetPassword}
            onSignOut={handleSignOut}
          />
        ) : (
          <>
            {showAuthPrompt && (
              <div className="mx-auto max-w-5xl px-5 pt-6 sm:px-8">
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#27272e] bg-[#111114] px-4 py-3 text-sm text-zinc-300">
                  <span>سجّل الدخول بحسابك لحفظ بياناتك الخاصة تلقائياً في Firebase.</span>
                  <button
                    type="button"
                    onClick={handleOpenAuth}
                    className="min-h-[36px] rounded-lg bg-red-600 px-4 text-xs font-medium text-white hover:bg-red-700 whitespace-nowrap"
                  >
                    تسجيل الدخول
                  </button>
                </div>
              </div>
            )}

            {activePage !== 'home' && tracker.loadError && (
              <div className="mx-auto max-w-5xl px-5 pt-4 sm:px-8">
                <div className="flex items-start justify-between gap-3 rounded-xl border border-red-900/60 bg-[#1a0b0d] px-4 py-3 text-sm text-red-200">
                  <span>تعذر تحميل البيانات من Firebase: {tracker.loadError}</span>
                  <button
                    type="button"
                    onClick={() => void tracker.refreshAll()}
                    className="text-xs font-medium text-white underline whitespace-nowrap"
                  >
                    إعادة المحاولة
                  </button>
                </div>
              </div>
            )}

            {activePage === 'home' && <HomePage />}

            {activePage === 'habits' && (
              <HabitsPage
                habits={tracker.habits}
                completions={tracker.completions}
                loading={tracker.dataLoading}
                onCreateHabit={tracker.createHabit}
                onUpdateHabit={tracker.updateHabit}
                onDeleteHabit={tracker.deleteHabit}
                onToggleCompletion={tracker.toggleHabitCompletion}
              />
            )}

            {activePage === 'workouts' && (
              <WorkoutsPage
                routines={tracker.routines}
                exercises={tracker.exercises}
                sessions={tracker.workoutSessions}
                setLogs={tracker.setLogs}
                loading={tracker.dataLoading}
                onCreateRoutine={tracker.createRoutine}
                onUpdateRoutine={tracker.updateRoutine}
                onDeleteRoutine={tracker.deleteRoutine}
                onCreateExercise={tracker.createExercise}
                onUpdateExercise={tracker.updateExercise}
                onDeleteExercise={tracker.deleteExercise}
                onReorderExercises={tracker.reorderExercises}
                onStartSession={tracker.startWorkoutSession}
                onUpdateSession={tracker.updateWorkoutSession}
                onLogSet={tracker.logCompletedSet}
                onFinishSession={tracker.finishWorkoutSession}
                onDeleteSession={tracker.deleteWorkoutSession}
              />
            )}

            {activePage === 'stats' && (
              <StatisticsPage
                habits={tracker.habits}
                completions={tracker.completions}
                workoutSessions={tracker.workoutSessions}
                setLogs={tracker.setLogs}
                loading={tracker.dataLoading}
              />
            )}
          </>
        )}
      </main>

      <SaveStatusBar
        status={tracker.saveStatus}
        message={tracker.saveMessage}
        onDismiss={tracker.clearSaveNotice}
      />

      <RemindersDrawer
        open={remindersOpen}
        onClose={() => setRemindersOpen(false)}
        isAuthenticated={Boolean(firebaseAuth.user)}
        prefs={tracker.notifPrefs}
        savedTokens={tracker.fcmTokens}
        onSavePrefs={tracker.saveNotificationPreferences}
        onSaveToken={tracker.saveFcmToken}
        onRemoveToken={tracker.removeFcmToken}
      />
    </div>
  );
}
