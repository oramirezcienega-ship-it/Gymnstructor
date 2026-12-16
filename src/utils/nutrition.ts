import type { LocalFoodItem, LocalNutritionGoal } from '../db/db';

export interface CatalogFoodSeed {
  id: string;
  name: string;
  brand?: string;
  serving_label: string;
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  fiber_g: number;
  category: string;
}

export const SYSTEM_FOOD_CATALOG: CatalogFoodSeed[] = [
  // Huevos y Lácteos
  { id: 'sys-huevo-1', name: 'Huevo entero (revuelto o cocido)', serving_label: '1 pieza (50 g)', calories: 72, protein_g: 6.3, carbs_g: 0.4, fat_g: 4.8, fiber_g: 0, category: 'Proteína' },
  { id: 'sys-huevos-3', name: 'Huevos revueltos (3 piezas)', serving_label: '3 huevos', calories: 216, protein_g: 18.9, carbs_g: 1.2, fat_g: 14.4, fiber_g: 0, category: 'Proteína' },
  { id: 'sys-claras-100', name: 'Claras de huevo líquidas', serving_label: '100 ml (3 claras)', calories: 52, protein_g: 11.0, carbs_g: 0.7, fat_g: 0.2, fiber_g: 0, category: 'Proteína' },
  { id: 'sys-yogurt-griego', name: 'Yogurt griego natural sin azúcar', brand: 'Chobani / Fage / Lala', serving_label: '150 g', calories: 90, protein_g: 15.0, carbs_g: 5.5, fat_g: 0.4, fiber_g: 0, category: 'Lácteos' },
  { id: 'sys-queso-panela', name: 'Queso panela', serving_label: '100 g', calories: 195, protein_g: 18.0, carbs_g: 2.0, fat_g: 13.0, fiber_g: 0, category: 'Lácteos' },
  { id: 'sys-requeson', name: 'Requesón natural', serving_label: '100 g', calories: 110, protein_g: 12.0, carbs_g: 3.0, fat_g: 5.0, fiber_g: 0, category: 'Lácteos' },
  { id: 'sys-leche-light', name: 'Leche descremada / Light', serving_label: '1 taza (240 ml)', calories: 85, protein_g: 8.3, carbs_g: 12.0, fat_g: 0.3, fiber_g: 0, category: 'Lácteos' },
  { id: 'sys-whey', name: 'Proteína Whey Isolate (1 scoop)', serving_label: '1 scoop (30 g)', calories: 115, protein_g: 25.0, carbs_g: 1.5, fat_g: 1.0, fiber_g: 0, category: 'Suplemento' },

  // Carnes, Pollo y Pescados
  { id: 'sys-pechuga-pollo', name: 'Pechuga de pollo a la plancha', serving_label: '150 g cocida', calories: 245, protein_g: 46.0, carbs_g: 0, fat_g: 5.4, fiber_g: 0, category: 'Proteína' },
  { id: 'sys-muslo-pollo', name: 'Muslo de pollo sin piel', serving_label: '150 g cocido', calories: 268, protein_g: 36.0, carbs_g: 0, fat_g: 12.5, fiber_g: 0, category: 'Proteína' },
  { id: 'sys-bistec-res', name: 'Bistec de res magro a la plancha', serving_label: '150 g cocido', calories: 265, protein_g: 40.0, carbs_g: 0, fat_g: 10.5, fiber_g: 0, category: 'Proteína' },
  { id: 'sys-arrachera', name: 'Arrachera a la parrilla', serving_label: '150 g cocida', calories: 315, protein_g: 36.0, carbs_g: 1.5, fat_g: 18.0, fiber_g: 0, category: 'Proteína' },
  { id: 'sys-atun-agua', name: 'Atún en agua (lata o sobre drenado)', serving_label: '1 sobre/lata (100 g)', calories: 105, protein_g: 23.0, carbs_g: 0, fat_g: 1.0, fiber_g: 0, category: 'Proteína' },
  { id: 'sys-salmon', name: 'Salmón a la plancha', serving_label: '150 g', calories: 310, protein_g: 33.0, carbs_g: 0, fat_g: 19.0, fiber_g: 0, category: 'Proteína' },
  { id: 'sys-tilapia', name: 'Filete de tilapia / pescado blanco', serving_label: '150 g', calories: 190, protein_g: 39.0, carbs_g: 0, fat_g: 3.5, fiber_g: 0, category: 'Proteína' },
  { id: 'sys-jamon-pavo', name: 'Pechuga de pavo en rebanadas', serving_label: '100 g (4 rebanadas)', calories: 105, protein_g: 18.0, carbs_g: 3.0, fat_g: 2.0, fiber_g: 0, category: 'Proteína' },
  { id: 'sys-chicharron-prensado', name: 'Chicharrón prensado', serving_label: '33 g', calories: 179, protein_g: 11.0, carbs_g: 0.5, fat_g: 14.5, fiber_g: 0, category: 'Proteína' },

  // Leguminosas y Carbohidratos MX
  { id: 'sys-frijoles-olla', name: 'Frijoles cocidos de la olla (sin grasa)', serving_label: '1 taza (175 g)', calories: 225, protein_g: 14.5, carbs_g: 40.0, fat_g: 0.9, fiber_g: 13.0, category: 'Carbohidrato' },
  { id: 'sys-frijoles-refritos', name: 'Frijoles refritos caseros', serving_label: '1/2 taza (120 g)', calories: 185, protein_g: 7.5, carbs_g: 22.0, fat_g: 7.5, fiber_g: 6.5, category: 'Carbohidrato' },
  { id: 'sys-lentejas', name: 'Lentejas cocidas', serving_label: '1 taza (198 g)', calories: 230, protein_g: 17.9, carbs_g: 39.9, fat_g: 0.8, fiber_g: 15.6, category: 'Carbohidrato' },
  { id: 'sys-tortilla-maiz', name: 'Tortilla de maíz tradicional', serving_label: '1 pieza (30 g)', calories: 64, protein_g: 1.7, carbs_g: 13.5, fat_g: 0.8, fiber_g: 1.9, category: 'Carbohidrato' },
  { id: 'sys-tostada-horneada', name: 'Tostadas horneadas (Susalia / Salmas)', serving_label: '2 piezas (22 g)', calories: 82, protein_g: 2.0, carbs_g: 16.5, fat_g: 1.0, fiber_g: 2.0, category: 'Carbohidrato' },
  { id: 'sys-arroz-blanco', name: 'Arroz blanco cocido', serving_label: '1/2 taza (90 g)', calories: 117, protein_g: 2.4, carbs_g: 25.5, fat_g: 0.3, fiber_g: 0.4, category: 'Carbohidrato' },
  { id: 'sys-avena', name: 'Avena en hojuelas cruda', serving_label: '1/2 taza (40 g)', calories: 152, protein_g: 5.4, carbs_g: 27.0, fat_g: 2.7, fiber_g: 4.0, category: 'Carbohidrato' },
  { id: 'sys-papa-cocida', name: 'Papa cocida o al horno', serving_label: '1 pieza mediana (150 g)', calories: 130, protein_g: 3.0, carbs_g: 30.0, fat_g: 0.2, fiber_g: 3.0, category: 'Carbohidrato' },
  { id: 'sys-pan-integral', name: 'Pan integral de caja', serving_label: '1 rebanada (28 g)', calories: 72, protein_g: 3.2, carbs_g: 12.5, fat_g: 1.1, fiber_g: 2.0, category: 'Carbohidrato' },

  // Verduras
  { id: 'sys-verduras-lahuerta', name: 'Guarnición de verduras (Brócoli, Coliflor, Zanahoria)', brand: 'La Huerta', serving_label: '250 g', calories: 75, protein_g: 4.5, carbs_g: 14.0, fat_g: 0.5, fiber_g: 6.5, category: 'Verdura' },
  { id: 'sys-nopales', name: 'Nopales asados o cocidos', serving_label: '1 taza (150 g)', calories: 25, protein_g: 2.0, carbs_g: 5.0, fat_g: 0.2, fiber_g: 3.5, category: 'Verdura' },
  { id: 'sys-ensalada-verde', name: 'Ensalada verde mixta (lechuga, pepino, jitomate)', serving_label: '1 plato grande (200 g)', calories: 35, protein_g: 2.0, carbs_g: 6.5, fat_g: 0.3, fiber_g: 3.0, category: 'Verdura' },
  { id: 'sys-brocoli', name: 'Brócoli al vapor', serving_label: '1 taza (150 g)', calories: 52, protein_g: 4.0, carbs_g: 10.5, fat_g: 0.5, fiber_g: 4.5, category: 'Verdura' },
  { id: 'sys-calabacitas', name: 'Calabacitas a la mexicana', serving_label: '1 taza (180 g)', calories: 45, protein_g: 2.2, carbs_g: 8.5, fat_g: 0.5, fiber_g: 2.5, category: 'Verdura' },

  // Frutas
  { id: 'sys-manzana', name: 'Manzana mediana', serving_label: '1 pieza (180 g)', calories: 95, protein_g: 0.5, carbs_g: 25.0, fat_g: 0.3, fiber_g: 4.4, category: 'Fruta' },
  { id: 'sys-platano', name: 'Plátano mediano', serving_label: '1 pieza (118 g)', calories: 105, protein_g: 1.3, carbs_g: 27.0, fat_g: 0.4, fiber_g: 3.1, category: 'Fruta' },
  { id: 'sys-frutos-rojos', name: 'Frutos rojos (fresa / mora / frambuesa)', serving_label: '1 taza (150 g)', calories: 65, protein_g: 1.2, carbs_g: 15.0, fat_g: 0.5, fiber_g: 4.5, category: 'Fruta' },
  { id: 'sys-papaya', name: 'Papaya picada', serving_label: '1 taza (145 g)', calories: 62, protein_g: 0.7, carbs_g: 15.7, fat_g: 0.4, fiber_g: 2.5, category: 'Fruta' },

  // Grasas Saludables y Aceites
  { id: 'sys-aguacate-50', name: 'Aguacate', serving_label: '50 g (1/3 pieza)', calories: 80, protein_g: 1.0, carbs_g: 4.3, fat_g: 7.4, fiber_g: 3.4, category: 'Grasa' },
  { id: 'sys-aceite-oliva', name: 'Aceite de oliva o aguacate', serving_label: '1 cucharada (14 g)', calories: 120, protein_g: 0, carbs_g: 0, fat_g: 14.0, fiber_g: 0, category: 'Grasa' },
  { id: 'sys-spray-coco', name: 'Spray de coco / antiadherente', serving_label: '1 disparo (1 seg)', calories: 15, protein_g: 0, carbs_g: 0, fat_g: 1.5, fiber_g: 0, category: 'Grasa' },
  { id: 'sys-almendras', name: 'Almendras o nueces naturales', serving_label: '28 g (puño chico)', calories: 164, protein_g: 6.0, carbs_g: 6.1, fat_g: 14.2, fiber_g: 3.5, category: 'Grasa' },
  { id: 'sys-crema-cacahuate', name: 'Crema de cacahuate sin azúcar', serving_label: '1 cucharada (16 g)', calories: 95, protein_g: 4.0, carbs_g: 3.2, fat_g: 8.0, fiber_g: 1.3, category: 'Grasa' },

  // Comidas Rápidas / Taquería / Bebidas
  { id: 'sys-taco-bistec', name: 'Taco de bistec o asada (tortilla normal)', serving_label: '1 taco', calories: 155, protein_g: 12.0, carbs_g: 14.0, fat_g: 5.5, fiber_g: 2.0, category: 'Comida Fuera' },
  { id: 'sys-taco-pastor', name: 'Taco al pastor (tortilla normal)', serving_label: '1 taco', calories: 165, protein_g: 10.5, carbs_g: 15.0, fat_g: 6.8, fiber_g: 2.0, category: 'Comida Fuera' },
  { id: 'sys-cafe-negro', name: 'Café americano negro sin azúcar', serving_label: '1 taza (240 ml)', calories: 5, protein_g: 0.3, carbs_g: 0, fat_g: 0, fiber_g: 0, category: 'Bebida' },
  { id: 'sys-cerveza-light', name: 'Cerveza light (355 ml)', serving_label: '1 lata/botella', calories: 95, protein_g: 0.7, carbs_g: 4.5, fat_g: 0, fiber_g: 0, category: 'Bebida' },
  { id: 'sys-cerveza-normal', name: 'Cerveza regular (355 ml)', serving_label: '1 lata/botella', calories: 150, protein_g: 1.6, carbs_g: 13.0, fat_g: 0, fiber_g: 0, category: 'Bebida' },
];

