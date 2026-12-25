import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

export type Language = 'ar' | 'en';

export const LANG_STORAGE_KEY = 'myday_lang';

export function getSavedLanguage(): Language {
  if (typeof window === 'undefined') return 'ar';
  try {
    const saved = window.localStorage.getItem(LANG_STORAGE_KEY);
    return saved === 'en' ? 'en' : 'ar';
  } catch {
    return 'ar';
  }
}

export interface Translations {
  metaTitle: string;
  nav: {
    home: string;
    habits: string;
    workouts: string;
    stats: string;
    account: string;
    reminders: string;
    openMenu: string;
    closeMenu: string;
    mainMenu: string;
    activeBadge: string;
    signIn: string;
    signOut: string;
    language: string;
  };
  common: {
    cancel: string;
    close: string;
    delete: string;
    edit: string;
    save: string;
    reload: string;
    dismissMessage: string;
    optional: string;
    readOnly: string;
  };
  app: {
    firebaseInitFailedTitle: string;
    firebaseNotReady: string;
    checkingAccount: string;
    loadDataError: string;
    retry: string;
    runtimeErrorTitle: string;
    runtimeErrorFallback: string;
    fatalErrorTitle: string;
  };
  home: {
    goToHabits: string;
  };
  auth: {
    backHome: string;
    signedInTitle: string;
    connectedVia: (provider: string) => string;
    providerGoogle: string;
    providerEmail: string;
    loginTitle: string;
    signupTitle: string;
    resetTitle: string;
    loginSubtitle: string;
    signupSubtitle: string;
    resetSubtitle: string;
    loginTab: string;
    signupTab: string;
    nameLabel: string;
    namePlaceholder: string;
    emailLabel: string;
    passwordLabel: string;
    confirmPasswordLabel: string;
    forgotPassword: string;
    showPassword: string;
    hidePassword: string;
    showConfirmPassword: string;
    hideConfirmPassword: string;
    loggingIn: string;
    creatingAccount: string;
    sending: string;
    submitLogin: string;
    submitSignup: string;
    submitReset: string;
    backToLogin: string;
    or: string;
    openingGoogle: string;
    continueWithGoogle: string;
    profileAlt: string;
    errEnterEmail: string;
    errEnterName: string;
    errWeakPassword: string;
    errPasswordMismatch: string;
    errEnterPassword: string;
    errResetFailed: string;
    noticeResetSent: string;
    errSignupFailed: string;
    errLoginFailed: string;
    errGoogleFailed: string;
    errSignOutFailed: string;
  };
  habits: {
    title: string;
    addHabit: string;
    todayTab: string;
    historyTab: string;
    prevDay: string;
    nextDay: string;
    todayBtn: string;
    backToToday: string;
    pastBanner: string;
    futureBanner: string;
    todayBannerTz: string;
    editHabit: string;
    newHabit: string;
    habitName: string;
    habitNamePlaceholder: string;
    frequency: string;
    daily: string;
    custom: string;
    reminderToggle: string;
    saveChanges: string;
    addHabitSubmit: string;
    errEnterName: string;
    errPickDay: string;
    errSaveFailed: string;
    emptyHabitsTitle: string;
    emptyHabitsDesc: string;
    emptyScheduledTitle: string;
    emptyScheduledDesc: string;
    emptyHistoryTitle: string;
    emptyHistoryDesc: string;
    deletedHabit: string;
    undo: string;
    unscheduledTitle: string;
    deleteTitle: string;
    deleteDesc: (name: string) => string;
    editAria: (name: string) => string;
    deleteAria: (name: string) => string;
    readOnlyDayAria: string;
    lockedPastTooltip: string;
    lockedFutureTooltip: string;
  };
  workouts: {
    title: string;
    subtitle: string;
    newRoutine: string;
    editRoutine: string;
    newRoutineTitle: string;
    routineName: string;
    routineNamePlaceholder: string;
    notesOptional: string;
    routineNotesPlaceholder: string;
    saveChanges: string;
    createRoutine: string;
    emptyTitle: string;
    emptyDesc: string;
    exercisesCount: (n: number) => string;
    addExercise: string;
    editRoutineAria: string;
    deleteRoutineAria: string;
    deleteRoutineTitle: string;
    deleteRoutineDesc: (name: string) => string;
    editExerciseTitle: string;
    newExerciseTitle: string;
    exerciseName: string;
    exerciseNamePlaceholder: string;
    exerciseType: string;
    reps: string;
    timed: string;
    setsCount: string;
    restBetweenSets: string;
    restBetweenExercises: string;
    targetRepsTitle: string;
    setLabel: (n: number) => string;
    durationPerSet: string;
    exerciseNotesPlaceholder: string;
    saveExercise: string;
    emptyExercises: string;
    setsSummary: (n: number) => string;
    repsSummary: (vals: string) => string;
    durationSummary: (sec: number) => string;
    restSummary: (a: number, b: number) => string;
    moveUp: string;
    moveDown: string;
    editAria: (name: string) => string;
    deleteAria: (name: string) => string;
    deleteExerciseTitle: string;
    deleteExerciseDesc: (name: string) => string;
    errRoutineName: string;
    errSaveRoutine: string;
    errExerciseName: string;
    errSaveExercise: string;
    startWorkout: string;
    resumeWorkout: string;
    addExerciseToStart: string;
    activeSessionBannerTitle: (name: string) => string;
    activeSessionBannerDesc: string;
    viewPrograms: string;
    activeWorkoutLabel: string;
    durationLabel: string;
    setsLabel: string;
    overallProgress: string;
    pausedBadge: string;
    emptySessionTitle: string;
    emptySessionDesc: string;
    finishSession: string;
    exerciseOfTotal: (current: number, total: number) => string;
    currentSetLabel: string;
    remainingSetsLabel: string;
    restDurationLabel: (sec: number) => string;
    targetRepsLabel: string;
    repsUnit: string;
    actualRepsLabel: string;
    decreaseReps: string;
    increaseReps: string;
    targetHoldLabel: string;
    secondsUnit: string;
    startTimer: string;
    pauseTimer: string;
    resumeTimer: string;
    repeatTimer: string;
    timerFinishedTitle: string;
    timerFinishedPrompt: string;
    timerFinishedShort: string;
    confirmSetBtn: (n: number) => string;
    skipSetBtn: string;
    skipExerciseBtn: string;
    previousExerciseBtn: string;
    nextExerciseLabel: string;
    restBetweenSetsTitle: string;
    restBeforeNextExerciseTitle: string;
    restCompleteNotice: string;
    upNextSet: (setNum: number, name: string) => string;
    upNextExercise: (name: string) => string;
    addRestSeconds: (sec: number) => string;
    skipRest: string;
    pauseRest: string;
    resumeRest: string;
    soundTitle: string;
    soundOn: string;
    soundOff: string;
    volumeLabel: string;
    testSound: string;
    allExercisesReachedTitle: string;
    allExercisesReachedDesc: (confirmed: number, planned: number) => string;
    unconfirmedWarning: (skipped: number) => string;
    finishAndSave: string;
    pauseWorkout: string;
    resumeWorkoutBtn: string;
    finishWorkout: string;
    confirmFinishTitle: string;
    confirmFinishBtn: string;
    confirmFinishWithSets: (confirmed: number, planned: number) => string;
    confirmFinishNoSets: string;
    sessionQueueTitle: string;
    exerciseSetsDone: (done: number, total: number) => string;
    manualConfirmNote: string;
    repsTypeBadge: string;
    holdTypeBadge: string;
    timerHintReady: string;
    timerHintRunning: string;
    timerHintPaused: string;
    sessionActiveNotice: string;
  };
  stats: {
    title: string;
    subtitle: string;
    emptyTitle: string;
    emptyDesc: string;
    todayHabits: string;
    noScheduledHabits: string;
    last7DaysHabits: string;
    noData: string;
    completedWorkouts: string;
    workoutsSummary: (d7: number, d30: number) => string;
    totalCompletedSets: string;
    last30Habits: (pct: string) => string;
    chart7DaysTitle: string;
    noHabitCompletions: string;
    exerciseProgressTitle: string;
    noCompletedSets: string;
    setsCount: (n: number) => string;
    repsValue: (n: number) => string;
    secondsValue: (n: number) => string;
    consistencyTitle: string;
    consistencyHint: string;
    heatmapTooltip: (dateStr: string, habits: number, workouts: number) => string;
  };
  reminders: {
    title: string;
    fcmTitle: string;
    fcmDesc: string;
    browserSupport: string;
    supported: string;
    unsupported: string;
    browserPermission: string;
    permGranted: string;
    permDenied: string;
    permUnsupported: string;
    permDefault: string;
    vapidKey: string;
    configured: string;
    notConfigured: string;
    registeredDevices: string;
    disableFcm: string;
    enableFcm: string;
    dailySectionTitle: string;
    dailySectionDesc: string;
    enableDailyToggle: string;
    reminderTime: string;
    timezone: string;
    savePrefs: string;
    bgReqTitle: string;
    bgReqBeforeVapid: string;
    bgReqAfterVapid: string;
    bgReqAfterBlaze: string;
    bgReqAfterScheduler: string;
    bgReqEnd: string;
    errSignInFirst: string;
    errEnableFailed: string;
    noticeTokenSaved: string;
    errTokenSaveFailed: string;
    noticeUnsubscribed: string;
    noticePrefsSaved: string;
    errPrefsSaveFailed: string;
  };
  tracker: {
    saving: string;
    saved: string;
    signInRequired: string;
    loadFailed: string;
    onlyTodayModify: string;
    onlyTodayPast: string;
    onlyTodayFuture: string;
    habitNameEmpty: string;
    habitAdded: string;
    habitSaveFailed: string;
    habitUpdated: string;
    habitUpdateFailed: string;
    habitDeleted: string;
    habitDeleteFailed: string;
    completionUndone: string;
    completionSaved: string;
    completionFailed: string;
    routineNameEmpty: string;
    routineCreated: string;
    routineSaveFailed: string;
    routineUpdated: string;
    routineUpdateFailed: string;
    routineDeleted: string;
    routineDeleteFailed: string;
    exerciseNameEmpty: string;
    exerciseAdded: string;
    exerciseSaveFailed: string;
    exerciseUpdated: string;
    exerciseUpdateFailed: string;
    exerciseDeleted: string;
    exerciseDeleteFailed: string;
    exerciseNotFound: string;
    exercisesReordered: string;
    reorderFailed: string;
    activeSessionExists: string;
    sessionStarted: string;
    sessionStartFailed: string;
    progressSaved: string;
    progressSaveFailed: string;
    setLogged: string;
    setLogFailed: string;
    sessionCompleted: string;
    sessionAbandoned: string;
    sessionFinishFailed: string;
    sessionDeleted: string;
    sessionDeleteFailed: string;
    prefsSaved: string;
    prefsSaveFailed: string;
    fcmEnabled: string;
    fcmSaveFailed: string;
    fcmDisabled: string;
    fcmDeleteFailed: string;
  };
  firebaseAuthErrors: {
    invalidCredential: string;
    emailInUse: string;
    weakPassword: string;
    invalidEmail: string;
    missingEmail: string;
    missingPassword: string;
    userDisabled: string;
    differentCredential: string;
    unauthorizedDomain: (host: string) => string;
    tooManyRequests: string;
    popupClosed: string;
    popupCancelled: string;
    popupBlocked: string;
    googleNotAllowed: string;
    emailNotAllowed: string;
    networkFailed: string;
    invalidApiKey: string;
    unexpected: string;
  };
  pushErrors: {
    notSupported: string;
    fcmNotSupported: string;
    vapidMissing: string;
    permissionDenied: string;
    swFailed: string;
    noToken: string;
    failed: string;
  };
}

