import Dexie from 'dexie';
import type { Table } from 'dexie';


export interface LocalProfile {
  id: string;
  email: string;
  name?: string; // Nombre del usuario para comunicación personalizada
  height: number;
  gender: string;
  birth_date: string;
  created_at: string;
  updated_at: string;
  synced: number; // 0 = false, 1 = true
}

export interface LocalRoutine {
  id: string;
  user_id: string;
  name: string;
  description: string;
  deleted: number; // 0 = false, 1 = true
  created_at: string;
  updated_at: string;
  synced: number; // 0 = false, 1 = true
}

export interface LocalExercise {
  id: string;
  routine_id: string;
  name: string;
  muscle_group: string;
  series: number;
  reps: number;
  weight: number;
  order_index?: number; // Orden posicional de ejecución
  deleted: number; // 0 = false, 1 = true
  created_at: string;
  updated_at: string;
  synced: number; // 0 = false, 1 = true
  image_data?: string; // Imagen en base64 para soporte offline completo
}

export interface LocalWorkoutLog {
  id: string;
  exercise_id: string;
  weight_lifted: number;
  reps_done: number;
  logged_at: string;
  deleted: number; // 0 = false, 1 = true
  created_at: string;
  updated_at: string;
  synced: number; // 0 = false, 1 = true
}

export interface LocalBodyMetric {
  id: string;
  user_id: string;
  weight: number;
  bmi?: number; // IMC / BMI
  body_fat: number;
  muscle_mass: number;
  bmr?: number; // Metabolismo basal / RM kcal
  body_age?: number; // Edad corporal / Body Age
  visceral_fat?: number; // Grasa visceral / Visceral Fat
  logged_at: string;
  deleted: number; // 0 = false, 1 = true
  created_at: string;
  updated_at: string;
  synced: number; // 0 = false, 1 = true
}

export type MealType = 'desayuno' | 'almuerzo' | 'cena' | 'snack';

export interface LocalNutritionGoal {
  id: string; // igual a user_id
  user_id: string;
  daily_calories: number;
  carbs_pct: number;
  fat_pct: number;
  protein_pct: number;
  goal_type: 'deficit_moderado' | 'deficit_suave' | 'mantenimiento' | 'superavit';
  activity_level: 'sedentario' | 'ligero' | 'moderado' | 'alto';
  created_at: string;
  updated_at: string;
  synced: number; // 0 = false, 1 = true
}

export interface LocalFoodItem {
  id: string;
  user_id: string; // 'system' o uuid del usuario
  name: string;
  brand?: string;
  serving_label: string; // ej. '100 g', '1 taza', '1 pieza'
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  fiber_g: number;
  category: string;
  is_custom: number; // 0 = catálogo, 1 = creado por usuario
  deleted: number;
  created_at: string;
  updated_at: string;
  synced: number;
}

export interface LocalFoodLog {
  id: string;
  user_id: string;
  log_date: string; // YYYY-MM-DD local
  meal_type: MealType;
  food_id: string;
  food_name: string;
  serving_label: string;
  servings: number;
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  fiber_g: number;
  deleted: number;
  created_at: string;
  updated_at: string;
  synced: number;
}

class GymDatabase extends Dexie {
  profiles!: Table<LocalProfile>;
  routines!: Table<LocalRoutine>;
  exercises!: Table<LocalExercise>;
  workout_logs!: Table<LocalWorkoutLog>;
  body_metrics!: Table<LocalBodyMetric>;
  nutrition_goals!: Table<LocalNutritionGoal>;
  food_items!: Table<LocalFoodItem>;
  food_logs!: Table<LocalFoodLog>;

  constructor() {
    super('GymDatabase');
    this.version(1).stores({
      profiles: 'id, email, updated_at, synced',
      routines: 'id, user_id, name, deleted, updated_at, synced',
      exercises: 'id, routine_id, name, muscle_group, deleted, updated_at, synced',
      workout_logs: 'id, exercise_id, logged_at, deleted, updated_at, synced',
      body_metrics: 'id, user_id, logged_at, deleted, updated_at, synced'
    });
    this.version(2).stores({
      profiles: 'id, email, updated_at, synced',
      routines: 'id, user_id, name, deleted, updated_at, synced',
      exercises: 'id, routine_id, name, muscle_group, deleted, updated_at, synced',
      workout_logs: 'id, exercise_id, logged_at, deleted, updated_at, synced',
      body_metrics: 'id, user_id, logged_at, deleted, updated_at, synced',
      nutrition_goals: 'id, user_id, updated_at, synced',
      food_items: 'id, user_id, name, category, is_custom, deleted, updated_at, synced',
      food_logs: 'id, user_id, log_date, meal_type, [user_id+log_date], deleted, updated_at, synced'
    });
  }
}

export const db = new GymDatabase();