export function getLocalDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function shiftDateKey(dateKey: string, deltaDays: number): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + deltaDays);
  return getLocalDateKey(dt);
}

export function formatFriendlyDate(dateKey: string): string {
  const today = getLocalDateKey();
  if (dateKey === today) return 'Hoy';
  if (dateKey === shiftDateKey(today, -1)) return 'Ayer';
  if (dateKey === shiftDateKey(today, 1)) return 'Mañana';
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString('es-MX', { weekday: 'short', day: 'numeric', month: 'short' });
}

export function calculateMacroTargets(goal: Pick<LocalNutritionGoal, 'daily_calories' | 'carbs_pct' | 'fat_pct' | 'protein_pct'>) {
  return {
    carbs_g: Math.round((goal.daily_calories * (goal.carbs_pct / 100)) / 4),
    fat_g: Math.round((goal.daily_calories * (goal.fat_pct / 100)) / 9),
    protein_g: Math.round((goal.daily_calories * (goal.protein_pct / 100)) / 4),
  };
}

export function calculateMacroPercentages(carbsG: number, fatG: number, proteinG: number) {
  const cKcal = Math.max(0, carbsG) * 4;
  const fKcal = Math.max(0, fatG) * 9;
  const pKcal = Math.max(0, proteinG) * 4;
  const total = cKcal + fKcal + pKcal;
  if (total <= 0) {
    return { carbs_pct: 0, fat_pct: 0, protein_pct: 0 };
  }
  const carbs_pct = Math.round((cKcal / total) * 100);
  const fat_pct = Math.round((fKcal / total) * 100);
  const protein_pct = Math.max(0, 100 - carbs_pct - fat_pct);
  return { carbs_pct, fat_pct, protein_pct };
}