export const TRANSLATIONS: Record<Language, Translations> = {
  ar: {
    metaTitle: 'My Day — متتبع العادات',
    nav: {
      home: 'الرئيسية',
      habits: 'العادات اليومية',
      workouts: 'الرياضة',
      stats: 'الإحصائيات',
      account: 'الحساب',
      reminders: 'التذكيرات',
      openMenu: 'فتح القائمة',
      closeMenu: 'إغلاق القائمة',
      mainMenu: 'القائمة الرئيسية',
      activeBadge: 'جاري',
      signIn: 'تسجيل الدخول',
      signOut: 'تسجيل الخروج',
      language: 'اللغة',
    },
    common: {
      cancel: 'إلغاء',
      close: 'إغلاق',
      delete: 'حذف',
      edit: 'تعديل',
      save: 'حفظ',
      reload: 'إعادة تحميل الصفحة',
      dismissMessage: 'إخفاء الرسالة',
      optional: 'اختياري',
      readOnly: 'للقراءة فقط',
    },
    app: {
      firebaseInitFailedTitle: 'تعذر الاتصال بـ Firebase',
      firebaseNotReady: 'Firebase غير مهيأ.',
      checkingAccount: 'جاري التحقق من الحساب',
      loadDataError: 'تعذر تحميل البيانات من Firebase',
      retry: 'إعادة المحاولة',
      runtimeErrorTitle: 'تعذر تحميل الواجهة',
      runtimeErrorFallback: 'حدث خطأ غير متوقع أثناء تشغيل التطبيق.',
      fatalErrorTitle: 'My Day — تعذر تشغيل التطبيق',
    },
    home: {
      goToHabits: 'الذهاب إلى العادات اليومية',
    },
    auth: {
      backHome: 'العودة إلى الرئيسية',
      signedInTitle: 'حسابك مسجل حالياً',
      connectedVia: (provider) => `متصل عبر ${provider}`,
      providerGoogle: 'حساب Google',
      providerEmail: 'البريد الإلكتروني وكلمة المرور',
      loginTitle: 'تسجيل الدخول',
      signupTitle: 'إنشاء حساب جديد',
      resetTitle: 'استعادة كلمة المرور',
      loginSubtitle: 'ادخل ببريدك الإلكتروني وكلمة المرور.',
      signupSubtitle: 'أنشئ حسابك الشخصي للبدء.',
      resetSubtitle: 'أدخل بريدك الإلكتروني لإرسال رابط إعادة التعيين.',
      loginTab: 'تسجيل الدخول',
      signupTab: 'إنشاء حساب',
      nameLabel: 'الاسم',
      namePlaceholder: 'اسمك الكامل',
      emailLabel: 'البريد الإلكتروني',
      passwordLabel: 'كلمة المرور',
      confirmPasswordLabel: 'تأكيد كلمة المرور',
      forgotPassword: 'نسيت كلمة المرور؟',
      showPassword: 'إظهار كلمة المرور',
      hidePassword: 'إخفاء كلمة المرور',
      showConfirmPassword: 'إظهار تأكيد كلمة المرور',
      hideConfirmPassword: 'إخفاء تأكيد كلمة المرور',
      loggingIn: 'جاري تسجيل الدخول...',
      creatingAccount: 'جاري إنشاء الحساب...',
      sending: 'جاري الإرسال...',
      submitLogin: 'تسجيل الدخول',
      submitSignup: 'إنشاء الحساب',
      submitReset: 'إرسال رابط الاستعادة',
      backToLogin: 'العودة لتسجيل الدخول',
      or: 'أو',
      openingGoogle: 'جاري فتح Google...',
      continueWithGoogle: 'المتابعة بحساب Google',
      profileAlt: 'صورة الحساب',
      errEnterEmail: 'يرجى إدخال البريد الإلكتروني.',
      errEnterName: 'يرجى إدخال اسمك.',
      errWeakPassword: 'يجب أن تتكون كلمة المرور من 6 أحرف على الأقل.',
      errPasswordMismatch: 'كلمتا المرور غير متطابقتين.',
      errEnterPassword: 'يرجى إدخال كلمة المرور.',
      errResetFailed: 'تعذر إرسال رابط استعادة كلمة المرور.',
      noticeResetSent: 'تم إرسال رابط استعادة كلمة المرور إلى بريدك الإلكتروني.',
      errSignupFailed: 'تعذر إنشاء الحساب.',
      errLoginFailed: 'تعذر تسجيل الدخول.',
      errGoogleFailed: 'تعذر تسجيل الدخول عبر Google.',
      errSignOutFailed: 'تعذر تسجيل الخروج.',
    },
    habits: {
      title: 'العادات اليومية',
      addHabit: 'إضافة عادة',
      todayTab: 'عادات اليوم',
      historyTab: 'سجل الإنجاز',
      prevDay: 'اليوم السابق',
      nextDay: 'اليوم التالي',
      todayBtn: 'اليوم',
      backToToday: 'العودة إلى اليوم',
      pastBanner: 'هذا يوم سابق — السجل معروض للقراءة فقط ولا يمكن إضافة أو تعديل أو حذف أو تغيير الإنجازات.',
      futureBanner: 'هذا يوم مستقبلي — السجل للقراءة فقط ولا يمكن التعديل أو تسجيل الإنجاز إلا في اليوم الحالي.',
      todayBannerTz: 'توقيت الدار البيضاء',
      editHabit: 'تعديل العادة',
      newHabit: 'عادة جديدة',
      habitName: 'اسم العادة',
      habitNamePlaceholder: 'مثال: قراءة 20 دقيقة',
      frequency: 'التكرار',
      daily: 'يومياً',
      custom: 'أيام محددة',
      reminderToggle: 'تفعيل تذكير لهذه العادة',
      saveChanges: 'حفظ التعديل',
      addHabitSubmit: 'إضافة العادة',
      errEnterName: 'أدخل اسم العادة.',
      errPickDay: 'اختر يوماً واحداً على الأقل.',
      errSaveFailed: 'تعذر حفظ العادة.',
      emptyHabitsTitle: 'لا توجد عادات بعد.',
      emptyHabitsDesc: 'أضف أول عادة لتبدأ تتبع يومك بوضوح.',
      emptyScheduledTitle: 'لا توجد عادات مجدولة لهذا اليوم.',
      emptyScheduledDesc: 'اختر يوماً آخر أو عدّل أيام تكرار عاداتك في اليوم الحالي.',
      emptyHistoryTitle: 'لم يتم تسجيل أي إنجاز بعد.',
      emptyHistoryDesc: 'ستظهر السجلات السابقة هنا فور إكمال أي عادة.',
      deletedHabit: 'عادة محذوفة',
      undo: 'تراجع',
      unscheduledTitle: 'عادات غير مجدولة في هذا اليوم',
      deleteTitle: 'حذف العادة',
      deleteDesc: (name) =>
        `سيتم حذف "${name}" من قائمتك اليومية مع الإبقاء على سجلات الأيام السابقة للقراءة فقط. هل تريد المتابعة؟`,
      editAria: (name) => `تعديل ${name}`,
      deleteAria: (name) => `حذف ${name}`,
      readOnlyDayAria: 'سجل للقراءة فقط',
      lockedPastTooltip: 'لا يمكن تعديل الأيام السابقة',
      lockedFutureTooltip: 'لا يمكن تعديل الأيام المستقبلية',
    },
    workouts: {
      title: 'البرامج التدريبية',
      subtitle: 'أنشئ برامجك التدريبية وأدر تمارينك بكل سهولة.',
      newRoutine: 'برنامج جديد',
      editRoutine: 'تعديل البرنامج التدريبي',
      newRoutineTitle: 'برنامج تدريبي جديد',
      routineName: 'اسم البرنامج',
      routineNamePlaceholder: 'مثال: يوم الصدر والكتف',
      notesOptional: 'ملاحظات (اختياري)',
      routineNotesPlaceholder: 'ملاحظة قصيرة حول البرنامج',
      saveChanges: 'حفظ التعديل',
      createRoutine: 'إنشاء البرنامج',
      emptyTitle: 'لا توجد برامج تدريبية بعد.',
      emptyDesc: 'أنشئ برنامجك الأول وأضف التمارين التي تناسبك.',
      exercisesCount: (n) => `${n} تمارين`,
      addExercise: 'إضافة تمرين',
      editRoutineAria: 'تعديل البرنامج',
      deleteRoutineAria: 'حذف البرنامج',
      deleteRoutineTitle: 'حذف البرنامج التدريبي',
      deleteRoutineDesc: (name) => `سيؤدي حذف "${name}" إلى حذف جميع التمارين داخله.`,
      editExerciseTitle: 'تعديل التمرين',
      newExerciseTitle: 'إضافة تمرين جديد',
      exerciseName: 'اسم التمرين',
      exerciseNamePlaceholder: 'مثال: ضغط الصدر',
      exerciseType: 'نوع التمرين',
      reps: 'تكرارات',
      timed: 'مؤقت (زمن)',
      setsCount: 'عدد المجموعات',
      restBetweenSets: 'الراحة بين المجموعات (ثانية)',
      restBetweenExercises: 'الراحة بين التمارين (ثانية)',
      targetRepsTitle: 'التكرارات المستهدفة لكل مجموعة',
      setLabel: (n) => `مجموعة ${n}`,
      durationPerSet: 'مدة كل مجموعة (ثانية)',
      exerciseNotesPlaceholder: 'تعليمات الأداء أو الوزن...',
      saveExercise: 'حفظ التمرين',
      emptyExercises: 'لا توجد تمارين في هذا البرنامج بعد.',
      setsSummary: (n) => `${n} مجموعات`,
      repsSummary: (vals) => `التكرارات: ${vals}`,
      durationSummary: (sec) => `المدة: ${sec} ث`,
      restSummary: (a, b) => `راحة: ${a}ث / ${b}ث`,
      moveUp: 'تحريك لأعلى',
      moveDown: 'تحريك لأسفل',
      editAria: (name) => `تعديل ${name}`,
      deleteAria: (name) => `حذف ${name}`,
      deleteExerciseTitle: 'حذف التمرين',
      deleteExerciseDesc: (name) => `هل تريد حذف "${name}" من هذا البرنامج؟`,
      errRoutineName: 'أدخل اسم البرنامج التدريبي.',
      errSaveRoutine: 'تعذر حفظ البرنامج.',
      errExerciseName: 'أدخل اسم التمرين.',
      errSaveExercise: 'تعذر حفظ التمرين.',
      startWorkout: 'بدء التمرين',
      resumeWorkout: 'متابعة التمرين النشط',
      addExerciseToStart: 'أضف تمريناً واحداً على الأقل لبدء الجلسة.',
      activeSessionBannerTitle: (name) => `لديك تمرين نشط: ${name}`,
      activeSessionBannerDesc: 'يمكنك متابعة التمرين من حيث توقفت أو إنهاؤه قبل بدء برنامج آخر.',
      viewPrograms: 'عرض البرامج',
      activeWorkoutLabel: 'جلسة التمرين النشطة',
      durationLabel: 'المدة',
      setsLabel: 'المجموعات المؤكدة',
      overallProgress: 'التقدم الكلي',
      pausedBadge: 'متوقف مؤقتاً',
      emptySessionTitle: 'لا توجد تمارين مرتبطة بهذا البرنامج.',
      emptySessionDesc: 'يمكنك إنهاء الجلسة الحالية والعودة إلى البرامج التدريبية.',
      finishSession: 'إنهاء الجلسة',
      exerciseOfTotal: (current, total) => `التمرين ${current} من ${total}`,
      currentSetLabel: 'المجموعة الحالية',
      remainingSetsLabel: 'المتبقي في التمرين',
      restDurationLabel: (sec) => `مدة الراحة: ${sec} ثانية`,
      targetRepsLabel: 'الهدف لهذه المجموعة',
      repsUnit: 'تكرار',
      actualRepsLabel: 'التكرارات المنفذة (عدّلها إن لزم قبل التأكيد)',
      decreaseReps: 'تقليل التكرار',
      increaseReps: 'زيادة التكرار',
      targetHoldLabel: 'مدة الثبات المستهدفة',
      secondsUnit: 'ثانية',
      startTimer: 'تشغيل المؤقت',
      pauseTimer: 'إيقاف مؤقت',
      resumeTimer: 'استئناف',
      repeatTimer: 'إعادة المؤقت',
      timerFinishedTitle: 'انتهى وقت الثبات!',
      timerFinishedPrompt: 'اضغط على زر التأكيد أدناه لتسجيل هذه المجموعة كمكتملة، أو أعد المؤقت إذا لم تكملها.',
      timerFinishedShort: 'انتهى الوقت — بانتظار تأكيدك',
      confirmSetBtn: (n) => `تأكيد إكمال المجموعة ${n}`,
      skipSetBtn: 'تخطي المجموعة',
      skipExerciseBtn: 'تخطي التمرين',
      previousExerciseBtn: 'السابق',
      nextExerciseLabel: 'التمرين التالي',
      restBetweenSetsTitle: 'استراحة بين المجموعات',
      restBeforeNextExerciseTitle: 'استراحة قبل التمرين التالي',
      restCompleteNotice: 'انتهت الراحة — حان وقت المجموعة التالية',
      upNextSet: (setNum, name) => `التالي: المجموعة ${setNum} — ${name}`,
      upNextExercise: (name) => `التمرين التالي: ${name}`,
      addRestSeconds: (sec) => `+${sec} ث`,
      skipRest: 'تخطي الراحة',
      pauseRest: 'إيقاف الراحة',
      resumeRest: 'استئناف الراحة',
      soundTitle: 'أصوات المؤقت',
      soundOn: 'تشغيل الصوت',
      soundOff: 'كتم الصوت',
      volumeLabel: 'مستوى الصوت',
      testSound: 'تجربة الصوت',
      allExercisesReachedTitle: 'وصلت إلى نهاية التمارين المجدولة',
      allExercisesReachedDesc: (confirmed, planned) =>
        `تم تأكيد ${confirmed} من أصل ${planned} مجموعة. اضغط إنهاء التمرين لحفظ الجلسة في سجلك.`,
      unconfirmedWarning: (skipped) =>
        `تم تخطي أو عدم تأكيد ${skipped} مجموعة، ولن تُحتسب ضمن المجموعات المكتملة.`,
      finishAndSave: 'إنهاء التمرين وحفظه',
      pauseWorkout: 'إيقاف التمرين مؤقتاً',
      resumeWorkoutBtn: 'استئناف التمرين',
      finishWorkout: 'إنهاء التمرين',
      confirmFinishTitle: 'إنهاء التمرين',
      confirmFinishBtn: 'إنهاء وحفظ',
      confirmFinishWithSets: (confirmed, planned) =>
        `تم تسجيل ${confirmed} من أصل ${planned} مجموعة مؤكدة. سيتم حفظ هذه الجلسة في سجلك.`,
      confirmFinishNoSets: 'لم تؤكد أي مجموعة بعد. لن يُحتسب هذا التمرين ضمن التمارين المكتملة.',
      sessionQueueTitle: 'قائمة التمارين',
      exerciseSetsDone: (done, total) => `${done}/${total} مجموعات`,
      manualConfirmNote: 'لا يتم احتساب أي مجموعة إلا بعد الضغط على زر التأكيد يدوياً.',
      repsTypeBadge: 'تكرارات',
      holdTypeBadge: 'ثبات مؤقت',
      timerHintReady: 'اضغط تشغيل المؤقت عند الاستعداد للثبات.',
      timerHintRunning: 'حافظ على الوضعية حتى تسمع نغمة الانتهاء.',
      timerHintPaused: 'المؤقت متوقف مؤقتاً — اضغط استئناف للمتابعة.',
      sessionActiveNotice: 'يوجد تمرين نشط حالياً. أنهِه أولاً قبل بدء برنامج آخر.',
    },
    stats: {
      title: 'الإحصائيات',
      subtitle: 'جميع المؤشرات محسوبة حصرياً من السجلات الفعلية المحفوظة في Firebase.',
      emptyTitle: 'لا توجد بيانات كافية بعد لعرض الإحصائيات.',
      emptyDesc: 'أكمل عادة يومية أو أنهِ تمريناً حقيقياً وستظهر الإحصائيات الفعلية هنا تلقائياً.',
      todayHabits: 'إنجاز العادات اليوم',
      noScheduledHabits: 'لا توجد عادات مجدولة',
      last7DaysHabits: 'آخر 7 أيام (العادات)',
      noData: 'لا توجد بيانات',
      completedWorkouts: 'التمارين المكتملة',
      workoutsSummary: (d7, d30) => `آخر 7 أيام: ${d7} · آخر 30 يوماً: ${d30}`,
      totalCompletedSets: 'إجمالي المجموعات المكتملة',
      last30Habits: (pct) => `آخر 30 يوماً (عادات): ${pct}`,
      chart7DaysTitle: 'إنجاز العادات خلال آخر 7 أيام',
      noHabitCompletions: 'لم يتم تسجيل إنجازات عادات بعد.',
      exerciseProgressTitle: 'تطور أداء التمارين',
      noCompletedSets: 'لا توجد مجموعات تمارين مكتملة بعد.',
      setsCount: (n) => `${n} مجموعات`,
      repsValue: (n) => `${n} تكرار`,
      secondsValue: (n) => `${n} ثانية`,
      consistencyTitle: 'الاستمرارية خلال آخر 28 يوماً',
      consistencyHint: 'اللون الأحمر يشير إلى يوم فيه إنجاز فعلي مسجل',
      heatmapTooltip: (dateStr, habits, workouts) => `${dateStr} — عادات: ${habits} | تمارين: ${workouts}`,
    },
    reminders: {
      title: 'التذكيرات وإشعارات Firebase',
      fcmTitle: 'إشعارات الخلفية (FCM)',
      fcmDesc: 'يستخدم التطبيق Firebase Cloud Messaging مع Service Worker وحفظ الرموز في Firestore لتوصيل التذكيرات عند إغلاق الموقع.',
      browserSupport: 'دعم المتصفح',
      supported: 'مدعوم',
      unsupported: 'غير مدعوم',
      browserPermission: 'إذن المتصفح',
      permGranted: 'مسموح',
      permDenied: 'مرفوض',
      permUnsupported: 'غير مدعوم',
      permDefault: 'لم يُطلب بعد',
      vapidKey: 'مفتاح FCM VAPID',
      configured: 'مضبوط',
      notConfigured: 'غير مضبوط',
      registeredDevices: 'الأجهزة المسجلة',
      disableFcm: 'إلغاء اشتراك الإشعارات',
      enableFcm: 'تفعيل إشعارات FCM',
      dailySectionTitle: 'التذكير اليومي للعادات غير المكتملة',
      dailySectionDesc: 'يُرسل تذكير واحد فقط يومياً إذا بقيت لديك عادات مجدولة لم تكتمل بعد. لا يتم إرسال تذكيرات مكررة أو لعادات مكتملة.',
      enableDailyToggle: 'تفعيل التذكير اليومي',
      reminderTime: 'وقت التذكير',
      timezone: 'المنطقة الزمنية',
      savePrefs: 'حفظ تفضيلات التذكير',
      bgReqTitle: 'متطلبات التشغيل في الخلفية',
      bgReqBeforeVapid: 'يتطلب إرسال الإشعارات تلقائياً عند إغلاق الموقع: إضافة',
      bgReqAfterVapid: 'من Firebase Console، وترقية المشروع إلى خطة',
      bgReqAfterBlaze: 'لتفعيل',
      bgReqAfterScheduler: 'ثم نشر دالة',
      bgReqEnd: 'عبر Firebase CLI.',
      errSignInFirst: 'يرجى تسجيل الدخول أولاً لحفظ رمز إشعارات هذا الجهاز.',
      errEnableFailed: 'تعذر تفعيل إشعارات FCM.',
      noticeTokenSaved: 'تم حفظ رمز FCM في Firestore. يتطلب الإرسال التلقائي في الخلفية نشر دالة sendHabitReminders على خطة Firebase Blaze.',
      errTokenSaveFailed: 'فشل حفظ رمز FCM.',
      noticeUnsubscribed: 'تم إلغاء اشتراك إشعارات هذا الجهاز.',
      noticePrefsSaved: 'تم حفظ تفضيلات التذكير اليومي في Firestore.',
      errPrefsSaveFailed: 'فشل حفظ التفضيلات.',
    },
    tracker: {
      saving: 'جاري الحفظ...',
      saved: 'تم الحفظ في Firebase',
      signInRequired: 'يرجى تسجيل الدخول أولاً لحفظ التغييرات في حسابك.',
      loadFailed: 'تعذر تحميل البيانات من Firestore.',
      onlyTodayModify: 'لا يمكن إضافة أو تعديل أو حذف العادات إلا لليوم الحالي بتوقيت الدار البيضاء.',
      onlyTodayPast: 'لا يمكن تعديل أو تغيير سجلات الأيام السابقة.',
      onlyTodayFuture: 'لا يمكن تعديل أو تسجيل إنجازات الأيام المستقبلية.',
      habitNameEmpty: 'أدخل اسم العادة.',
      habitAdded: 'تمت إضافة العادة وحفظها',
      habitSaveFailed: 'فشل حفظ العادة.',
      habitUpdated: 'تم حفظ تعديل العادة',
      habitUpdateFailed: 'فشل تحديث العادة.',
      habitDeleted: 'تم حذف العادة',
      habitDeleteFailed: 'فشل حذف العادة.',
      completionUndone: 'تم التراجع عن الإنجاز',
      completionSaved: 'تم تسجيل إنجاز العادة',
      completionFailed: 'فشل حفظ إنجاز العادة.',
      routineNameEmpty: 'أدخل اسم البرنامج التدريبي.',
      routineCreated: 'تم إنشاء البرنامج التدريبي',
      routineSaveFailed: 'فشل حفظ البرنامج.',
      routineUpdated: 'تم حفظ تعديل البرنامج',
      routineUpdateFailed: 'فشل تحديث البرنامج.',
      routineDeleted: 'تم حذف البرنامج',
      routineDeleteFailed: 'فشل حذف البرنامج.',
      exerciseNameEmpty: 'أدخل اسم التمرين.',
      exerciseAdded: 'تمت إضافة التمرين',
      exerciseSaveFailed: 'فشل حفظ التمرين.',
      exerciseUpdated: 'تم حفظ تعديل التمرين',
      exerciseUpdateFailed: 'فشل تحديث التمرين.',
      exerciseDeleted: 'تم حذف التمرين',
      exerciseDeleteFailed: 'فشل حذف التمرين.',
      exerciseNotFound: 'التمرين غير موجود.',
      exercisesReordered: 'تم تحديث ترتيب التمارين',
      reorderFailed: 'فشل إعادة الترتيب.',
      activeSessionExists: 'يوجد تمرين نشط حالياً. أنهِه أو ألغِه قبل بدء تمرين جديد.',
      sessionStarted: 'بدأ التمرين وحُفظ في Firebase',
      sessionStartFailed: 'فشل بدء التمرين.',
      progressSaved: 'تم حفظ التقدم',
      progressSaveFailed: 'فشل حفظ تقدم التمرين.',
      setLogged: 'تم حفظ المجموعة المكتملة',
      setLogFailed: 'فشل تسجيل المجموعة.',
      sessionCompleted: 'تم إنهاء التمرين وحفظه في السجل',
      sessionAbandoned: 'تم إغلاق التمرين دون حفظه في السجل لعدم إكمال أي مجموعة',
      sessionFinishFailed: 'فشل إنهاء التمرين.',
      sessionDeleted: 'تم حذف سجل التمرين',
      sessionDeleteFailed: 'فشل حذف سجل التمرين.',
      prefsSaved: 'تم حفظ إعدادات التذكير',
      prefsSaveFailed: 'فشل حفظ تفضيلات التذكير.',
      fcmEnabled: 'تم تفعيل إشعارات FCM لهذا الجهاز',
      fcmSaveFailed: 'فشل حفظ رمز FCM.',
      fcmDisabled: 'تم إلغاء اشتراك الإشعارات',
      fcmDeleteFailed: 'فشل إلغاء اشتراك الإشعارات.',
    },
    firebaseAuthErrors: {
      invalidCredential: 'البريد الإلكتروني أو كلمة المرور غير صحيحة.',
      emailInUse: 'هذا البريد الإلكتروني مسجل بالفعل. حاول تسجيل الدخول بدلاً من إنشاء حساب جديد.',
      weakPassword: 'كلمة المرور ضعيفة. يجب أن تحتوي على 6 أحرف على الأقل.',
      invalidEmail: 'صيغة البريد الإلكتروني غير صحيحة.',
      missingEmail: 'يرجى إدخال البريد الإلكتروني.',
      missingPassword: 'يرجى إدخال كلمة المرور.',
      userDisabled: 'تم تعطيل هذا الحساب. تواصل مع الدعم أو استخدم حساباً آخر.',
      differentCredential: 'هذا البريد مسجل بالفعل بطريقة دخول أخرى. جرّب تسجيل الدخول بالبريد الإلكتروني وكلمة المرور.',
      unauthorizedDomain: (host) =>
        `النطاق (${host}) غير مضاف ضمن النطاقات المصرح بها في Firebase. أضفه من: Firebase Console > Authentication > Settings > Authorized domains.`,
      tooManyRequests: 'محاولات كثيرة متتالية. انتظر قليلاً ثم أعد المحاولة.',
      popupClosed: 'تم إغلاق نافذة تسجيل الدخول بحساب Google قبل إتمام العملية.',
      popupCancelled: 'تم إلغاء طلب تسجيل الدخول السابق. حاول مرة أخرى.',
      popupBlocked: 'قام المتصفح بحجب نافذة Google المنبثقة. اسمح بالنوافذ المنبثقة لهذا الموقع أو استخدم البريد الإلكتروني وكلمة المرور.',
      googleNotAllowed: 'تسجيل الدخول بحساب Google غير مفعّل في لوحة Firebase. فعّله من: Authentication > Sign-in method > Google.',
      emailNotAllowed: 'تسجيل الدخول بالبريد الإلكتروني وكلمة المرور غير مفعّل في لوحة Firebase. فعّله من: Authentication > Sign-in method > Email/Password.',
      networkFailed: 'تعذر الاتصال بخدمة المصادقة. تحقق من اتصال الإنترنت ثم أعد المحاولة.',
      invalidApiKey: 'مفتاح إعداد Firebase غير صالح. تحقق من ملف firebase-applet-config.json.',
      unexpected: 'حدث خطأ غير متوقع أثناء المصادقة.',
    },
    pushErrors: {
      notSupported: 'المتصفح الحالي لا يدعم إشعارات الويب.',
      fcmNotSupported: 'Firebase Cloud Messaging غير مدعوم في هذا المتصفح.',
      vapidMissing:
        'مفتاح VITE_FIREBASE_VAPID_KEY غير مهيأ بعد. احصل عليه من Firebase Console > Project Settings > Cloud Messaging > Web Push certificates.',
      permissionDenied: 'تم رفض إذن الإشعارات من المتصفح.',
      swFailed: 'تعذر تسجيل Service Worker.',
      noToken: 'لم يتم إصدار رمز FCM لهذا الجهاز.',
      failed: 'فشل تفعيل إشعارات FCM.',
    },
  },
  en: {
    metaTitle: 'My Day — Habit Tracker',
    nav: {
      home: 'Home',
      habits: 'Daily Habits',
      workouts: 'Workouts',
      stats: 'Statistics',
      account: 'Account',
      reminders: 'Reminders',
      openMenu: 'Open menu',
      closeMenu: 'Close menu',
      mainMenu: 'Main menu',
      activeBadge: 'Active',
      signIn: 'Sign in',
      signOut: 'Sign out',
      language: 'Language',
    },
    common: {
      cancel: 'Cancel',
      close: 'Close',
      delete: 'Delete',
      edit: 'Edit',
      save: 'Save',
      reload: 'Reload page',
      dismissMessage: 'Dismiss message',
      optional: 'Optional',
      readOnly: 'Read-only',
    },
    app: {
      firebaseInitFailedTitle: 'Unable to connect to Firebase',
      firebaseNotReady: 'Firebase is not initialized.',
      checkingAccount: 'Checking account session',
      loadDataError: 'Unable to load data from Firebase',
      retry: 'Retry',
      runtimeErrorTitle: 'Unable to load interface',
      runtimeErrorFallback: 'An unexpected error occurred while running the app.',
      fatalErrorTitle: 'My Day — Unable to start application',
    },
    home: {
      goToHabits: 'Go to Daily Habits',
    },
    auth: {
      backHome: 'Back to Home',
      signedInTitle: 'You are signed in',
      connectedVia: (provider) => `Connected via ${provider}`,
      providerGoogle: 'Google account',
      providerEmail: 'Email & password',
      loginTitle: 'Sign In',
      signupTitle: 'Create Account',
      resetTitle: 'Reset Password',
      loginSubtitle: 'Sign in with your email and password.',
      signupSubtitle: 'Create your personal account to get started.',
      resetSubtitle: 'Enter your email to receive a password reset link.',
      loginTab: 'Sign In',
      signupTab: 'Sign Up',
      nameLabel: 'Name',
      namePlaceholder: 'Your full name',
      emailLabel: 'Email',
      passwordLabel: 'Password',
      confirmPasswordLabel: 'Confirm password',
      forgotPassword: 'Forgot password?',
      showPassword: 'Show password',
      hidePassword: 'Hide password',
      showConfirmPassword: 'Show confirm password',
      hideConfirmPassword: 'Hide confirm password',
      loggingIn: 'Signing in...',
      creatingAccount: 'Creating account...',
      sending: 'Sending...',
      submitLogin: 'Sign In',
      submitSignup: 'Create Account',
      submitReset: 'Send Reset Link',
      backToLogin: 'Back to Sign In',
      or: 'OR',
      openingGoogle: 'Opening Google...',
      continueWithGoogle: 'Continue with Google',
      profileAlt: 'Profile picture',
      errEnterEmail: 'Please enter your email address.',
      errEnterName: 'Please enter your name.',
      errWeakPassword: 'Password must be at least 6 characters long.',
      errPasswordMismatch: 'Passwords do not match.',
      errEnterPassword: 'Please enter your password.',
      errResetFailed: 'Unable to send password reset link.',
      noticeResetSent: 'A password reset link has been sent to your email.',
      errSignupFailed: 'Unable to create account.',
      errLoginFailed: 'Unable to sign in.',
      errGoogleFailed: 'Unable to sign in with Google.',
      errSignOutFailed: 'Unable to sign out.',
    },
    habits: {
      title: 'Daily Habits',
      addHabit: 'Add Habit',
      todayTab: "Today's Habits",
      historyTab: 'History',
      prevDay: 'Previous day',
      nextDay: 'Next day',
      todayBtn: 'Today',
      backToToday: 'Back to Today',
      pastBanner: 'This is a past day — records are read-only and cannot be added, edited, deleted, checked, or unchecked.',
      futureBanner: 'This is a future day — records are read-only and can only be modified on the current day.',
      todayBannerTz: 'Casablanca time',
      editHabit: 'Edit Habit',
      newHabit: 'New Habit',
      habitName: 'Habit name',
      habitNamePlaceholder: 'Example: Read for 20 minutes',
      frequency: 'Frequency',
      daily: 'Daily',
      custom: 'Custom days',
      reminderToggle: 'Enable reminder for this habit',
      saveChanges: 'Save changes',
      addHabitSubmit: 'Add habit',
      errEnterName: 'Please enter a habit name.',
      errPickDay: 'Select at least one day.',
      errSaveFailed: 'Unable to save habit.',
      emptyHabitsTitle: 'No habits yet.',
      emptyHabitsDesc: 'Add your first habit to start tracking your day clearly.',
      emptyScheduledTitle: 'No habits scheduled for this day.',
      emptyScheduledDesc: 'Pick another day or adjust your habit schedule on the current day.',
      emptyHistoryTitle: 'No completions recorded yet.',
      emptyHistoryDesc: 'Past records will appear here once you complete a habit.',
      deletedHabit: 'Deleted habit',
      undo: 'Undo',
      unscheduledTitle: 'Not scheduled for this day',
      deleteTitle: 'Delete Habit',
      deleteDesc: (name) =>
        `Deleting "${name}" will remove it from your daily list while keeping past records read-only. Do you want to continue?`,
      editAria: (name) => `Edit ${name}`,
      deleteAria: (name) => `Delete ${name}`,
      readOnlyDayAria: 'Read-only record',
      lockedPastTooltip: 'Past days cannot be modified',
      lockedFutureTooltip: 'Future days cannot be modified',
    },
    workouts: {
      title: 'Training Programs',
      subtitle: 'Create your training programs and manage your exercises easily.',
      newRoutine: 'New Program',
      editRoutine: 'Edit Training Program',
      newRoutineTitle: 'New Training Program',
      routineName: 'Program name',
      routineNamePlaceholder: 'Example: Chest & Shoulders',
      notesOptional: 'Notes (optional)',
      routineNotesPlaceholder: 'Short note about this program',
      saveChanges: 'Save changes',
      createRoutine: 'Create Program',
      emptyTitle: 'No training programs yet.',
      emptyDesc: 'Create your first program and add your exercises.',
      exercisesCount: (n) => `${n} ${n === 1 ? 'exercise' : 'exercises'}`,
      addExercise: 'Add Exercise',
      editRoutineAria: 'Edit program',
      deleteRoutineAria: 'Delete program',
      deleteRoutineTitle: 'Delete Training Program',
      deleteRoutineDesc: (name) => `Deleting "${name}" will remove all exercises inside it.`,
      editExerciseTitle: 'Edit Exercise',
      newExerciseTitle: 'Add New Exercise',
      exerciseName: 'Exercise name',
      exerciseNamePlaceholder: 'Example: Bench Press',
      exerciseType: 'Exercise type',
      reps: 'Reps',
      timed: 'Timed',
      setsCount: 'Sets',
      restBetweenSets: 'Rest between sets (sec)',
      restBetweenExercises: 'Rest between exercises (sec)',
      targetRepsTitle: 'Target reps per set',
      setLabel: (n) => `Set ${n}`,
      durationPerSet: 'Duration per set (sec)',
      exerciseNotesPlaceholder: 'Form cues or weight...',
      saveExercise: 'Save Exercise',
      emptyExercises: 'No exercises in this program yet.',
      setsSummary: (n) => `${n} ${n === 1 ? 'set' : 'sets'}`,
      repsSummary: (vals) => `Reps: ${vals}`,
      durationSummary: (sec) => `Duration: ${sec}s`,
      restSummary: (a, b) => `Rest: ${a}s / ${b}s`,
      moveUp: 'Move up',
      moveDown: 'Move down',
      editAria: (name) => `Edit ${name}`,
      deleteAria: (name) => `Delete ${name}`,
      deleteExerciseTitle: 'Delete Exercise',
      deleteExerciseDesc: (name) => `Do you want to delete "${name}" from this program?`,
      errRoutineName: 'Please enter a program name.',
      errSaveRoutine: 'Unable to save program.',
      errExerciseName: 'Please enter an exercise name.',
      errSaveExercise: 'Unable to save exercise.',
      startWorkout: 'Start Workout',
      resumeWorkout: 'Resume Active Workout',
      addExerciseToStart: 'Add at least one exercise to start a session.',
      activeSessionBannerTitle: (name) => `Active workout: ${name}`,
      activeSessionBannerDesc: 'Resume where you left off or finish it before starting another program.',
      viewPrograms: 'View Programs',
      activeWorkoutLabel: 'Active Workout Session',
      durationLabel: 'Duration',
      setsLabel: 'Confirmed Sets',
      overallProgress: 'Overall progress',
      pausedBadge: 'Paused',
      emptySessionTitle: 'No exercises are linked to this program.',
      emptySessionDesc: 'You can finish this session and return to your training programs.',
      finishSession: 'Finish Session',
      exerciseOfTotal: (current, total) => `Exercise ${current} of ${total}`,
      currentSetLabel: 'Current Set',
      remainingSetsLabel: 'Remaining in exercise',
      restDurationLabel: (sec) => `Rest duration: ${sec}s`,
      targetRepsLabel: 'Target for this set',
      repsUnit: 'reps',
      actualRepsLabel: 'Actual reps (adjust if needed before confirming)',
      decreaseReps: 'Decrease reps',
      increaseReps: 'Increase reps',
      targetHoldLabel: 'Target hold duration',
      secondsUnit: 'seconds',
      startTimer: 'Start Timer',
      pauseTimer: 'Pause',
      resumeTimer: 'Resume',
      repeatTimer: 'Repeat Timer',
      timerFinishedTitle: 'Hold timer finished!',
      timerFinishedPrompt: 'Press the checkmark below to confirm this set as completed, or repeat the timer if you did not finish.',
      timerFinishedShort: 'Time is up — awaiting confirmation',
      confirmSetBtn: (n) => `Confirm Set ${n}`,
      skipSetBtn: 'Skip Set',
      skipExerciseBtn: 'Skip Exercise',
      previousExerciseBtn: 'Previous',
      nextExerciseLabel: 'Next exercise',
      restBetweenSetsTitle: 'Rest between sets',
      restBeforeNextExerciseTitle: 'Rest before next exercise',
      restCompleteNotice: 'Rest finished — ready for your next set',
      upNextSet: (setNum, name) => `Up next: Set ${setNum} — ${name}`,
      upNextExercise: (name) => `Up next: ${name}`,
      addRestSeconds: (sec) => `+${sec}s`,
      skipRest: 'Skip Rest',
      pauseRest: 'Pause Rest',
      resumeRest: 'Resume Rest',
      soundTitle: 'Timer sounds',
      soundOn: 'Sound on',
      soundOff: 'Mute sound',
      volumeLabel: 'Volume',
      testSound: 'Test sound',
      allExercisesReachedTitle: 'You reached the end of the scheduled exercises',
      allExercisesReachedDesc: (confirmed, planned) =>
        `${confirmed} of ${planned} sets confirmed. Press finish to save this session to your workout history.`,
      unconfirmedWarning: (skipped) =>
        `${skipped} ${skipped === 1 ? 'set was' : 'sets were'} skipped or unconfirmed and will not count as completed.`,
      finishAndSave: 'Finish & Save Workout',
      pauseWorkout: 'Pause Workout',
      resumeWorkoutBtn: 'Resume Workout',
      finishWorkout: 'Finish Workout',
      confirmFinishTitle: 'Finish Workout',
      confirmFinishBtn: 'Finish & Save',
      confirmFinishWithSets: (confirmed, planned) =>
        `${confirmed} of ${planned} confirmed sets recorded. This workout will be saved to your history.`,
      confirmFinishNoSets: 'No sets have been confirmed yet. This workout will not count as completed.',
      sessionQueueTitle: 'Workout Exercises',
      exerciseSetsDone: (done, total) => `${done}/${total} sets`,
      manualConfirmNote: 'Sets are only counted after you manually confirm them with the checkmark.',
      repsTypeBadge: 'Reps',
      holdTypeBadge: 'Hold Timer',
      timerHintReady: 'Press Start Timer when you are ready to hold.',
      timerHintRunning: 'Keep holding until you hear the completion chime.',
      timerHintPaused: 'Timer paused — press Resume to continue.',
      sessionActiveNotice: 'A workout is already active. Finish it before starting another program.',
    },
    stats: {
      title: 'Statistics',
      subtitle: 'All metrics are computed strictly from real records saved in Firebase.',
      emptyTitle: 'Not enough data yet to display statistics.',
      emptyDesc: 'Complete a daily habit or workout and your real stats will appear here automatically.',
      todayHabits: "Today's Habit Rate",
      noScheduledHabits: 'No scheduled habits',
      last7DaysHabits: 'Last 7 Days (Habits)',
      noData: 'No data',
      completedWorkouts: 'Completed Workouts',
      workoutsSummary: (d7, d30) => `Last 7d: ${d7} · Last 30d: ${d30}`,
      totalCompletedSets: 'Total Completed Sets',
      last30Habits: (pct) => `Last 30d (habits): ${pct}`,
      chart7DaysTitle: 'Habit Completion — Last 7 Days',
      noHabitCompletions: 'No habit completions recorded yet.',
      exerciseProgressTitle: 'Exercise Performance',
      noCompletedSets: 'No completed workout sets yet.',
      setsCount: (n) => `${n} ${n === 1 ? 'set' : 'sets'}`,
      repsValue: (n) => `${n} reps`,
      secondsValue: (n) => `${n} sec`,
      consistencyTitle: '28-Day Consistency',
      consistencyHint: 'Red indicates a day with recorded activity',
      heatmapTooltip: (dateStr, habits, workouts) => `${dateStr} — Habits: ${habits} | Workouts: ${workouts}`,
    },
    reminders: {
      title: 'Reminders & Firebase Notifications',
      fcmTitle: 'Background Notifications (FCM)',
      fcmDesc: 'This app uses Firebase Cloud Messaging with a Service Worker and tokens stored in Firestore to deliver reminders when the site is closed.',
      browserSupport: 'Browser support',
      supported: 'Supported',
      unsupported: 'Unsupported',
      browserPermission: 'Permission',
      permGranted: 'Granted',
      permDenied: 'Denied',
      permUnsupported: 'Unsupported',
      permDefault: 'Not requested',
      vapidKey: 'FCM VAPID key',
      configured: 'Configured',
      notConfigured: 'Not configured',
      registeredDevices: 'Registered devices',
      disableFcm: 'Unsubscribe notifications',
      enableFcm: 'Enable FCM notifications',
      dailySectionTitle: 'Daily reminder for incomplete habits',
      dailySectionDesc: 'Sends only one reminder per day if you still have incomplete scheduled habits. No duplicate or completed-habit alerts.',
      enableDailyToggle: 'Enable daily reminder',
      reminderTime: 'Reminder time',
      timezone: 'Timezone',
      savePrefs: 'Save reminder preferences',
      bgReqTitle: 'Background delivery requirements',
      bgReqBeforeVapid: 'Automatic background notifications require adding',
      bgReqAfterVapid: 'from Firebase Console, upgrading to the',
      bgReqAfterBlaze: 'plan to enable',
      bgReqAfterScheduler: 'and deploying',
      bgReqEnd: 'via Firebase CLI.',
      errSignInFirst: 'Please sign in first to save this device notification token.',
      errEnableFailed: 'Unable to enable FCM notifications.',
      noticeTokenSaved: 'FCM token saved in Firestore. Automatic background delivery requires deploying sendHabitReminders on the Firebase Blaze plan.',
      errTokenSaveFailed: 'Failed to save FCM token.',
      noticeUnsubscribed: 'This device has been unsubscribed from notifications.',
      noticePrefsSaved: 'Daily reminder preferences saved in Firestore.',
      errPrefsSaveFailed: 'Failed to save preferences.',
    },
    tracker: {
      saving: 'Saving...',
      saved: 'Saved to Firebase',
      signInRequired: 'Please sign in first to save changes to your account.',
      loadFailed: 'Unable to load data from Firestore.',
      onlyTodayModify: 'Habits can only be added, edited, or deleted for the current day (Africa/Casablanca).',
      onlyTodayPast: 'Past day records are read-only and cannot be modified.',
      onlyTodayFuture: 'Future day records are read-only and cannot be modified.',
      habitNameEmpty: 'Please enter a habit name.',
      habitAdded: 'Habit added and saved',
      habitSaveFailed: 'Failed to save habit.',
      habitUpdated: 'Habit updated',
      habitUpdateFailed: 'Failed to update habit.',
      habitDeleted: 'Habit deleted',
      habitDeleteFailed: 'Failed to delete habit.',
      completionUndone: 'Completion removed',
      completionSaved: 'Habit marked complete',
      completionFailed: 'Failed to save completion.',
      routineNameEmpty: 'Please enter a program name.',
      routineCreated: 'Training program created',
      routineSaveFailed: 'Failed to save program.',
      routineUpdated: 'Program updated',
      routineUpdateFailed: 'Failed to update program.',
      routineDeleted: 'Program deleted',
      routineDeleteFailed: 'Failed to delete program.',
      exerciseNameEmpty: 'Please enter an exercise name.',
      exerciseAdded: 'Exercise added',
      exerciseSaveFailed: 'Failed to save exercise.',
      exerciseUpdated: 'Exercise updated',
      exerciseUpdateFailed: 'Failed to update exercise.',
      exerciseDeleted: 'Exercise deleted',
      exerciseDeleteFailed: 'Failed to delete exercise.',
      exerciseNotFound: 'Exercise not found.',
      exercisesReordered: 'Exercise order updated',
      reorderFailed: 'Failed to reorder exercises.',
      activeSessionExists: 'An active workout already exists. Finish or cancel it before starting a new one.',
      sessionStarted: 'Workout started and saved to Firebase',
      sessionStartFailed: 'Failed to start workout.',
      progressSaved: 'Progress saved',
      progressSaveFailed: 'Failed to save workout progress.',
      setLogged: 'Completed set saved',
      setLogFailed: 'Failed to log set.',
      sessionCompleted: 'Workout finished and saved to history',
      sessionAbandoned: 'Workout closed without saving because no sets were completed',
      sessionFinishFailed: 'Failed to finish workout.',
      sessionDeleted: 'Workout record deleted',
      sessionDeleteFailed: 'Failed to delete workout record.',
      prefsSaved: 'Reminder settings saved',
      prefsSaveFailed: 'Failed to save reminder preferences.',
      fcmEnabled: 'FCM notifications enabled for this device',
      fcmSaveFailed: 'Failed to save FCM token.',
      fcmDisabled: 'Notifications unsubscribed',
      fcmDeleteFailed: 'Failed to unsubscribe notifications.',
    },
    firebaseAuthErrors: {
      invalidCredential: 'Invalid email or password.',
      emailInUse: 'This email is already registered. Try signing in instead.',
      weakPassword: 'Password is too weak. Use at least 6 characters.',
      invalidEmail: 'Invalid email format.',
      missingEmail: 'Please enter your email address.',
      missingPassword: 'Please enter your password.',
      userDisabled: 'This account has been disabled.',
      differentCredential: 'This email is already linked to another sign-in method. Try signing in with email and password.',
      unauthorizedDomain: (host) =>
        `The domain (${host}) is not authorized in Firebase. Add it under: Firebase Console > Authentication > Settings > Authorized domains.`,
      tooManyRequests: 'Too many attempts. Please wait a moment and try again.',
      popupClosed: 'The Google sign-in window was closed before completing.',
      popupCancelled: 'Previous sign-in request was cancelled. Please try again.',
      popupBlocked: 'Popup was blocked by the browser. Allow popups for this site or sign in with email and password.',
      googleNotAllowed: 'Google sign-in is not enabled in Firebase. Enable it under: Authentication > Sign-in method > Google.',
      emailNotAllowed: 'Email/Password sign-in is not enabled in Firebase. Enable it under: Authentication > Sign-in method > Email/Password.',
      networkFailed: 'Unable to reach authentication service. Check your connection and try again.',
      invalidApiKey: 'Invalid Firebase API key. Check firebase-applet-config.json.',
      unexpected: 'An unexpected authentication error occurred.',
    },
    pushErrors: {
      notSupported: 'Your current browser does not support web notifications.',
      fcmNotSupported: 'Firebase Cloud Messaging is not supported in this browser.',
      vapidMissing:
        'VITE_FIREBASE_VAPID_KEY is not configured yet. Get it from Firebase Console > Project Settings > Cloud Messaging > Web Push certificates.',
      permissionDenied: 'Notification permission was denied by the browser.',
      swFailed: 'Unable to register the Service Worker.',
      noToken: 'No FCM token was issued for this device.',
      failed: 'Failed to enable FCM notifications.',
    },
  },
};

