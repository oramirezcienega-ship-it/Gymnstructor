import React, { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  ArrowLeftRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Flame,
  Plus,
  Search,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Utensils,
  X,
} from 'lucide-react';
import { db } from '../db/db';
import type {
  LocalBodyMetric,
  LocalFoodItem,
  LocalFoodLog,
  LocalNutritionGoal,
  MealType,
} from '../db/db';
import {
  DIRECTOR_OPTIMAL_PLAN_PRESET,
  SYSTEM_FOOD_CATALOG,
  TODAY_MFP_BREAKFAST_PRESET,
  WEEK_PLAN_DEC_15_18,
  calculateMacroPercentages,
  calculateMacroTargets,
  calculateRecommendedGoal,
  formatFriendlyDate,
  getLocalDateKey,
  shiftDateKey,
  toLocalFoodItem,
} from '../utils/nutrition';
import type { PresetMealEntry } from '../utils/nutrition';

interface NutritionViewProps {
  currentUserId: string | null;
  userHeight: number;
  userGender: string;
  userBirthDate: string;
  bodyMetrics: LocalBodyMetric[];
  triggerSync: (force?: boolean) => Promise<void>;
  isOnline: boolean;
}

const MEAL_SECTIONS: { key: MealType; label: string; subtitle: string }[] = [
  { key: 'desayuno', label: 'Desayuno', subtitle: 'Arranque metabólico y proteína' },
  { key: 'almuerzo', label: 'Almuerzo', subtitle: 'Comida principal del día' },
  { key: 'cena', label: 'Cena', subtitle: 'Cierre ligero y control calórico' },
  { key: 'snack', label: 'Snacks', subtitle: 'Colaciones, café o extras' },
];

const CATEGORIES = ['Todos', 'Proteína', 'Carbohidrato', 'Verdura', 'Fruta', 'Grasa', 'Comida Fuera', 'Bebida', 'Lácteos', 'Suplemento', 'Personalizado'];

function calcAge(birthDate: string): number {
  if (!birthDate) return 35;
  const b = new Date(birthDate);
  if (Number.isNaN(b.getTime())) return 35;
  const today = new Date();
  let age = today.getFullYear() - b.getFullYear();
  const m = today.getMonth() - b.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < b.getDate())) age--;
  return age > 10 && age < 100 ? age : 35;
}