export function calculateRecommendedGoal(params: {
  weightKg: number;
  heightCm: number;
  ageYears: number;
  gender: string;
  activityLevel: LocalNutritionGoal['activity_level'];
  goalType: LocalNutritionGoal['goal_type'];
}) {
  const { weightKg, heightCm, ageYears, gender, activityLevel, goalType } = params;
  const base = 10 * weightKg + 6.25 * heightCm - 5 * ageYears;
  const isMale = gender.toLowerCase().startsWith('h') || gender.toLowerCase().startsWith('m') && !gender.toLowerCase().includes('muj');
  const tmb = isMale ? base + 5 : base - 161;

  const activityMult: Record<LocalNutritionGoal['activity_level'], number> = {
    sedentario: 1.2,
    ligero: 1.375,
    moderado: 1.55,
    alto: 1.725,
  };
  const tdee = tmb * activityMult[activityLevel];

  const goalAdjust: Record<LocalNutritionGoal['goal_type'], number> = {
    deficit_moderado: 0.80,
    deficit_suave: 0.85,
    mantenimiento: 1.0,
    superavit: 1.12,
  };
  const floor = tmb * 1.05;
  const rawTarget = tdee * goalAdjust[goalType];
  const daily_calories = Math.round(goalType === 'mantenimiento' ? rawTarget : Math.max(floor, rawTarget));

  // Reparto balanceado de Director de Nutrición (proteína alta ~30-35%, grasas ~28-30%, carbs resto)
  const protein_pct = goalType.startsWith('deficit') ? 32 : 28;
  const fat_pct = 28;
  const carbs_pct = 100 - protein_pct - fat_pct;

  return {
    tmb: Math.round(tmb),
    tdee: Math.round(tdee),
    daily_calories,
    carbs_pct,
    fat_pct,
    protein_pct,
  };
}

export function toLocalFoodItem(seed: CatalogFoodSeed): LocalFoodItem {
  const now = new Date().toISOString();
  return {
    ...seed,
    user_id: 'system',
    is_custom: 0,
    deleted: 0,
    created_at: now,
    updated_at: now,
    synced: 1,
  };
}

export interface PresetMealEntry {
  meal_type: 'desayuno' | 'almuerzo' | 'cena' | 'snack';
  food_id: string;
  food_name: string;
  serving_label: string;
  servings: number;
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  fiber_g: number;
}

// Registro exacto del desayuno de hoy (captura MyFitnessPal: 1,030 cal)
export const TODAY_MFP_BREAKFAST_PRESET: PresetMealEntry[] = [
  { meal_type: 'desayuno', food_id: 'sys-huevos-3', food_name: 'Huevos Revueltos', serving_label: '3 huevos', servings: 1, calories: 299, protein_g: 18.9, carbs_g: 1.8, fat_g: 23.0, fiber_g: 0 },
  { meal_type: 'desayuno', food_id: 'sys-verduras-lahuerta', food_name: 'Guarnición de verduras (Brócoli, Coliflor, Zanahoria)', serving_label: '250 g', servings: 1, calories: 75, protein_g: 4.5, carbs_g: 14.0, fat_g: 0.5, fiber_g: 6.5 },
  { meal_type: 'desayuno', food_id: 'sys-spray-coco', food_name: 'Spray de coco', serving_label: '1 disparo (1 seg)', servings: 1, calories: 15, protein_g: 0, carbs_g: 0, fat_g: 1.5, fiber_g: 0 },
  { meal_type: 'desayuno', food_id: 'sys-aguacate-50', food_name: 'Aguacate', serving_label: '50 g', servings: 1, calories: 80, protein_g: 1.0, carbs_g: 4.3, fat_g: 7.4, fiber_g: 3.4 },
  { meal_type: 'desayuno', food_id: 'sys-frijoles-olla', food_name: 'Frijoles cocidos', serving_label: '1 taza', servings: 1, calories: 382, protein_g: 14.5, carbs_g: 60.0, fat_g: 9.0, fiber_g: 13.0 },
  { meal_type: 'desayuno', food_id: 'sys-chicharron-prensado', food_name: 'Chicharrón prensado', serving_label: '33.33 g', servings: 1, calories: 179, protein_g: 11.0, carbs_g: 0.5, fat_g: 14.5, fiber_g: 0 },
];

