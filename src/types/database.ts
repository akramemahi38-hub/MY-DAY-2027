export type PageId = 'home' | 'habits' | 'workouts' | 'stats';

export type SaveStatus = 'idle' | 'saving' | 'saved' | 'error';

export type HabitFrequency = 'daily' | 'custom';

export interface Habit {
  id: string;
  user_id: string;
  name: string;
  frequency: HabitFrequency;
  days_of_week: number[]; // 0 = Sunday .. 6 = Saturday
  reminder_enabled: boolean;
  reminder_time: string | null;
  archived: boolean;
  created_at: string;
  updated_at: string;
}

export interface HabitCompletion {
  id: string;
  user_id: string;
  habit_id: string;
  completed_date: string; // YYYY-MM-DD
  created_at: string;
}

export interface NotificationPreferences {
  user_id: string;
  daily_reminder_enabled: boolean;
  daily_reminder_time: string;
  timezone: string;
  updated_at?: string;
}

export type ExerciseType = 'reps' | 'timed';

export interface WorkoutRoutine {
  id: string;
  user_id: string;
  name: string;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface WorkoutExercise {
  id: string;
  user_id: string;
  routine_id: string;
  name: string;
  exercise_type: ExerciseType;
  sets_count: number;
  target_reps: number[];
  duration_seconds: number | null;
  rest_between_sets_seconds: number;
  rest_between_exercises_seconds: number;
  notes: string | null;
  position: number;
  created_at: string;
  updated_at: string;
}

export type WorkoutSessionStatus = 'active' | 'completed' | 'abandoned';

export interface WorkoutSession {
  id: string;
  user_id: string;
  routine_id: string | null;
  routine_name: string;
  status: WorkoutSessionStatus;
  started_at: string;
  completed_at: string | null;
  current_exercise_index: number;
  current_set_index: number;
  elapsed_seconds: number;
  total_sets_completed: number;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface WorkoutSetLog {
  id: string;
  user_id: string;
  session_id: string;
  exercise_id: string | null;
  exercise_name: string;
  exercise_type: ExerciseType;
  set_number: number;
  target_reps: number | null;
  actual_reps: number | null;
  duration_seconds: number | null;
  completed_at: string;
}
