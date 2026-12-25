import { useEffect, useState } from 'react';
import { Bell, Menu } from 'lucide-react';
import type { PageId } from './types/database';
import { useTrackerData } from './hooks/useTrackerData';
import { useFirebaseAuth } from './hooks/useFirebaseAuth';
import { firebaseInitError } from './lib/firebase';
import { useLanguage } from './lib/i18n';
import { registerServiceWorker } from './lib/push';
import { getNavItems, Sidebar } from './components/Sidebar';
import { SaveStatusBar } from './components/SaveStatusBar';
import { RemindersDrawer } from './components/RemindersDrawer';
import { AppBackground } from './components/AppBackground';
import { LanguageSwitcher } from './components/LanguageSwitcher';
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
  const { dir, t } = useLanguage();
  const navItems = getNavItems(t);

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
    const res = await firebaseAuth.signOut();
    if (res.ok) {
      setShowAuthPage(false);
      setActivePage('home');
      syncUrl('home', false);
    }
    return res;
  };

  const activeNavLabel = showAuthPage
    ? t.nav.account
    : navItems.find((item) => item.id === activePage)?.label ?? t.nav.home;

  if (firebaseInitError) {
    return (
      <div
        dir={dir}
        className="relative flex min-h-dvh flex-col items-center justify-center bg-[#141418] px-5 py-10 text-[#f5f5f4]"
      >
        <AppBackground intensity="hero" />
        <div className="relative z-10 w-full max-w-md rounded-2xl border border-red-900/60 bg-[#18181f]/90 p-6 text-center shadow-[0_24px_80px_rgba(0,0,0,0.55)] backdrop-blur-xl sm:p-8">
          <p
            dir="ltr"
            className="font-display text-xl font-light tracking-[0.22em] text-[#f5f5f4]"
          >
            My <span className="font-medium text-red-600">Day</span>
          </p>
          <h1 className="mt-5 text-lg font-semibold text-white">{t.app.firebaseInitFailedTitle}</h1>
          <p className="mt-3 text-sm leading-relaxed text-zinc-300">{firebaseInitError}</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-6 inline-flex h-11 w-full items-center justify-center rounded-xl bg-red-600 px-5 text-sm font-medium text-white transition-colors hover:bg-red-500"
          >
            {t.common.reload}
          </button>
        </div>
      </div>
    );
  }

  // Strict auth gate: nobody can enter the app before signing in or creating an account
  if (!firebaseAuth.authReady) {
    return (
      <div
        dir={dir}
        className="relative flex min-h-dvh flex-col items-center justify-center bg-[#141418] text-[#f5f5f4]"
      >
        <AppBackground intensity="hero" />
        <div className="relative z-10 flex flex-col items-center">
          <p dir="ltr" className="font-display text-2xl font-light tracking-[0.22em] drop-shadow-[0_6px_24px_rgba(0,0,0,0.75)]">
            My <span className="font-medium text-red-600">Day</span>
          </p>
          <div
            aria-label={t.app.checkingAccount}
            className="mt-6 h-6 w-6 animate-spin rounded-full border-2 border-white/20 border-t-red-600"
          />
        </div>
      </div>
    );
  }

  if (!firebaseAuth.user) {
    return (
      <div dir={dir} className="relative min-h-dvh bg-[#141418] text-[#f5f5f4]">
        <AppBackground intensity="hero" />
        <div className="relative z-10">
          <AuthPage
            user={null}
            authReady={true}
            externalError={firebaseAuth.redirectError}
            onClearExternalError={firebaseAuth.clearRedirectError}
            onBackHome={() => handleSelectPage('home')}
            onSignInGoogle={firebaseAuth.signInWithGoogle}
            onSignInEmail={firebaseAuth.signInWithEmail}
            onSignUpEmail={firebaseAuth.signUpWithEmail}
            onResetPassword={firebaseAuth.resetPassword}
            onSignOut={handleSignOut}
          />
        </div>
      </div>
    );
  }

  return (
    <div dir={dir} className="relative min-h-dvh bg-[#141418] text-[#f5f5f4]">
      <AppBackground
        intensity={!showAuthPage && activePage === 'home' ? 'hero' : 'content'}
        offsetForSidebar={true}
      />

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
        hasActiveWorkout={false}
      />

      {/* Mobile Header */}
      <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-2 border-b border-white/[0.1] bg-[#141419]/84 px-3 backdrop-blur-xl sm:px-4 lg:hidden">
        <button
          type="button"
          onClick={() => setMobileMenuOpen(true)}
          aria-label={t.nav.openMenu}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-zinc-200 transition-colors hover:bg-white/[0.08] hover:text-white"
        >
          <Menu className="h-5 w-5" />
        </button>

        <span className="truncate text-sm font-semibold text-[#f5f5f4] whitespace-nowrap">
          {!showAuthPage && activePage === 'home' ? 'My Day' : activeNavLabel}
        </span>

        <div className="flex shrink-0 items-center gap-1.5">
          <LanguageSwitcher compact />
          <button
            type="button"
            onClick={() => setRemindersOpen(true)}
            aria-label={t.nav.reminders}
            className="flex h-10 w-10 items-center justify-center rounded-lg text-zinc-200 transition-colors hover:bg-white/[0.08] hover:text-white"
          >
            <Bell className="h-5 w-5" />
          </button>
        </div>
      </header>

      <main className="relative z-10 min-h-[calc(100dvh-3.5rem)] lg:ms-64 lg:min-h-dvh">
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
            {activePage !== 'home' && tracker.loadError && (
              <div className="mx-auto max-w-5xl px-5 pt-4 sm:px-8">
                <div className="flex items-start justify-between gap-3 rounded-xl border border-red-900/60 bg-[#221215] px-4 py-3 text-sm text-red-200">
                  <span>
                    {t.app.loadDataError}: {tracker.loadError}
                  </span>
                  <button
                    type="button"
                    onClick={() => void tracker.refreshAll()}
                    className="text-xs font-medium text-white underline whitespace-nowrap"
                  >
                    {t.app.retry}
                  </button>
                </div>
              </div>
            )}

            {activePage === 'home' && <HomePage onGoToHabits={() => handleSelectPage('habits')} />}

            {activePage === 'habits' && (
              <HabitsPage
                todayStr={tracker.todayStr}
                habits={tracker.habits}
                habitNameMap={tracker.habitNameMap}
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
                workoutSessions={tracker.workoutSessions}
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
              />
            )}

            {activePage === 'stats' && (
              <StatisticsPage
                todayStr={tracker.todayStr}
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
        isAuthenticated={true}
        prefs={tracker.notifPrefs}
        savedTokens={tracker.fcmTokens}
        onSavePrefs={tracker.saveNotificationPreferences}
        onSaveToken={tracker.saveFcmToken}
        onRemoveToken={tracker.removeFcmToken}
      />
    </div>
  );
}
