import React from 'react';
import { BarChart3, Bell, Dumbbell, Flame, Home, LogIn, LogOut, X } from 'lucide-react';
import type { User } from 'firebase/auth';
import type { PageId } from '../types/database';

export const NAV_ITEMS: Array<{ id: PageId; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'home', label: 'الرئيسية', icon: Home },
  { id: 'habits', label: 'العادات اليومية', icon: Flame },
  { id: 'workouts', label: 'الرياضة', icon: Dumbbell },
  { id: 'stats', label: 'الإحصائيات', icon: BarChart3 },
];

interface SidebarProps {
  activePage: PageId;
  onSelectPage: (page: PageId) => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  user: User | null;
  onOpenAuth: () => void;
  onSignOut: () => void;
  onOpenReminders: () => void;
  hasActiveWorkout: boolean;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activePage,
  onSelectPage,
  mobileOpen,
  onCloseMobile,
  user,
  onOpenAuth,
  onSignOut,
  onOpenReminders,
  hasActiveWorkout,
}) => {
  const content = (
    <div className="flex h-full flex-col justify-between overflow-y-auto bg-[#0a0a0d]/88 backdrop-blur-xl border-l border-white/[0.07]">
      <div>
        <div className="flex items-center justify-between px-5 py-6 sm:px-6 sm:py-7">
          <button
            type="button"
            onClick={() => {
              onSelectPage('home');
              onCloseMobile();
            }}
            className="text-right font-display text-lg font-medium tracking-[0.18em] text-[#f5f5f4] whitespace-nowrap shrink-0"
            dir="ltr"
          >
            MY <span className="text-red-600">DAY</span>
          </button>
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="إغلاق القائمة"
            className="rounded-lg p-1.5 text-zinc-400 transition-colors hover:bg-zinc-800 hover:text-white lg:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="mt-2 space-y-1 px-3" aria-label="القائمة الرئيسية">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
            const active = activePage === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => {
                  onSelectPage(id);
                  onCloseMobile();
                }}
                aria-current={active ? 'page' : undefined}
                className={`flex min-h-[44px] w-full items-center justify-between rounded-lg px-3.5 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-red-600/12 text-white'
                    : 'text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-100'
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon className={`h-[18px] w-[18px] shrink-0 ${active ? 'text-red-500' : 'text-zinc-500'}`} />
                  <span>{label}</span>
                </span>
                {id === 'workouts' && hasActiveWorkout && (
                  <span className="text-[11px] font-medium text-red-400">جاري</span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      <div className="space-y-1.5 border-t border-[#1d1d22] p-3">
        <button
          type="button"
          onClick={() => {
            onOpenReminders();
            onCloseMobile();
          }}
          className="flex min-h-[42px] w-full items-center gap-3 rounded-lg px-3.5 py-2 text-sm text-zinc-400 transition-colors hover:bg-white/[0.04] hover:text-zinc-100 whitespace-nowrap"
        >
          <Bell className="h-[17px] w-[17px] shrink-0 text-zinc-500" />
          <span>التذكيرات</span>
        </button>

        {user ? (
          <div className="space-y-1 pt-1">
            <button
              type="button"
              onClick={() => {
                onOpenAuth();
                onCloseMobile();
              }}
              className="flex w-full items-center gap-2.5 rounded-lg px-3.5 py-2 text-right transition-colors hover:bg-white/[0.04]"
            >
              {user.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={user.displayName ?? 'الحساب'}
                  referrerPolicy="no-referrer"
                  className="h-6 w-6 shrink-0 rounded-full object-cover"
                />
              ) : (
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-red-600/20 text-xs font-semibold text-red-400">
                  {(user.displayName || user.email || 'M').slice(0, 1).toUpperCase()}
                </span>
              )}
              <span className="truncate text-xs text-zinc-300" dir="ltr" title={user.email ?? undefined}>
                {user.displayName || user.email}
              </span>
            </button>
            <button
              type="button"
              onClick={onSignOut}
              className="flex min-h-[42px] w-full items-center gap-3 rounded-lg px-3.5 py-2 text-sm text-zinc-400 transition-colors hover:bg-white/[0.04] hover:text-red-400 whitespace-nowrap"
            >
              <LogOut className="h-[17px] w-[17px] shrink-0" />
              <span>تسجيل الخروج</span>
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => {
              onOpenAuth();
              onCloseMobile();
            }}
            className="flex min-h-[42px] w-full items-center gap-3 rounded-lg px-3.5 py-2 text-sm font-medium text-zinc-200 transition-colors hover:bg-red-600/15 hover:text-white whitespace-nowrap"
          >
            <LogIn className="h-[17px] w-[17px] shrink-0 text-red-500" />
            <span>تسجيل الدخول</span>
          </button>
        )}
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:fixed lg:inset-y-0 lg:right-0 lg:z-30 lg:block lg:w-64">
        {content}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-40 bg-black/75 backdrop-blur-sm lg:hidden" onClick={onCloseMobile}>
          <aside className="fixed inset-y-0 right-0 w-72 max-w-[82vw]" onClick={(e) => e.stopPropagation()}>
            {content}
          </aside>
        </div>
      )}
    </>
  );
};