// Plan optimizado del Director de Nutrición (~1,950 kcal | ~157 g Prot | Anti-grasa visceral)
export const DIRECTOR_OPTIMAL_PLAN_PRESET: PresetMealEntry[] = [
  // Desayuno (~560 kcal | 43g P)
  { meal_type: 'desayuno', food_id: 'sys-huevo-1', food_name: 'Huevo entero (revuelto o cocido)', serving_label: '1 pieza (50 g)', servings: 2, calories: 144, protein_g: 12.6, carbs_g: 0.8, fat_g: 9.6, fiber_g: 0 },
  { meal_type: 'desayuno', food_id: 'sys-claras-100', food_name: 'Claras de huevo líquidas', serving_label: '100 ml (3 claras)', servings: 1.5, calories: 78, protein_g: 16.5, carbs_g: 1.1, fat_g: 0.3, fiber_g: 0 },
  { meal_type: 'desayuno', food_id: 'sys-verduras-lahuerta', food_name: 'Guarnición de verduras (Brócoli, Coliflor, Zanahoria)', serving_label: '250 g', servings: 1, calories: 75, protein_g: 4.5, carbs_g: 14.0, fat_g: 0.5, fiber_g: 6.5 },
  { meal_type: 'desayuno', food_id: 'sys-frijoles-olla', food_name: 'Frijoles cocidos de la olla (sin grasa)', serving_label: '1 taza (175 g)', servings: 0.5, calories: 113, protein_g: 7.3, carbs_g: 20.0, fat_g: 0.5, fiber_g: 6.5 },
  { meal_type: 'desayuno', food_id: 'sys-aguacate-50', food_name: 'Aguacate', serving_label: '50 g (1/3 pieza)', servings: 1, calories: 80, protein_g: 1.0, carbs_g: 4.3, fat_g: 7.4, fiber_g: 3.4 },
  { meal_type: 'desayuno', food_id: 'sys-spray-coco', food_name: 'Spray de coco / antiadherente', serving_label: '1 disparo (1 seg)', servings: 1, calories: 15, protein_g: 0, carbs_g: 0, fat_g: 1.5, fiber_g: 0 },

  // Almuerzo (~640 kcal | 56g P)
  { meal_type: 'almuerzo', food_id: 'sys-pechuga-pollo', food_name: 'Pechuga de pollo a la plancha', serving_label: '150 g cocida', servings: 1.2, calories: 294, protein_g: 55.2, carbs_g: 0, fat_g: 6.5, fiber_g: 0 },
  { meal_type: 'almuerzo', food_id: 'sys-ensalada-verde', food_name: 'Ensalada verde mixta (lechuga, pepino, jitomate)', serving_label: '1 plato grande (200 g)', servings: 1, calories: 35, protein_g: 2.0, carbs_g: 6.5, fat_g: 0.3, fiber_g: 3.0 },
  { meal_type: 'almuerzo', food_id: 'sys-tortilla-maiz', food_name: 'Tortilla de maíz tradicional', serving_label: '1 pieza (30 g)', servings: 2, calories: 128, protein_g: 3.4, carbs_g: 27.0, fat_g: 1.6, fiber_g: 3.8 },
  { meal_type: 'almuerzo', food_id: 'sys-arroz-blanco', food_name: 'Arroz blanco cocido', serving_label: '1/2 taza (90 g)', servings: 1, calories: 117, protein_g: 2.4, carbs_g: 25.5, fat_g: 0.3, fiber_g: 0.4 },
  { meal_type: 'almuerzo', food_id: 'sys-aceite-oliva', food_name: 'Aceite de oliva o aguacate', serving_label: '1 cucharada (14 g)', servings: 0.5, calories: 60, protein_g: 0, carbs_g: 0, fat_g: 7.0, fiber_g: 0 },

  // Snack Media Tarde (~185 kcal | 25g P)
  { meal_type: 'snack', food_id: 'sys-whey', food_name: 'Proteína Whey Isolate (1 scoop)', serving_label: '1 scoop (30 g)', servings: 1, calories: 115, protein_g: 25.0, carbs_g: 1.5, fat_g: 1.0, fiber_g: 0 },
  { meal_type: 'snack', food_id: 'sys-frutos-rojos', food_name: 'Frutos rojos (fresa / mora / frambuesa)', serving_label: '1 taza (150 g)', servings: 1, calories: 65, protein_g: 1.2, carbs_g: 15.0, fat_g: 0.5, fiber_g: 4.5 },

  // Cena Sin Harinas (~400 kcal | 48g P)
  { meal_type: 'cena', food_id: 'sys-atun-agua', food_name: 'Atún en agua (lata o sobre drenado)', serving_label: '1 sobre/lata (100 g)', servings: 2, calories: 210, protein_g: 46.0, carbs_g: 0, fat_g: 2.0, fiber_g: 0 },
  { meal_type: 'cena', food_id: 'sys-nopales', food_name: 'Nopales asados o cocidos', serving_label: '1 taza (150 g)', servings: 1, calories: 25, protein_g: 2.0, carbs_g: 5.0, fat_g: 0.2, fiber_g: 3.5 },
  { meal_type: 'cena', food_id: 'sys-tostada-horneada', food_name: 'Tostadas horneadas (Susalia / Salmas)', serving_label: '2 piezas (22 g)', servings: 1, calories: 82, protein_g: 2.0, carbs_g: 16.5, fat_g: 1.0, fiber_g: 2.0 },
  { meal_type: 'cena', food_id: 'sys-aguacate-50', food_name: 'Aguacate', serving_label: '50 g (1/3 pieza)', servings: 1, calories: 80, protein_g: 1.0, carbs_g: 4.3, fat_g: 7.4, fiber_g: 3.4 },
];