interface LanguageContextValue {
  lang: Language;
  isRtl: boolean;
  dir: 'rtl' | 'ltr';
  setLang: (next: Language) => void;
  toggleLang: () => void;
  t: Translations;
}

const LanguageContext = createContext<LanguageContextValue>({
  lang: 'ar',
  isRtl: true,
  dir: 'rtl',
  setLang: () => undefined,
  toggleLang: () => undefined,
  t: TRANSLATIONS.ar,
});

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [lang, setLangState] = useState<Language>(() => getSavedLanguage());

  const setLang = useCallback((next: Language) => {
    setLangState(next);
    try {
      window.localStorage.setItem(LANG_STORAGE_KEY, next);
    } catch {
      // ignore storage errors
    }
  }, []);

  const toggleLang = useCallback(() => {
    setLangState((prev) => {
      const next: Language = prev === 'ar' ? 'en' : 'ar';
      try {
        window.localStorage.setItem(LANG_STORAGE_KEY, next);
      } catch {
        // ignore storage errors
      }
      return next;
    });
  }, []);

  const dir: 'rtl' | 'ltr' = lang === 'ar' ? 'rtl' : 'ltr';
  const t = TRANSLATIONS[lang];

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = dir;
    document.title = t.metaTitle;
  }, [lang, dir, t.metaTitle]);

  const value = useMemo<LanguageContextValue>(
    () => ({
      lang,
      isRtl: lang === 'ar',
      dir,
      setLang,
      toggleLang,
      t,
    }),
    [lang, dir, setLang, toggleLang, t]
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
};

export function useLanguage(): LanguageContextValue {
  return useContext(LanguageContext);
}