export const NutritionView: React.FC<NutritionViewProps> = ({
  currentUserId,
  userHeight,
  userGender,
  userBirthDate,
  bodyMetrics,
  triggerSync,
  isOnline,
}) => {
  const [selectedDate, setSelectedDate] = useState<string>(() => getLocalDateKey());
  const [showGramsMode, setShowGramsMode] = useState<boolean>(false);

  // Modal de registro de alimentos
  const [activeMealModal, setActiveMealModal] = useState<MealType | null>(null);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedCategory, setSelectedCategory] = useState<string>('Todos');
  const [selectedFood, setSelectedFood] = useState<LocalFoodItem | null>(null);
  const [servingsInput, setServingsInput] = useState<string>('1');

  // Sub-modal crear alimento personalizado
  const [showCreateFood, setShowCreateFood] = useState<boolean>(false);
  const [customName, setCustomName] = useState('');
  const [customServing, setCustomServing] = useState('1 porción');
  const [customCalories, setCustomCalories] = useState('');
  const [customProtein, setCustomProtein] = useState('');
  const [customCarbs, setCustomCarbs] = useState('');
  const [customFat, setCustomFat] = useState('');
  const [customFiber, setCustomFiber] = useState('0');

  // Modal de metas (Director de Nutrición)
  const [showGoalsModal, setShowGoalsModal] = useState<boolean>(false);

  // Datos vivos desde Dexie
  const userGoal = useLiveQuery(async () => {
    if (!currentUserId) return undefined;
    return await db.nutrition_goals.get(currentUserId);
  }, [currentUserId]);

  const customFoods = useLiveQuery(async () => {
    if (!currentUserId) return [];
    return await db.food_items
      .where('user_id')
      .equals(currentUserId)
      .and((f) => f.deleted === 0)
      .toArray();
  }, [currentUserId]) || [];

  const dayLogs = useLiveQuery(async () => {
    if (!currentUserId) return [];
    return await db.food_logs
      .where('[user_id+log_date]')
      .equals([currentUserId, selectedDate])
      .and((l) => l.deleted === 0)
      .toArray();
  }, [currentUserId, selectedDate]) || [];

  const yesterdayKey = useMemo(() => shiftDateKey(selectedDate, -1), [selectedDate]);
  const yesterdayLogs = useLiveQuery(async () => {
    if (!currentUserId) return [];
    return await db.food_logs
      .where('[user_id+log_date]')
      .equals([currentUserId, yesterdayKey])
      .and((l) => l.deleted === 0)
      .toArray();
  }, [currentUserId, yesterdayKey]) || [];

  const allUserLogs = useLiveQuery(async () => {
    if (!currentUserId) return [];
    return await db.food_logs
      .where('user_id')
      .equals(currentUserId)
      .and((l) => l.deleted === 0)
      .toArray();
  }, [currentUserId]) || [];

  // Meta efectiva (si aún no guarda meta, usar cálculo inteligente por defecto)
  const latestWeight = useMemo(() => {
    const active = bodyMetrics.filter((m) => m.deleted === 0);
    if (active.length === 0) return 85;
    const sorted = [...active].sort(
      (a, b) => new Date(b.logged_at).getTime() - new Date(a.logged_at).getTime()
    );
    return sorted[0].weight || 85;
  }, [bodyMetrics]);

  const effectiveGoal: Pick<
    LocalNutritionGoal,
    'daily_calories' | 'carbs_pct' | 'fat_pct' | 'protein_pct' | 'goal_type' | 'activity_level'
  > = useMemo(() => {
    if (userGoal) return userGoal;
    return {
      daily_calories: 1950,
      carbs_pct: 35,
      fat_pct: 32,
      protein_pct: 33,
      goal_type: 'deficit_moderado',
      activity_level: 'ligero',
    };
  }, [userGoal]);

  // Estado del formulario de metas
  const [goalCalories, setGoalCalories] = useState<number>(effectiveGoal.daily_calories);
  const [goalCarbsPct, setGoalCarbsPct] = useState<number>(effectiveGoal.carbs_pct);
  const [goalFatPct, setGoalFatPct] = useState<number>(effectiveGoal.fat_pct);
  const [goalProteinPct, setGoalProteinPct] = useState<number>(effectiveGoal.protein_pct);
  const [goalType, setGoalType] = useState<LocalNutritionGoal['goal_type']>(effectiveGoal.goal_type);
  const [activityLevel, setActivityLevel] = useState<LocalNutritionGoal['activity_level']>(effectiveGoal.activity_level);

  const openGoalsModal = () => {
    setGoalCalories(effectiveGoal.daily_calories);
    setGoalCarbsPct(effectiveGoal.carbs_pct);
    setGoalFatPct(effectiveGoal.fat_pct);
    setGoalProteinPct(effectiveGoal.protein_pct);
    setGoalType(effectiveGoal.goal_type);
    setActivityLevel(effectiveGoal.activity_level);
    setShowGoalsModal(true);
  };

  // Totales del día
  const dayTotals = useMemo(() => {
    return dayLogs.reduce(
      (acc, l) => ({
        calories: acc.calories + l.calories,
        protein_g: acc.protein_g + l.protein_g,
        carbs_g: acc.carbs_g + l.carbs_g,
        fat_g: acc.fat_g + l.fat_g,
        fiber_g: acc.fiber_g + (l.fiber_g || 0),
      }),
      { calories: 0, protein_g: 0, carbs_g: 0, fat_g: 0, fiber_g: 0 }
    );
  }, [dayLogs]);

  const macroTargets = useMemo(() => calculateMacroTargets(effectiveGoal), [effectiveGoal]);
  const dayMacroPcts = useMemo(
    () => calculateMacroPercentages(dayTotals.carbs_g, dayTotals.fat_g, dayTotals.protein_g),
    [dayTotals]
  );

  const caloriesConsumed = Math.round(dayTotals.calories);
  const caloriesRemaining = effectiveGoal.daily_calories - caloriesConsumed;
  const caloriesProgressPct = Math.min(
    100,
    Math.round((caloriesConsumed / Math.max(1, effectiveGoal.daily_calories)) * 100)
  );
  const isOverCalories = caloriesRemaining < 0;

  // Tira semanal (D L M M J V S alrededor de selectedDate)
  const weekStrip = useMemo(() => {
    const [y, m, d] = selectedDate.split('-').map(Number);
    const ref = new Date(y, m - 1, d);
    const dayOfWeek = ref.getDay(); // 0 = Domingo
    const sunday = new Date(ref);
    sunday.setDate(ref.getDate() - dayOfWeek);

    const loggedDates = new Set(allUserLogs.map((l) => l.log_date));
    const labels = ['d', 'l', 'm', 'm', 'j', 'v', 's'];

    return labels.map((label, idx) => {
      const dt = new Date(sunday);
      dt.setDate(sunday.getDate() + idx);
      const key = getLocalDateKey(dt);
      return {
        label,
        dateKey: key,
        hasLogs: loggedDates.has(key),
        isSelected: key === selectedDate,
      };
    });
  }, [selectedDate, allUserLogs]);

  // Racha de días consecutivos con registro hasta hoy
  const streakDays = useMemo(() => {
    const loggedDates = new Set(allUserLogs.map((l) => l.log_date));
    let streak = 0;
    let cursor = getLocalDateKey();
    if (!loggedDates.has(cursor)) {
      cursor = shiftDateKey(cursor, -1);
    }
    while (loggedDates.has(cursor)) {
      streak++;
      cursor = shiftDateKey(cursor, -1);
    }
    return streak;
  }, [allUserLogs]);

  // Catálogo unificado (personalizados + sistema)
  const unifiedCatalog: LocalFoodItem[] = useMemo(() => {
    const systemItems = SYSTEM_FOOD_CATALOG.map(toLocalFoodItem);
    return [...customFoods, ...systemItems];
  }, [customFoods]);

  const filteredFoods = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return unifiedCatalog.filter((f) => {
      const matchesCat =
        selectedCategory === 'Todos' ||
        (selectedCategory === 'Personalizado' ? f.is_custom === 1 : f.category === selectedCategory);
      const matchesSearch =
        !q ||
        f.name.toLowerCase().includes(q) ||
        (f.brand && f.brand.toLowerCase().includes(q)) ||
        f.category.toLowerCase().includes(q);
      return matchesCat && matchesSearch;
    });
  }, [unifiedCatalog, searchQuery, selectedCategory]);

  // Acciones CRUD
  const handleAddFoodLog = async () => {
    if (!currentUserId || !activeMealModal || !selectedFood) return;
    const mult = Math.max(0.1, Number.parseFloat(servingsInput) || 1);
    const now = new Date().toISOString();
    const newLog: LocalFoodLog = {
      id: crypto.randomUUID(),
      user_id: currentUserId,
      log_date: selectedDate,
      meal_type: activeMealModal,
      food_id: selectedFood.id,
      food_name: selectedFood.name,
      serving_label: selectedFood.serving_label,
      servings: Number(mult.toFixed(2)),
      calories: Math.round(selectedFood.calories * mult),
      protein_g: Number((selectedFood.protein_g * mult).toFixed(1)),
      carbs_g: Number((selectedFood.carbs_g * mult).toFixed(1)),
      fat_g: Number((selectedFood.fat_g * mult).toFixed(1)),
      fiber_g: Number((selectedFood.fiber_g * mult).toFixed(1)),
      deleted: 0,
      created_at: now,
      updated_at: now,
      synced: 0,
    };
    await db.food_logs.add(newLog);
    setSelectedFood(null);
    setServingsInput('1');
    setActiveMealModal(null);
    if (isOnline) triggerSync();
  };

  const hasUpdatedPresetForSelectedDate = Boolean(WEEK_PLAN_DEC_15_18[selectedDate]);

  const handleReplaceSelectedDateWithUpdatedPlan = async () => {
    if (!currentUserId || !WEEK_PLAN_DEC_15_18[selectedDate]) return;
    const now = new Date().toISOString();
    const existing = await db.food_logs
      .where('[user_id+log_date]')
      .equals([currentUserId, selectedDate])
      .and((l) => l.deleted === 0)
      .toArray();
    for (const item of existing) {
      await db.food_logs.update(item.id, { deleted: 1, updated_at: now, synced: 0 });
    }
    await insertPresetEntries(WEEK_PLAN_DEC_15_18[selectedDate]);
    setWeekPlanLoadedMsg(`¡Menú del ${formatFriendlyDate(selectedDate)} actualizado con tu inventario real!`);
  };

  const handleDeleteLog = async (logId: string) => {
    const now = new Date().toISOString();
    await db.food_logs.update(logId, { deleted: 1, updated_at: now, synced: 0 });
    if (isOnline) triggerSync();
  };

  const hasUpdatedPresetForSelectedDate = Boolean(WEEK_PLAN_DEC_15_18[selectedDate]);

  const handleReplaceSelectedDateWithUpdatedPlan = async () => {
    if (!currentUserId || !WEEK_PLAN_DEC_15_18[selectedDate]) return;
    const now = new Date().toISOString();
    const existing = await db.food_logs
      .where('[user_id+log_date]')
      .equals([currentUserId, selectedDate])
      .and((l) => l.deleted === 0)
      .toArray();
    for (const item of existing) {
      await db.food_logs.update(item.id, { deleted: 1, updated_at: now, synced: 0 });
    }
    await insertPresetEntries(WEEK_PLAN_DEC_15_18[selectedDate]);
    setWeekPlanLoadedMsg(`¡Menú del ${formatFriendlyDate(selectedDate)} actualizado con tu inventario real!`);
  };

  const handleCopyMealFromYesterday = async (mealType: MealType) => {
    if (!currentUserId) return;
    const toCopy = yesterdayLogs.filter((l) => l.meal_type === mealType);
    if (toCopy.length === 0) return;
    const now = new Date().toISOString();
    const clones: LocalFoodLog[] = toCopy.map((item) => ({
      ...item,
      id: crypto.randomUUID(),
      log_date: selectedDate,
      created_at: now,
      updated_at: now,
      synced: 0,
    }));
    await db.food_logs.bulkAdd(clones);
    if (isOnline) triggerSync();
  };

  const hasUpdatedPresetForSelectedDate = Boolean(WEEK_PLAN_DEC_15_18[selectedDate]);

  const handleReplaceSelectedDateWithUpdatedPlan = async () => {
    if (!currentUserId || !WEEK_PLAN_DEC_15_18[selectedDate]) return;
    const now = new Date().toISOString();
    const existing = await db.food_logs
      .where('[user_id+log_date]')
      .equals([currentUserId, selectedDate])
      .and((l) => l.deleted === 0)
      .toArray();
    for (const item of existing) {
      await db.food_logs.update(item.id, { deleted: 1, updated_at: now, synced: 0 });
    }
    await insertPresetEntries(WEEK_PLAN_DEC_15_18[selectedDate]);
    setWeekPlanLoadedMsg(`¡Menú del ${formatFriendlyDate(selectedDate)} actualizado con tu inventario real!`);
  };

  const insertPresetEntries = async (entries: PresetMealEntry[]) => {
    if (!currentUserId) return;
    const now = new Date().toISOString();
    const rows: LocalFoodLog[] = entries.map((e) => ({
      id: crypto.randomUUID(),
      user_id: currentUserId,
      log_date: selectedDate,
      meal_type: e.meal_type,
      food_id: e.food_id,
      food_name: e.food_name,
      serving_label: e.serving_label,
      servings: e.servings,
      calories: e.calories,
      protein_g: e.protein_g,
      carbs_g: e.carbs_g,
      fat_g: e.fat_g,
      fiber_g: e.fiber_g,
      deleted: 0,
      created_at: now,
      updated_at: now,
      synced: 0,
    }));
    await db.food_logs.bulkAdd(rows);
    if (isOnline) triggerSync();
  };

  const hasUpdatedPresetForSelectedDate = Boolean(WEEK_PLAN_DEC_15_18[selectedDate]);

  const handleReplaceSelectedDateWithUpdatedPlan = async () => {
    if (!currentUserId || !WEEK_PLAN_DEC_15_18[selectedDate]) return;
    const now = new Date().toISOString();
    const existing = await db.food_logs
      .where('[user_id+log_date]')
      .equals([currentUserId, selectedDate])
      .and((l) => l.deleted === 0)
      .toArray();
    for (const item of existing) {
      await db.food_logs.update(item.id, { deleted: 1, updated_at: now, synced: 0 });
    }
    await insertPresetEntries(WEEK_PLAN_DEC_15_18[selectedDate]);
    setWeekPlanLoadedMsg(`¡Menú del ${formatFriendlyDate(selectedDate)} actualizado con tu inventario real!`);
  };

  const hasBreakfastToday = dayLogs.some((l) => l.meal_type === 'desayuno');
  const hasRestOfDayToday = dayLogs.some((l) => l.meal_type !== 'desayuno');

  const handleLoadMfpBreakfast = async () => {
    await insertPresetEntries(TODAY_MFP_BREAKFAST_PRESET);
  };

  const handleLoadDirectorPlan = async () => {
    if (hasBreakfastToday) {
      await insertPresetEntries(
        DIRECTOR_OPTIMAL_PLAN_PRESET.filter((e) => e.meal_type !== 'desayuno')
      );
    } else {
      await insertPresetEntries(DIRECTOR_OPTIMAL_PLAN_PRESET);
    }
  };

  const [weekPlanLoadedMsg, setWeekPlanLoadedMsg] = useState<string | null>(null);

  const handleLoadWeekPlanDec15To18 = async () => {
    if (!currentUserId) return;
    const now = new Date().toISOString();
    const toInsert: LocalFoodLog[] = [];

    for (const [dateKey, entries] of Object.entries(WEEK_PLAN_DEC_15_18)) {
      const existingForDate = await db.food_logs
        .where('[user_id+log_date]')
        .equals([currentUserId, dateKey])
        .and((l) => l.deleted === 0)
        .toArray();
      const existingMeals = new Set(existingForDate.map((l) => l.meal_type));

      for (const e of entries) {
        if (existingMeals.has(e.meal_type)) continue;
        toInsert.push({
          id: crypto.randomUUID(),
          user_id: currentUserId,
          log_date: dateKey,
          meal_type: e.meal_type,
          food_id: e.food_id,
          food_name: e.food_name,
          serving_label: e.serving_label,
          servings: e.servings,
          calories: e.calories,
          protein_g: e.protein_g,
          carbs_g: e.carbs_g,
          fat_g: e.fat_g,
          fiber_g: e.fiber_g,
          deleted: 0,
          created_at: now,
          updated_at: now,
          synced: 0,
        });
      }
    }

    if (toInsert.length > 0) {
      await db.food_logs.bulkAdd(toInsert);
    }

    if (!userGoal) {
      await db.nutrition_goals.put({
        id: currentUserId,
        user_id: currentUserId,
        daily_calories: 1950,
        carbs_pct: 35,
        fat_pct: 32,
        protein_pct: 33,
        goal_type: 'deficit_moderado',
        activity_level: 'ligero',
        created_at: now,
        updated_at: now,
        synced: 0,
      });
    }

    setWeekPlanLoadedMsg(
      toInsert.length > 0
        ? `¡Listo! Se cargaron ${toInsert.length} alimentos del Mar 15 al Vie 18 Dic.`
        : 'Tu dieta del Mar 15 al Vie 18 Dic ya estaba cargada.'
    );
    if (isOnline) triggerSync();
  };

  const hasUpdatedPresetForSelectedDate = Boolean(WEEK_PLAN_DEC_15_18[selectedDate]);

  const handleReplaceSelectedDateWithUpdatedPlan = async () => {
    if (!currentUserId || !WEEK_PLAN_DEC_15_18[selectedDate]) return;
    const now = new Date().toISOString();
    const existing = await db.food_logs
      .where('[user_id+log_date]')
      .equals([currentUserId, selectedDate])
      .and((l) => l.deleted === 0)
      .toArray();
    for (const item of existing) {
      await db.food_logs.update(item.id, { deleted: 1, updated_at: now, synced: 0 });
    }
    await insertPresetEntries(WEEK_PLAN_DEC_15_18[selectedDate]);
    setWeekPlanLoadedMsg(`¡Menú del ${formatFriendlyDate(selectedDate)} actualizado con tu inventario real!`);
  };

  const handleCreateCustomFood = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUserId || !customName.trim()) return;
    const now = new Date().toISOString();
    const newItem: LocalFoodItem = {
      id: crypto.randomUUID(),
      user_id: currentUserId,
      name: customName.trim(),
      serving_label: customServing.trim() || '1 porción',
      calories: Math.max(0, Number.parseFloat(customCalories) || 0),
      protein_g: Math.max(0, Number.parseFloat(customProtein) || 0),
      carbs_g: Math.max(0, Number.parseFloat(customCarbs) || 0),
      fat_g: Math.max(0, Number.parseFloat(customFat) || 0),
      fiber_g: Math.max(0, Number.parseFloat(customFiber) || 0),
      category: 'Personalizado',
      is_custom: 1,
      deleted: 0,
      created_at: now,
      updated_at: now,
      synced: 0,
    };
    await db.food_items.add(newItem);
    setCustomName('');
    setCustomServing('1 porción');
    setCustomCalories('');
    setCustomProtein('');
    setCustomCarbs('');
    setCustomFat('');
    setCustomFiber('0');
    setShowCreateFood(false);
    setSelectedFood(newItem);
    setServingsInput('1');
    if (isOnline) triggerSync();
  };

  const hasUpdatedPresetForSelectedDate = Boolean(WEEK_PLAN_DEC_15_18[selectedDate]);

  const handleReplaceSelectedDateWithUpdatedPlan = async () => {
    if (!currentUserId || !WEEK_PLAN_DEC_15_18[selectedDate]) return;
    const now = new Date().toISOString();
    const existing = await db.food_logs
      .where('[user_id+log_date]')
      .equals([currentUserId, selectedDate])
      .and((l) => l.deleted === 0)
      .toArray();
    for (const item of existing) {
      await db.food_logs.update(item.id, { deleted: 1, updated_at: now, synced: 0 });
    }
    await insertPresetEntries(WEEK_PLAN_DEC_15_18[selectedDate]);
    setWeekPlanLoadedMsg(`¡Menú del ${formatFriendlyDate(selectedDate)} actualizado con tu inventario real!`);
  };

  const handleAutoCalculateGoals = (
    nextGoalType: LocalNutritionGoal['goal_type'],
    nextActivity: LocalNutritionGoal['activity_level']
  ) => {
    setGoalType(nextGoalType);
    setActivityLevel(nextActivity);
    const rec = calculateRecommendedGoal({
      weightKg: latestWeight,
      heightCm: userHeight > 50 ? userHeight : 171,
      ageYears: calcAge(userBirthDate),
      gender: userGender || 'Hombre',
      activityLevel: nextActivity,
      goalType: nextGoalType,
    });
    setGoalCalories(rec.daily_calories);
    setGoalCarbsPct(rec.carbs_pct);
    setGoalFatPct(rec.fat_pct);
    setGoalProteinPct(rec.protein_pct);
  };

  const handleSaveGoals = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUserId) return;
    const totalPct = goalCarbsPct + goalFatPct + goalProteinPct;
    if (totalPct !== 100) {
      alert(`Los porcentajes de macronutrientes deben sumar 100% (actual: ${totalPct}%).`);
      return;
    }
    const now = new Date().toISOString();
    const record: LocalNutritionGoal = {
      id: currentUserId,
      user_id: currentUserId,
      daily_calories: Math.max(1200, Math.round(goalCalories)),
      carbs_pct: goalCarbsPct,
      fat_pct: goalFatPct,
      protein_pct: goalProteinPct,
      goal_type: goalType,
      activity_level: activityLevel,
      created_at: userGoal?.created_at || now,
      updated_at: now,
      synced: 0,
    };
    await db.nutrition_goals.put(record);
    setShowGoalsModal(false);
    if (isOnline) triggerSync();
  };

  const hasUpdatedPresetForSelectedDate = Boolean(WEEK_PLAN_DEC_15_18[selectedDate]);

  const handleReplaceSelectedDateWithUpdatedPlan = async () => {
    if (!currentUserId || !WEEK_PLAN_DEC_15_18[selectedDate]) return;
    const now = new Date().toISOString();
    const existing = await db.food_logs
      .where('[user_id+log_date]')
      .equals([currentUserId, selectedDate])
      .and((l) => l.deleted === 0)
      .toArray();
    for (const item of existing) {
      await db.food_logs.update(item.id, { deleted: 1, updated_at: now, synced: 0 });
    }
    await insertPresetEntries(WEEK_PLAN_DEC_15_18[selectedDate]);
    setWeekPlanLoadedMsg(`¡Menú del ${formatFriendlyDate(selectedDate)} actualizado con tu inventario real!`);
  };

  const proteinRemaining = Math.max(0, Math.round(macroTargets.protein_g - dayTotals.protein_g));

  return (
    <div className="space-y-5 pb-20 md:pb-8 animate-fade-in">
      {/* HEADER DEL DÍA + METAS + RACHA */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setSelectedDate((d) => shiftDateKey(d, -1))}
            className="p-2 rounded-xl bg-slate-900 border border-slate-800 text-slate-300 hover:text-white hover:border-slate-700 cursor-pointer"
            title="Día anterior"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            onClick={() => setSelectedDate(getLocalDateKey())}
            className="px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-800 text-white font-bold text-sm hover:border-emerald-500/40 cursor-pointer flex items-center gap-1.5"
          >
            <Utensils className="w-4 h-4 text-emerald-400" />
            <span>{formatFriendlyDate(selectedDate)}</span>
          </button>
          <button
            onClick={() => setSelectedDate((d) => shiftDateKey(d, 1))}
            className="p-2 rounded-xl bg-slate-900 border border-slate-800 text-slate-300 hover:text-white hover:border-slate-700 cursor-pointer"
            title="Día siguiente"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center gap-2">
          <div
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-300 text-xs font-bold"
            title="Días consecutivos registrando alimentos"
          >
            <Flame className="w-4 h-4 text-amber-400" />
            <span>{streakDays}</span>
          </div>
          <button
            onClick={openGoalsModal}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 hover:bg-emerald-500/20 text-xs font-bold cursor-pointer transition-all"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>Metas</span>
          </button>
        </div>
      </div>

      {/* TIRA SEMANAL (Estilo MyFitnessPal) */}
      <div className="grid grid-cols-7 gap-2 bg-slate-900/60 border border-slate-800/80 rounded-2xl p-3">
        {weekStrip.map((day) => (
          <button
            key={day.dateKey}
            onClick={() => setSelectedDate(day.dateKey)}
            className="flex flex-col items-center gap-1.5 cursor-pointer group"
          >
            <span
              className={`text-[11px] font-bold uppercase ${
                day.isSelected ? 'text-white' : 'text-slate-500 group-hover:text-slate-300'
              }`}
            >
              {day.label}
            </span>
            <div
              className={`w-7 h-7 rounded-full flex items-center justify-center border transition-all ${
                day.isSelected
                  ? 'bg-emerald-500 text-slate-950 border-emerald-400 shadow-lg shadow-emerald-500/20'
                  : day.hasLogs
                    ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/40'
                    : 'bg-slate-950/60 text-slate-600 border-slate-800 group-hover:border-slate-700'
              }`}
            >
              {day.hasLogs || day.isSelected ? <Check className="w-3.5 h-3.5 stroke-[2.5]" /> : null}
            </div>
          </button>
        ))}
      </div>

      {/* TARJETA DE CALORÍAS RESTANTES */}
      <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-5 space-y-3 shadow-lg">
        <div className="flex items-baseline justify-between gap-2">
          <div>
            <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Calorías</p>
            <div className="flex items-baseline gap-1.5 mt-1">
              <span className="text-2xl font-black text-white">
                {caloriesConsumed.toLocaleString('es-MX')} cal
              </span>
              <span className="text-sm text-slate-400">
                / {effectiveGoal.daily_calories.toLocaleString('es-MX')}
              </span>
            </div>
          </div>
          <div className="text-right">
            <span
              className={`text-lg font-black ${
                isOverCalories ? 'text-rose-400' : 'text-emerald-400'
              }`}
            >
              {Math.abs(caloriesRemaining).toLocaleString('es-MX')}
            </span>
            <p className="text-xs text-slate-400">
              {isOverCalories ? 'kcal de exceso' : 'restan'}
            </p>
          </div>
        </div>

        <div className="w-full h-2.5 bg-slate-950 rounded-full overflow-hidden border border-slate-800">
          <div
            className={`h-full rounded-full transition-all duration-300 ${
              isOverCalories
                ? 'bg-rose-500'
                : caloriesProgressPct > 88
                  ? 'bg-amber-400'
                  : 'bg-sky-400'
            }`}
            style={{ width: `${caloriesProgressPct}%` }}
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] text-slate-400">
          <span>
            Fibra: <strong className="text-slate-200">{Math.round(dayTotals.fiber_g)} g</strong> / 28 g
          </span>
          <span className="text-emerald-300/90 font-medium">
            {isOverCalories
              ? '⚠️ Ya superaste el presupuesto de hoy: prioriza hidratación y cena muy ligera.'
              : `Te quedan ${caloriesRemaining} kcal y ${proteinRemaining} g de proteína para cerrar el día.`}
          </span>
        </div>
      </div>

      {/* TARJETA DE MACRONUTRIENTES (Estilo MyFitnessPal % / Gramos) */}
      <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-5 space-y-3 shadow-lg">
        <div className="flex items-center justify-between">
          <div className="grid grid-cols-3 gap-4 flex-1">
            <div>
              <p className="text-xs text-slate-300 flex items-center gap-1.5">
                Carbohidratos <span className="w-2 h-2 rounded-full bg-teal-400 inline-block" />
              </p>
              <p className="text-lg font-black text-white mt-0.5">
                {showGramsMode
                  ? `${Math.round(dayTotals.carbs_g)}/${macroTargets.carbs_g}g`
                  : `${dayMacroPcts.carbs_pct} %`}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-300 flex items-center gap-1.5">
                Grasas <span className="w-2 h-2 rounded-full bg-purple-400 inline-block" />
              </p>
              <p className="text-lg font-black text-white mt-0.5">
                {showGramsMode
                  ? `${Math.round(dayTotals.fat_g)}/${macroTargets.fat_g}g`
                  : `${dayMacroPcts.fat_pct} %`}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-300 flex items-center gap-1.5">
                Proteínas <span className="w-2 h-2 rounded-full bg-amber-400 inline-block" />
              </p>
              <p className="text-lg font-black text-white mt-0.5">
                {showGramsMode
                  ? `${Math.round(dayTotals.protein_g)}/${macroTargets.protein_g}g`
                  : `${dayMacroPcts.protein_pct} %`}
              </p>
            </div>
          </div>
          <button
            onClick={() => setShowGramsMode((v) => !v)}
            className="p-2 rounded-xl bg-slate-950 border border-slate-800 text-slate-300 hover:text-white cursor-pointer"
            title="Alternar entre % y gramos"
          >
            <ArrowLeftRight className="w-4 h-4" />
          </button>
        </div>

        <div className="w-full h-2.5 bg-slate-950 rounded-full overflow-hidden flex border border-slate-800">
          {caloriesConsumed > 0 ? (
            <>
              <div
                className="bg-teal-400 h-full transition-all"
                style={{ width: `${dayMacroPcts.carbs_pct}%` }}
              />
              <div
                className="bg-purple-400 h-full transition-all"
                style={{ width: `${dayMacroPcts.fat_pct}%` }}
              />
              <div
                className="bg-amber-400 h-full transition-all"
                style={{ width: `${dayMacroPcts.protein_pct}%` }}
              />
            </>
          ) : (
            <div className="w-full h-full bg-slate-800/40" />
          )}
        </div>
        <p className="text-[11px] text-slate-500">
          Meta configurada: C {effectiveGoal.carbs_pct}% ({macroTargets.carbs_g}g) · G{' '}
          {effectiveGoal.fat_pct}% ({macroTargets.fat_g}g) · P {effectiveGoal.protein_pct}% (
          {macroTargets.protein_g}g)
        </p>
      </div>

      {/* SECCIONES DE COMIDAS (Desayuno, Almuerzo, Cena, Snacks) */}
      <div className="space-y-3">
        <div className="bg-emerald-950/25 border border-emerald-500/25 rounded-2xl p-4 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-emerald-400" />
              <h3 className="text-xs font-bold text-emerald-300 uppercase tracking-wider">
                Plan del Director · Meta {effectiveGoal.daily_calories} kcal
              </h3>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                onClick={handleLoadWeekPlanDec15To18}
                className="px-3 py-1.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 text-[11px] font-black cursor-pointer transition-all"
              >
                + Cargar Dieta Mar 15 – Vie 18 Dic
              </button>
              {hasUpdatedPresetForSelectedDate && dayLogs.length > 0 && (
                <button
                  onClick={handleReplaceSelectedDateWithUpdatedPlan}
                  className="px-3 py-1.5 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-amber-200 text-[11px] font-bold cursor-pointer transition-all"
                >
                  ↻ Actualizar menú de hoy
                </button>
              )}
              {!hasBreakfastToday && (
                <button
                  onClick={handleLoadMfpBreakfast}
                  className="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 text-[11px] font-bold cursor-pointer transition-all"
                >
                  + Cargar mi desayuno de hoy (1,030 cal)
                </button>
              )}
              {!hasRestOfDayToday && (
                <button
                  onClick={handleLoadDirectorPlan}
                  className="px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-[11px] font-black cursor-pointer transition-all"
                >
                  {hasBreakfastToday
                    ? '+ Cargar comida, snack y cena sugeridos'
                    : '+ Cargar plan completo del día'}
                </button>
              )}
            </div>
          </div>
          {weekPlanLoadedMsg && (
            <p className="text-[11px] font-bold text-sky-300 bg-sky-950/50 border border-sky-500/30 rounded-xl px-3 py-1.5">
              {weekPlanLoadedMsg}
            </p>
          )}
          <p className="text-[11px] text-slate-300 leading-relaxed">
            <strong className="text-white">Guía anti-grasa visceral:</strong> Comida (~600 kcal: 180g pollo/bistec + ensalada + 2 tortillas + 1/2 taza arroz) · Tarde (~180 kcal: Whey o yogurt griego + frutos rojos) · Cena sin harinas (~400 kcal: 2 atunes/panela + nopales + 2 tostadas horneadas + 1/3 aguacate).
          </p>
        </div>

        <div className="flex items-center justify-between px-1">
          <h3 className="text-base font-bold text-white">Comidas</h3>
          <span className="text-xs text-slate-400">Sin anuncios · 100% offline-first</span>
        </div>

        {MEAL_SECTIONS.map((meal) => {
          const items = dayLogs.filter((l) => l.meal_type === meal.key);
          const mealCalories = Math.round(items.reduce((s, i) => s + i.calories, 0));
          const mealCarbs = items.reduce((s, i) => s + i.carbs_g, 0);
          const mealFat = items.reduce((s, i) => s + i.fat_g, 0);
          const mealProt = items.reduce((s, i) => s + i.protein_g, 0);
          const mealPcts = calculateMacroPercentages(mealCarbs, mealFat, mealProt);
          const hasYesterdayMeal = yesterdayLogs.some((l) => l.meal_type === meal.key);

          return (
            <div
              key={meal.key}
              className="bg-slate-900/75 border border-slate-800 rounded-2xl p-4 space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h4 className="text-sm font-bold text-white">{meal.label}</h4>
                  {items.length > 0 ? (
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      C {mealPcts.carbs_pct}% · G {mealPcts.fat_pct}% · P {mealPcts.protein_pct}% ·{' '}
                      <span className="text-emerald-300 font-semibold">{mealCalories} cal</span>
                    </p>
                  ) : (
                    <p className="text-[11px] text-slate-500 mt-0.5">{meal.subtitle}</p>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  {items.length === 0 && hasYesterdayMeal && (
                    <button
                      onClick={() => handleCopyMealFromYesterday(meal.key)}
                      className="px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold flex items-center gap-1 cursor-pointer"
                      title="Copiar alimentos de ayer"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">Ayer</span>
                    </button>
                  )}
                  <button
                    onClick={() => {
                      setActiveMealModal(meal.key);
                      setSelectedFood(null);
                      setSearchQuery('');
                    }}
                    className="px-3.5 py-1.5 rounded-full bg-sky-500/20 hover:bg-sky-500/30 border border-sky-500/30 text-sky-300 text-xs font-bold cursor-pointer transition-all"
                  >
                    Regístralo
                  </button>
                </div>
              </div>

              {items.length > 0 && (
                <div className="divide-y divide-slate-800/80 border-t border-slate-800/80 pt-1">
                  {items.map((item) => (
                    <div
                      key={item.id}
                      className="py-2 flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-slate-200 truncate">{item.food_name}</p>
                        <p className="text-[11px] text-slate-400">
                          {item.servings} × {item.serving_label} · P {item.protein_g}g · C{' '}
                          {item.carbs_g}g · G {item.fat_g}g
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="font-bold text-white">{item.calories}</span>
                        <button
                          onClick={() => handleDeleteLog(item.id)}
                          className="p-1 text-slate-500 hover:text-rose-400 cursor-pointer"
                          title="Eliminar registro"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* MODAL PARA BUSCAR Y REGISTRAR ALIMENTO */}
      {activeMealModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-md">
          <div className="w-full max-w-lg bg-slate-900 border border-slate-800 rounded-3xl p-5 shadow-2xl space-y-4 max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <h3 className="text-base font-bold text-white capitalize">
                  Registrar en {activeMealModal}
                </h3>
                <p className="text-xs text-slate-400">{formatFriendlyDate(selectedDate)}</p>
              </div>
              <button
                onClick={() => {
                  setActiveMealModal(null);
                  setShowCreateFood(false);
                }}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {showCreateFood ? (
              <form onSubmit={handleCreateCustomFood} className="space-y-3 overflow-y-auto pr-1">
                <p className="text-xs font-bold text-emerald-400">Nuevo Alimento Personalizado</p>
                <div>
                  <label className="text-xs text-slate-300">Nombre del alimento *</label>
                  <input
                    required
                    value={customName}
                    onChange={(e) => setCustomName(e.target.value)}
                    placeholder="Ej. Quesadilla de pollo en comal"
                    className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs text-slate-300">Porción base</label>
                    <input
                      value={customServing}
                      onChange={(e) => setCustomServing(e.target.value)}
                      placeholder="1 pieza / 100 g"
                      className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-slate-300">Calorías (kcal) *</label>
                    <input
                      required
                      type="number"
                      step="any"
                      value={customCalories}
                      onChange={(e) => setCustomCalories(e.target.value)}
                      className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-4 gap-2">
                  <div>
                    <label className="text-[11px] text-slate-400">Prot (g)</label>
                    <input
                      type="number"
                      step="any"
                      value={customProtein}
                      onChange={(e) => setCustomProtein(e.target.value)}
                      className="w-full mt-1 px-2.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] text-slate-400">Carbs (g)</label>
                    <input
                      type="number"
                      step="any"
                      value={customCarbs}
                      onChange={(e) => setCustomCarbs(e.target.value)}
                      className="w-full mt-1 px-2.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] text-slate-400">Grasa (g)</label>
                    <input
                      type="number"
                      step="any"
                      value={customFat}
                      onChange={(e) => setCustomFat(e.target.value)}
                      className="w-full mt-1 px-2.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] text-slate-400">Fibra (g)</label>
                    <input
                      type="number"
                      step="any"
                      value={customFiber}
                      onChange={(e) => setCustomFiber(e.target.value)}
                      className="w-full mt-1 px-2.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white"
                    />
                  </div>
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowCreateFood(false)}
                    className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 text-xs font-bold cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl bg-emerald-500 text-slate-950 text-xs font-bold cursor-pointer"
                  >
                    Guardar alimento
                  </button>
                </div>
              </form>
            ) : selectedFood ? (
              <div className="space-y-4">
                <div className="bg-slate-950/70 border border-slate-800 rounded-2xl p-4 space-y-2">
                  <div className="flex justify-between items-start gap-2">
                    <div>
                      <h4 className="text-sm font-bold text-white">{selectedFood.name}</h4>
                      <p className="text-xs text-slate-400">Porción: {selectedFood.serving_label}</p>
                    </div>
                    <button
                      onClick={() => setSelectedFood(null)}
                      className="text-xs text-sky-400 hover:underline cursor-pointer"
                    >
                      Cambiar
                    </button>
                  </div>

                  <div className="pt-2">
                    <label className="text-xs text-slate-300 font-semibold">
                      Número de porciones
                    </label>
                    <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                      {['0.5', '1', '1.5', '2', '3'].map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => setServingsInput(preset)}
                          className={`px-3 py-1.5 rounded-xl text-xs font-bold border cursor-pointer ${
                            servingsInput === preset
                              ? 'bg-emerald-500/20 border-emerald-500 text-emerald-300'
                              : 'bg-slate-900 border-slate-800 text-slate-300'
                          }`}
                        >
                          {preset}×
                        </button>
                      ))}
                      <input
                        type="number"
                        step="0.25"
                        min="0.1"
                        value={servingsInput}
                        onChange={(e) => setServingsInput(e.target.value)}
                        className="w-20 px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white font-bold"
                      />
                    </div>
                  </div>

                  {(() => {
                    const m = Math.max(0.1, Number.parseFloat(servingsInput) || 1);
                    return (
                      <div className="grid grid-cols-4 gap-2 pt-3 border-t border-slate-800 text-center">
                        <div>
                          <p className="text-[10px] text-slate-400">Calorías</p>
                          <p className="text-sm font-black text-white">
                            {Math.round(selectedFood.calories * m)}
                          </p>
                        </div>
                        <div>
                          <p className="text-[10px] text-slate-400">Proteína</p>
                          <p className="text-sm font-bold text-amber-300">
                            {(selectedFood.protein_g * m).toFixed(1)}g
                          </p>
                        </div>
                        <div>
                          <p className="text-[10px] text-slate-400">Carbs</p>
                          <p className="text-sm font-bold text-teal-300">
                            {(selectedFood.carbs_g * m).toFixed(1)}g
                          </p>
                        </div>
                        <div>
                          <p className="text-[10px] text-slate-400">Grasas</p>
                          <p className="text-sm font-bold text-purple-300">
                            {(selectedFood.fat_g * m).toFixed(1)}g
                          </p>
                        </div>
                      </div>
                    );
                  })()}
                </div>

                <button
                  onClick={handleAddFoodLog}
                  className="w-full py-3 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-sm cursor-pointer transition-all"
                >
                  Agregar a {activeMealModal}
                </button>
              </div>
            ) : (
              <>
                <div className="flex items-center gap-2">
                  <div className="relative flex-1">
                    <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      autoFocus
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Buscar alimento (huevo, pollo, frijoles, taco...)"
                      className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white placeholder:text-slate-500"
                    />
                  </div>
                  <button
                    onClick={() => setShowCreateFood(true)}
                    className="px-3 py-2.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs font-bold flex items-center gap-1 cursor-pointer shrink-0"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Crear</span>
                  </button>
                </div>

                <div className="flex gap-1.5 overflow-x-auto pb-1">
                  {CATEGORIES.map((cat) => (
                    <button
                      key={cat}
                      onClick={() => setSelectedCategory(cat)}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-semibold whitespace-nowrap cursor-pointer border ${
                        selectedCategory === cat
                          ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300'
                          : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>

                <div className="flex-1 overflow-y-auto divide-y divide-slate-800/70 pr-1 min-h-[220px]">
                  {filteredFoods.length === 0 ? (
                    <div className="text-center py-8 text-xs text-slate-500 space-y-2">
                      <p>No encontramos "{searchQuery}".</p>
                      <button
                        onClick={() => {
                          setCustomName(searchQuery);
                          setShowCreateFood(true);
                        }}
                        className="text-emerald-400 font-bold hover:underline cursor-pointer"
                      >
                        + Crear "{searchQuery}" como alimento personalizado
                      </button>
                    </div>
                  ) : (
                    filteredFoods.map((food) => (
                      <button
                        key={food.id}
                        onClick={() => {
                          setSelectedFood(food);
                          setServingsInput('1');
                        }}
                        className="w-full py-2.5 px-2 flex items-center justify-between gap-2 text-left hover:bg-slate-800/40 rounded-xl cursor-pointer transition-colors"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-slate-100 truncate">
                            {food.name}
                            {food.brand ? (
                              <span className="text-slate-400 font-normal"> · {food.brand}</span>
                            ) : null}
                          </p>
                          <p className="text-[11px] text-slate-400">
                            {food.serving_label} · P {food.protein_g}g · C {food.carbs_g}g · G{' '}
                            {food.fat_g}g
                          </p>
                        </div>
                        <span className="text-xs font-black text-emerald-400 shrink-0">
                          {food.calories} cal
                        </span>
                      </button>
                    ))
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* MODAL DE METAS (CALCULADORA DEL DIRECTOR DE NUTRICIÓN) */}
      {showGoalsModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-md">
          <form
            onSubmit={handleSaveGoals}
            className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-3xl p-5 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-emerald-400" />
                <h3 className="text-base font-bold text-white">Metas · Director de Nutrición</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowGoalsModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="bg-slate-950/70 border border-slate-800 rounded-2xl p-3 text-xs text-slate-300 space-y-1">
              <p className="font-bold text-emerald-300">Cálculo Automático (Mifflin-St Jeor)</p>
              <p className="text-[11px] text-slate-400">
                Basado en tu perfil: {latestWeight} kg · {userHeight > 50 ? userHeight : 171} cm ·{' '}
                {calcAge(userBirthDate)} años
              </p>
              <div className="grid grid-cols-2 gap-2 pt-2">
                <div>
                  <label className="text-[10px] text-slate-400">Actividad</label>
                  <select
                    value={activityLevel}
                    onChange={(e) =>
                      handleAutoCalculateGoals(
                        goalType,
                        e.target.value as LocalNutritionGoal['activity_level']
                      )
                    }
                    className="w-full mt-1 px-2.5 py-1.5 rounded-xl bg-slate-900 border border-slate-800 text-xs text-white"
                  >
                    <option value="sedentario">Sedentario</option>
                    <option value="ligero">Ligero (1-2 gym/sem)</option>
                    <option value="moderado">Moderado (3-4 gym/sem)</option>
                    <option value="alto">Alto (5-6 gym/sem)</option>
                  </select>
                </div>
                <div>
                  <label className="text-[10px] text-slate-400">Objetivo</label>
                  <select
                    value={goalType}
                    onChange={(e) =>
                      handleAutoCalculateGoals(
                        e.target.value as LocalNutritionGoal['goal_type'],
                        activityLevel
                      )
                    }
                    className="w-full mt-1 px-2.5 py-1.5 rounded-xl bg-slate-900 border border-slate-800 text-xs text-white"
                  >
                    <option value="deficit_suave">Déficit Suave (-15%)</option>
                    <option value="deficit_moderado">Déficit Moderado (-20%)</option>
                    <option value="mantenimiento">Mantenimiento</option>
                    <option value="superavit">Superávit Limpio (+12%)</option>
                  </select>
                </div>
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-300">
                Meta Calórica Diaria (kcal)
              </label>
              <input
                type="number"
                min={1200}
                max={5000}
                value={goalCalories}
                onChange={(e) => setGoalCalories(Number(e.target.value) || 2000)}
                className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-sm font-bold text-white"
              />
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="text-[11px] text-teal-300 font-semibold">Carbs (%)</label>
                <input
                  type="number"
                  value={goalCarbsPct}
                  onChange={(e) => setGoalCarbsPct(Number(e.target.value) || 0)}
                  className="w-full mt-1 px-2.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white"
                />
              </div>
              <div>
                <label className="text-[11px] text-purple-300 font-semibold">Grasas (%)</label>
                <input
                  type="number"
                  value={goalFatPct}
                  onChange={(e) => setGoalFatPct(Number(e.target.value) || 0)}
                  className="w-full mt-1 px-2.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white"
                />
              </div>
              <div>
                <label className="text-[11px] text-amber-300 font-semibold">Proteína (%)</label>
                <input
                  type="number"
                  value={goalProteinPct}
                  onChange={(e) => setGoalProteinPct(Number(e.target.value) || 0)}
                  className="w-full mt-1 px-2.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white"
                />
              </div>
            </div>

            <p
              className={`text-[11px] font-semibold ${
                goalCarbsPct + goalFatPct + goalProteinPct === 100
                  ? 'text-emerald-400'
                  : 'text-rose-400'
              }`}
            >
              Suma total: {goalCarbsPct + goalFatPct + goalProteinPct}% (debe ser 100%)
            </p>

            <button
              type="submit"
              className="w-full py-3 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-sm cursor-pointer"
            >
              Guardar Metas
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