// Plan personalizado Mar 15 - Vie 18 Dic 2026 (Sin carnicería, suave para gastritis, ~1,900-1,950 kcal)
export const WEEK_PLAN_DEC_15_18: Record<string, PresetMealEntry[]> = {
  // MARTES 15 DIC (~1,916 kcal | 173 g Prot)
  '2026-12-15': [
    // Desayuno ya realizado hoy (470 cal)
    { meal_type: 'desayuno', food_id: 'sys-huevo-1', food_name: 'Huevo entero (revuelto o cocido)', serving_label: '1 pieza (50 g)', servings: 2, calories: 144, protein_g: 12.6, carbs_g: 0.8, fat_g: 9.6, fiber_g: 0 },
    { meal_type: 'desayuno', food_id: 'sys-claras-100', food_name: 'Claras de huevo líquidas', serving_label: '100 ml (3 claras)', servings: 1.5, calories: 78, protein_g: 16.5, carbs_g: 1.1, fat_g: 0.3, fiber_g: 0 },
    { meal_type: 'desayuno', food_id: 'sys-verduras-lahuerta', food_name: 'Guarnición de verduras (Brócoli, Coliflor, Zanahoria)', serving_label: '250 g', servings: 1, calories: 75, protein_g: 4.5, carbs_g: 14.0, fat_g: 0.5, fiber_g: 6.5 },
    { meal_type: 'desayuno', food_id: 'sys-aceite-oliva', food_name: 'Aceite de oliva o aguacate', serving_label: '1 cucharada (14 g)', servings: 0.5, calories: 60, protein_g: 0, carbs_g: 0, fat_g: 7.0, fiber_g: 0 },
    { meal_type: 'desayuno', food_id: 'sys-frijoles-olla', food_name: 'Frijoles cocidos de la olla (sin grasa)', serving_label: '1 taza (175 g)', servings: 0.5, calories: 113, protein_g: 7.3, carbs_g: 20.0, fat_g: 0.5, fiber_g: 6.5 },
    // Comida (~621 cal)
    { meal_type: 'almuerzo', food_id: 'sys-atun-agua', food_name: 'Atún en agua (lata o sobre drenado)', serving_label: '1 sobre/lata (100 g)', servings: 2, calories: 210, protein_g: 46.0, carbs_g: 0, fat_g: 2.0, fiber_g: 0 },
    { meal_type: 'almuerzo', food_id: 'sys-queso-panela', food_name: 'Queso panela', serving_label: '100 g', servings: 0.6, calories: 117, protein_g: 10.8, carbs_g: 1.2, fat_g: 7.8, fiber_g: 0 },
    { meal_type: 'almuerzo', food_id: 'sys-nopales', food_name: 'Nopales asados o cocidos', serving_label: '1 taza (150 g)', servings: 1, calories: 25, protein_g: 2.0, carbs_g: 5.0, fat_g: 0.2, fiber_g: 3.5 },
    { meal_type: 'almuerzo', food_id: 'sys-tostada-horneada', food_name: 'Tostadas horneadas (Susalia / Salmas)', serving_label: '2 piezas (22 g)', servings: 1, calories: 82, protein_g: 2.0, carbs_g: 16.5, fat_g: 1.0, fiber_g: 2.0 },
    { meal_type: 'almuerzo', food_id: 'sys-arroz-blanco', food_name: 'Arroz blanco cocido', serving_label: '1/2 taza (90 g)', servings: 1, calories: 117, protein_g: 2.4, carbs_g: 25.5, fat_g: 0.3, fiber_g: 0.4 },
    { meal_type: 'almuerzo', food_id: 'sys-aguacate-50', food_name: 'Aguacate', serving_label: '50 g (1/3 pieza)', servings: 0.9, calories: 70, protein_g: 0.9, carbs_g: 3.9, fat_g: 6.7, fiber_g: 3.1 },
    // Snack tarde (~395 cal)
    { meal_type: 'snack', food_id: 'sys-whey', food_name: 'Proteína Whey Isolate (1 scoop)', serving_label: '1 scoop (30 g)', servings: 1, calories: 115, protein_g: 25.0, carbs_g: 1.5, fat_g: 1.0, fiber_g: 0 },
    { meal_type: 'snack', food_id: 'sys-manzana', food_name: 'Manzana mediana', serving_label: '1 pieza (180 g)', servings: 1, calories: 95, protein_g: 0.5, carbs_g: 25.0, fat_g: 0.3, fiber_g: 4.4 },
    { meal_type: 'snack', food_id: 'sys-almendras', food_name: 'Almendras o nueces naturales', serving_label: '28 g (puño chico)', servings: 0.65, calories: 107, protein_g: 3.9, carbs_g: 4.0, fat_g: 9.2, fiber_g: 2.3 },
    { meal_type: 'snack', food_id: 'sys-papaya', food_name: 'Papaya picada', serving_label: '1 taza (145 g)', servings: 1, calories: 62, protein_g: 0.7, carbs_g: 15.7, fat_g: 0.4, fiber_g: 2.5 },
    // Cena sin harinas (~430 cal)
    { meal_type: 'cena', food_id: 'sys-jamon-pavo', food_name: 'Pechuga de pavo en rebanadas', serving_label: '100 g (4 rebanadas)', servings: 1.5, calories: 158, protein_g: 27.0, carbs_g: 4.5, fat_g: 3.0, fiber_g: 0 },
    { meal_type: 'cena', food_id: 'sys-queso-panela', food_name: 'Queso panela', serving_label: '100 g', servings: 0.8, calories: 156, protein_g: 14.4, carbs_g: 1.6, fat_g: 10.4, fiber_g: 0 },
    { meal_type: 'cena', food_id: 'sys-calabacitas', food_name: 'Calabacitas a la mexicana', serving_label: '1 taza (180 g)', servings: 1, calories: 45, protein_g: 2.2, carbs_g: 8.5, fat_g: 0.5, fiber_g: 2.5 },
    { meal_type: 'cena', food_id: 'sys-aguacate-50', food_name: 'Aguacate', serving_label: '50 g (1/3 pieza)', servings: 0.9, calories: 72, protein_g: 0.9, carbs_g: 3.9, fat_g: 6.7, fiber_g: 3.1 },
  ],

  // MIÉRCOLES 16 DIC (~1,825 kcal | 173 g Prot) — Inventario real del súper
  '2026-12-16': [
    // Desayuno (466 cal)
    { meal_type: 'desayuno', food_id: 'sys-claras-100', food_name: 'Claras de huevo líquidas (San Juan)', serving_label: '100 ml', servings: 2, calories: 104, protein_g: 22.0, carbs_g: 1.4, fat_g: 0.4, fiber_g: 0 },
    { meal_type: 'desayuno', food_id: 'sys-huevo-1', food_name: 'Huevo entero (revuelto o cocido)', serving_label: '1 pieza (50 g)', servings: 1, calories: 72, protein_g: 6.3, carbs_g: 0.4, fat_g: 4.8, fiber_g: 0 },
    { meal_type: 'desayuno', food_id: 'sys-aceite-oliva', food_name: 'Aceite de oliva o aguacate', serving_label: '1 cucharada (14 g)', servings: 0.5, calories: 60, protein_g: 0, carbs_g: 0, fat_g: 7.0, fiber_g: 0 },
    { meal_type: 'desayuno', food_id: 'sys-nopales', food_name: 'Nopales asados o cocidos + Espinacas', serving_label: '1 taza + 1 puño', servings: 1, calories: 37, protein_g: 2.8, carbs_g: 6.5, fat_g: 0.3, fiber_g: 4.5 },
    { meal_type: 'desayuno', food_id: 'sys-frijoles-olla', food_name: 'Frijoles cocidos de la olla (sin grasa)', serving_label: '1 taza (175 g)', servings: 0.5, calories: 113, protein_g: 7.3, carbs_g: 20.0, fat_g: 0.5, fiber_g: 6.5 },
    { meal_type: 'desayuno', food_id: 'sys-aguacate-50', food_name: 'Aguacate', serving_label: '50 g (1/3 pieza)', servings: 1, calories: 80, protein_g: 1.0, carbs_g: 4.3, fat_g: 7.4, fiber_g: 3.4 },
    // Comida (~655 cal)
    { meal_type: 'almuerzo', food_id: 'sys-pechuga-pollo', food_name: 'Pechuga de pollo a la plancha', serving_label: '150 g cocida', servings: 1.2, calories: 294, protein_g: 55.2, carbs_g: 0, fat_g: 6.5, fiber_g: 0 },
    { meal_type: 'almuerzo', food_id: 'sys-frijoles-olla', food_name: 'Frijoles cocidos de la olla (sin grasa)', serving_label: '1 taza (175 g)', servings: 0.5, calories: 113, protein_g: 7.3, carbs_g: 20.0, fat_g: 0.5, fiber_g: 6.5 },
    { meal_type: 'almuerzo', food_id: 'sys-tortilla-maiz', food_name: 'Tortilla de maíz tradicional', serving_label: '1 pieza (30 g)', servings: 2, calories: 128, protein_g: 3.4, carbs_g: 27.0, fat_g: 1.6, fiber_g: 3.8 },
    { meal_type: 'almuerzo', food_id: 'sys-calabacitas', food_name: 'Calabacitas / Chayote cocidos', serving_label: '1 taza (180 g)', servings: 1, calories: 40, protein_g: 2.0, carbs_g: 8.0, fat_g: 0.4, fiber_g: 2.5 },
    { meal_type: 'almuerzo', food_id: 'sys-aguacate-50', food_name: 'Aguacate', serving_label: '50 g (1/3 pieza)', servings: 1, calories: 80, protein_g: 1.0, carbs_g: 4.3, fat_g: 7.4, fiber_g: 3.4 },
    // Snack 4:30-5:00 PM (~277 cal)
    { meal_type: 'snack', food_id: 'sys-yogurt-griego', food_name: 'Yogurt Alpura Griego Deslactosado Sin Azúcar', serving_label: '150 g (4-5 cdas)', servings: 1, calories: 90, protein_g: 15.0, carbs_g: 5.5, fat_g: 0.4, fiber_g: 0 },
    { meal_type: 'snack', food_id: 'sys-frutos-rojos', food_name: 'Fresas frescas', serving_label: '1 taza (150 g)', servings: 1, calories: 50, protein_g: 1.0, carbs_g: 11.5, fat_g: 0.4, fiber_g: 3.0 },
    { meal_type: 'snack', food_id: 'sys-almendras', food_name: 'Almendras Okko sin sal', serving_label: '28 g', servings: 0.65, calories: 107, protein_g: 3.9, carbs_g: 4.0, fat_g: 9.2, fiber_g: 2.3 },
    { meal_type: 'snack', food_id: 'sys-ensalada-verde', food_name: 'Jícama / Pepino picado (sin chile ni limón)', serving_label: '1 taza', servings: 1, calories: 30, protein_g: 0.8, carbs_g: 7.0, fat_g: 0.1, fiber_g: 3.0 },
    // Cena 7:00-7:30 PM (~397 cal)
    { meal_type: 'cena', food_id: 'sys-atun-agua', food_name: 'Atún en agua (lata o sobre drenado)', serving_label: '1 sobre/lata (100 g)', servings: 2, calories: 210, protein_g: 46.0, carbs_g: 0, fat_g: 2.0, fiber_g: 0 },
    { meal_type: 'cena', food_id: 'sys-nopales', food_name: 'Nopales asados o cocidos + Espinacas', serving_label: '1 taza + 1 puño', servings: 1, calories: 37, protein_g: 2.8, carbs_g: 6.5, fat_g: 0.3, fiber_g: 4.5 },
    { meal_type: 'cena', food_id: 'sys-tostada-horneada', food_name: 'Tostaditas Salmas (1 paquetito = 3 pzas)', serving_label: '1 paquetito (18 g)', servings: 1, calories: 70, protein_g: 1.8, carbs_g: 14.0, fat_g: 0.8, fiber_g: 1.5 },
    { meal_type: 'cena', food_id: 'sys-aguacate-50', food_name: 'Aguacate', serving_label: '50 g (1/3 pieza)', servings: 1, calories: 80, protein_g: 1.0, carbs_g: 4.3, fat_g: 7.4, fiber_g: 3.4 },
  ],

  // JUEVES 17 DIC (~1,920 kcal | 164 g Prot)
  '2026-12-17': [
    // Desayuno (~500 cal)
    { meal_type: 'desayuno', food_id: 'sys-claras-100', food_name: 'Claras de huevo líquidas (San Juan)', serving_label: '100 ml (3 claras)', servings: 2.5, calories: 130, protein_g: 27.5, carbs_g: 1.8, fat_g: 0.5, fiber_g: 0 },
    { meal_type: 'desayuno', food_id: 'sys-jamon-pavo', food_name: 'Pechuga de pavo en rebanadas', serving_label: '100 g (4 rebanadas)', servings: 0.8, calories: 84, protein_g: 14.4, carbs_g: 2.4, fat_g: 1.6, fiber_g: 0 },
    { meal_type: 'desayuno', food_id: 'sys-calabacitas', food_name: 'Calabacitas a la mexicana', serving_label: '1 taza (180 g)', servings: 1.5, calories: 68, protein_g: 3.3, carbs_g: 12.8, fat_g: 0.8, fiber_g: 3.8 },
    { meal_type: 'desayuno', food_id: 'sys-frijoles-olla', food_name: 'Frijoles cocidos de la olla (sin grasa)', serving_label: '1 taza (175 g)', servings: 0.5, calories: 113, protein_g: 7.3, carbs_g: 20.0, fat_g: 0.5, fiber_g: 6.5 },
    { meal_type: 'desayuno', food_id: 'sys-aguacate-50', food_name: 'Aguacate', serving_label: '50 g (1/3 pieza)', servings: 1, calories: 80, protein_g: 1.0, carbs_g: 4.3, fat_g: 7.4, fiber_g: 3.4 },
    // Comida (~630 cal)
    { meal_type: 'almuerzo', food_id: 'sys-queso-panela', food_name: 'Queso panela', serving_label: '100 g', servings: 1.5, calories: 293, protein_g: 27.0, carbs_g: 3.0, fat_g: 19.5, fiber_g: 0 },
    { meal_type: 'almuerzo', food_id: 'sys-atun-agua', food_name: 'Atún en agua (lata o sobre drenado)', serving_label: '1 sobre/lata (100 g)', servings: 1, calories: 105, protein_g: 23.0, carbs_g: 0, fat_g: 1.0, fiber_g: 0 },
    { meal_type: 'almuerzo', food_id: 'sys-arroz-blanco', food_name: 'Arroz blanco cocido', serving_label: '1/2 taza (90 g)', servings: 1, calories: 117, protein_g: 2.4, carbs_g: 25.5, fat_g: 0.3, fiber_g: 0.4 },
    { meal_type: 'almuerzo', food_id: 'sys-tostada-horneada', food_name: 'Tostadas horneadas (Susalia / Salmas)', serving_label: '2 piezas (22 g)', servings: 1, calories: 82, protein_g: 2.0, carbs_g: 16.5, fat_g: 1.0, fiber_g: 2.0 },
    { meal_type: 'almuerzo', food_id: 'sys-ensalada-verde', food_name: 'Ensalada verde mixta (lechuga, pepino, jitomate)', serving_label: '1 plato grande (200 g)', servings: 1, calories: 35, protein_g: 2.0, carbs_g: 6.5, fat_g: 0.3, fiber_g: 3.0 },
    // Snack tarde (~375 cal)
    { meal_type: 'snack', food_id: 'sys-whey', food_name: 'Proteína Whey Isolate (1 scoop)', serving_label: '1 scoop (30 g)', servings: 1, calories: 115, protein_g: 25.0, carbs_g: 1.5, fat_g: 1.0, fiber_g: 0 },
    { meal_type: 'snack', food_id: 'sys-manzana', food_name: 'Manzana mediana', serving_label: '1 pieza (180 g)', servings: 1, calories: 95, protein_g: 0.5, carbs_g: 25.0, fat_g: 0.3, fiber_g: 4.4 },
    { meal_type: 'snack', food_id: 'sys-almendras', food_name: 'Almendras o nueces naturales', serving_label: '28 g (puño chico)', servings: 1, calories: 164, protein_g: 6.0, carbs_g: 6.1, fat_g: 14.2, fiber_g: 3.5 },
    // Cena (~415 cal)
    { meal_type: 'cena', food_id: 'sys-atun-agua', food_name: 'Atún en agua (lata o sobre drenado)', serving_label: '1 sobre/lata (100 g)', servings: 2, calories: 210, protein_g: 46.0, carbs_g: 0, fat_g: 2.0, fiber_g: 0 },
    { meal_type: 'cena', food_id: 'sys-verduras-lahuerta', food_name: 'Guarnición de verduras (Brócoli, Coliflor, Zanahoria)', serving_label: '250 g', servings: 1, calories: 75, protein_g: 4.5, carbs_g: 14.0, fat_g: 0.5, fiber_g: 6.5 },
    { meal_type: 'cena', food_id: 'sys-aguacate-50', food_name: 'Aguacate', serving_label: '50 g (1/3 pieza)', servings: 1, calories: 80, protein_g: 1.0, carbs_g: 4.3, fat_g: 7.4, fiber_g: 3.4 },
    { meal_type: 'cena', food_id: 'sys-nopales', food_name: 'Nopales asados o cocidos', serving_label: '1 taza (150 g)', servings: 1.5, calories: 38, protein_g: 3.0, carbs_g: 7.5, fat_g: 0.3, fiber_g: 5.3 },
  ],

  // VIERNES 18 DIC (~1,935 kcal | 165 g Prot)
  '2026-12-18': [
    // Desayuno (~495 cal)
    { meal_type: 'desayuno', food_id: 'sys-claras-100', food_name: 'Claras de huevo líquidas (San Juan)', serving_label: '100 ml (3 claras)', servings: 2.5, calories: 130, protein_g: 27.5, carbs_g: 1.8, fat_g: 0.5, fiber_g: 0 },
    { meal_type: 'desayuno', food_id: 'sys-queso-panela', food_name: 'Queso panela', serving_label: '100 g', servings: 0.7, calories: 137, protein_g: 12.6, carbs_g: 1.4, fat_g: 9.1, fiber_g: 0 },
    { meal_type: 'desayuno', food_id: 'sys-verduras-lahuerta', food_name: 'Guarnición de verduras (Brócoli, Coliflor, Zanahoria)', serving_label: '250 g', servings: 1, calories: 75, protein_g: 4.5, carbs_g: 14.0, fat_g: 0.5, fiber_g: 6.5 },
    { meal_type: 'desayuno', food_id: 'sys-aceite-oliva', food_name: 'Aceite de oliva o aguacate', serving_label: '1 cucharada (14 g)', servings: 0.5, calories: 60, protein_g: 0, carbs_g: 0, fat_g: 7.0, fiber_g: 0 },
    { meal_type: 'desayuno', food_id: 'sys-papaya', food_name: 'Papaya picada', serving_label: '1 taza (145 g)', servings: 1.5, calories: 93, protein_g: 1.1, carbs_g: 23.6, fat_g: 0.6, fiber_g: 3.8 },
    // Comida (~645 cal)
    { meal_type: 'almuerzo', food_id: 'sys-atun-agua', food_name: 'Atún en agua (lata o sobre drenado)', serving_label: '1 sobre/lata (100 g)', servings: 2, calories: 210, protein_g: 46.0, carbs_g: 0, fat_g: 2.0, fiber_g: 0 },
    { meal_type: 'almuerzo', food_id: 'sys-frijoles-olla', food_name: 'Frijoles cocidos de la olla (sin grasa)', serving_label: '1 taza (175 g)', servings: 0.75, calories: 169, protein_g: 10.9, carbs_g: 30.0, fat_g: 0.7, fiber_g: 9.8 },
    { meal_type: 'almuerzo', food_id: 'sys-tortilla-maiz', food_name: 'Tortilla de maíz tradicional', serving_label: '1 pieza (30 g)', servings: 2, calories: 128, protein_g: 3.4, carbs_g: 27.0, fat_g: 1.6, fiber_g: 3.8 },
    { meal_type: 'almuerzo', food_id: 'sys-nopales', food_name: 'Nopales asados o cocidos', serving_label: '1 taza (150 g)', servings: 1.5, calories: 38, protein_g: 3.0, carbs_g: 7.5, fat_g: 0.3, fiber_g: 5.3 },
    { meal_type: 'almuerzo', food_id: 'sys-aguacate-50', food_name: 'Aguacate', serving_label: '50 g (1/3 pieza)', servings: 1, calories: 80, protein_g: 1.0, carbs_g: 4.3, fat_g: 7.4, fiber_g: 3.4 },
    // Snack tarde (~380 cal)
    { meal_type: 'snack', food_id: 'sys-yogurt-griego', food_name: 'Yogurt griego natural deslactosado sin azúcar', serving_label: '150 g', servings: 1.2, calories: 108, protein_g: 18.0, carbs_g: 6.6, fat_g: 0.5, fiber_g: 0 },
    { meal_type: 'snack', food_id: 'sys-manzana', food_name: 'Manzana mediana', serving_label: '1 pieza (180 g)', servings: 1, calories: 95, protein_g: 0.5, carbs_g: 25.0, fat_g: 0.3, fiber_g: 4.4 },
    { meal_type: 'snack', food_id: 'sys-almendras', food_name: 'Almendras o nueces naturales', serving_label: '28 g (puño chico)', servings: 1, calories: 164, protein_g: 6.0, carbs_g: 6.1, fat_g: 14.2, fiber_g: 3.5 },
    // Cena (~415 cal)
    { meal_type: 'cena', food_id: 'sys-jamon-pavo', food_name: 'Pechuga de pavo en rebanadas', serving_label: '100 g (4 rebanadas)', servings: 1.5, calories: 158, protein_g: 27.0, carbs_g: 4.5, fat_g: 3.0, fiber_g: 0 },
    { meal_type: 'cena', food_id: 'sys-queso-panela', food_name: 'Queso panela', serving_label: '100 g', servings: 0.8, calories: 156, protein_g: 14.4, carbs_g: 1.6, fat_g: 10.4, fiber_g: 0 },
    { meal_type: 'cena', food_id: 'sys-calabacitas', food_name: 'Calabacitas a la mexicana', serving_label: '1 taza (180 g)', servings: 1, calories: 45, protein_g: 2.2, carbs_g: 8.5, fat_g: 0.5, fiber_g: 2.5 },
    { meal_type: 'cena', food_id: 'sys-tostada-horneada', food_name: 'Tostadas horneadas (Susalia / Salmas)', serving_label: '2 piezas (22 g)', servings: 0.8, calories: 66, protein_g: 1.6, carbs_g: 13.2, fat_g: 0.8, fiber_g: 1.6 },
  ],
};

