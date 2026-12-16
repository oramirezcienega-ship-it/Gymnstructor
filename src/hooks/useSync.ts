import { useEffect, useState, useCallback, useRef } from 'react';
import { db } from '../db/db';
import { supabase } from '../supabaseClient';

export function useSync(
  currentUserId: string | null,
  currentUserEmail: string | null,
  currentUserName: string | null
) {
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [isSyncing, setIsSyncing] = useState(false);
  const [pendingCount, setPendingCount] = useState(0);
  const [syncError, setSyncError] = useState<string | null>(null);
  const syncInProgressRef = useRef(false);
  const nutritionTablesReadyRef = useRef(true);

  const isDuplicateKeyError = (err: any) =>
    Boolean(err && (err.code === '23505' || err.message?.includes('duplicate key') || err.message?.includes('unique constraint')));

  // Inicializar perfil del usuario localmente en IndexedDB
  const ensureUserProfile = useCallback(async () => {
    if (!currentUserId) return;
    const profile = await db.profiles.get(currentUserId);
    if (!profile) {
      const now = new Date().toISOString();
      await db.profiles.put({
        id: currentUserId,
        email: currentUserEmail || '',
        name: currentUserName || '',
        height: 0.0,
        gender: '',
        birth_date: '',
        created_at: now,
        updated_at: now,
        synced: 0,
      });
    } else if (currentUserName && !profile.name) {
      await db.profiles.update(currentUserId, { name: currentUserName });
    }
  }, [currentUserId, currentUserEmail, currentUserName]);

  // Contar registros del usuario actual pendientes de sincronizar
  const updatePendingCount = useCallback(async () => {
    if (!currentUserId) {
      setPendingCount(0);
      return;
    }
    const pProfiles = await db.profiles.where('synced').equals(0).count();
    const pRoutines = await db.routines.where('synced').equals(0).count();
    const pExercises = await db.exercises.where('synced').equals(0).count();
    const pLogs = await db.workout_logs.where('synced').equals(0).count();
    const pMetrics = await db.body_metrics.where('synced').equals(0).count();
    const pNutriGoals = await db.nutrition_goals.where('synced').equals(0).count();
    const pFoodItems = await db.food_items.where('synced').equals(0).count();
    const pFoodLogs = await db.food_logs.where('synced').equals(0).count();

    const nutritionPending = nutritionTablesReadyRef.current ? (pNutriGoals + pFoodItems + pFoodLogs) : 0;
    setPendingCount(pProfiles + pRoutines + pExercises + pLogs + pMetrics + nutritionPending);
  }, [currentUserId]);

  // Subir cambios locales del usuario actual a Supabase
  const pushLocalChanges = useCallback(async () => {
    if (!currentUserId) return;
    const errors: string[] = [];

    // 1. Sincronizar perfiles
    const unsyncedProfiles = await db.profiles
      .where('id')
      .equals(currentUserId)
      .and(p => p.synced === 0)
      .toArray();

    for (const profile of unsyncedProfiles) {
      const { data: serverProfile, error: getError } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', profile.id)
        .maybeSingle();

      if (getError) {
        console.error('Error fetching server profile:', getError);
        errors.push(`Perfil (obtener): ${getError.message}`);
        continue;
      }

      let success = false;
      if (serverProfile) {
        const localTime = new Date(profile.updated_at).getTime();
        const serverTime = new Date(serverProfile.updated_at).getTime();
        if (localTime > serverTime) {
          const { error: upsertError } = await supabase.from('profiles').upsert({
            id: profile.id,
            email: profile.email,
            name: profile.name || '',
            height: profile.height,
            gender: profile.gender,
            birth_date: profile.birth_date || null,
            updated_at: profile.updated_at,
          });
          if (!upsertError) success = true;
          else {
            console.error('Error upserting profile:', upsertError);
            errors.push(`Perfil (actualizar): ${upsertError.message}`);
          }
        } else {
          await db.profiles.put({ ...serverProfile, synced: 1 });
          success = true;
        }
      } else {
        const { error: insertError } = await supabase.from('profiles').upsert({
          id: profile.id,
          email: profile.email,
          name: profile.name || '',
          height: profile.height,
          gender: profile.gender,
          birth_date: profile.birth_date || null,
          created_at: profile.created_at,
          updated_at: profile.updated_at,
        });
        if (!insertError || isDuplicateKeyError(insertError)) success = true;
        else {
          console.error('Error inserting profile:', insertError);
          errors.push(`Perfil (insertar): ${insertError.message}`);
        }
      }

      if (success) {
        await db.profiles.update(profile.id, { synced: 1 });
      }
    }

    // Helper de autorrecuperación: asegura que la rutina padre exista en Supabase antes de insertar un ejercicio
    const ensureServerRoutine = async (routineId: string): Promise<boolean> => {
      if (!routineId) return false;
      try {
        const { data: serverRoutine } = await supabase
          .from('routines')
          .select('id')
          .eq('id', routineId)
          .maybeSingle();

        if (serverRoutine) return true;

        // No existe en el servidor: buscar en IndexedDB local y subirlo
        const localRoutine = await db.routines.get(routineId);
        if (!localRoutine) {
          console.warn(`Rutina local ${routineId} no encontrada, creando registro archivado en Supabase`);
          const { error: phErr } = await supabase.from('routines').upsert({
            id: routineId,
            user_id: currentUserId,
            name: 'Rutina anterior (Historial)',
            description: 'Rutina archivada',
            deleted: true,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          });
          return !phErr || isDuplicateKeyError(phErr);
        }

        const routineUserId = localRoutine.user_id || currentUserId;
        const { error: insertErr } = await supabase.from('routines').upsert({
          id: localRoutine.id,
          user_id: routineUserId,
          name: localRoutine.name,
          description: localRoutine.description || '',
          deleted: localRoutine.deleted === 1,
          created_at: localRoutine.created_at || new Date().toISOString(),
          updated_at: localRoutine.updated_at || new Date().toISOString(),
        });

        if (!insertErr || isDuplicateKeyError(insertErr)) {
          await db.routines.update(localRoutine.id, { synced: 1, user_id: routineUserId });
          return true;
        } else {
          console.error('Error en autorrecuperación de rutina padre:', insertErr);
          return false;
        }
      } catch (e) {
        console.error('Excepción en ensureServerRoutine:', e);
        return false;
      }
    };

    // Helper de autorrecuperación: asegura que el ejercicio padre exista en Supabase antes de insertar un workout log
    const ensureServerExercise = async (exerciseId: string): Promise<boolean> => {
      if (!exerciseId) return false;
      try {
        const { data: serverExercise } = await supabase
          .from('exercises')
          .select('id')
          .eq('id', exerciseId)
          .maybeSingle();

        if (serverExercise) return true;

        // No existe en el servidor: buscar en IndexedDB local
        const localExercise = await db.exercises.get(exerciseId);
        if (!localExercise) {
          console.warn(`Ejercicio local ${exerciseId} no encontrado, creando registro archivado en Supabase`);
          const { error: phErr } = await supabase.from('exercises').upsert({
            id: exerciseId,
            name: 'Ejercicio anterior (Historial)',
            muscle_group: 'Histórico',
            series: 1,
            reps: 1,
            weight: 0,
            order_index: 0,
            deleted: true,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          });
          return !phErr || isDuplicateKeyError(phErr);
        }

        // Asegurar primero que la rutina padre del ejercicio exista en Supabase
        await ensureServerRoutine(localExercise.routine_id);

        const { error: insertErr } = await supabase.from('exercises').upsert({
          id: localExercise.id,
          routine_id: localExercise.routine_id,
          name: localExercise.name,
          muscle_group: localExercise.muscle_group,
          series: localExercise.series,
          reps: localExercise.reps,
          weight: localExercise.weight,
          order_index: localExercise.order_index !== undefined ? localExercise.order_index : 0,
          deleted: localExercise.deleted === 1,
          created_at: localExercise.created_at || new Date().toISOString(),
          updated_at: localExercise.updated_at || new Date().toISOString(),
          image_data: localExercise.image_data,
        });

        if (!insertErr || isDuplicateKeyError(insertErr)) {
          await db.exercises.update(localExercise.id, { synced: 1 });
          return true;
        } else {
          console.error('Error en autorrecuperación de ejercicio padre:', insertErr);
          return false;
        }
      } catch (e) {
        console.error('Excepción en ensureServerExercise:', e);
        return false;
      }
    };

    // 2. Sincronizar rutinas
    const allRoutines = await db.routines.toArray();
    const unsyncedRoutines = allRoutines.filter(
      r => r.synced === 0 && (!r.user_id || r.user_id === currentUserId)
    );

    for (const routine of unsyncedRoutines) {
      const routineUserId = routine.user_id || currentUserId;
      if (!routine.user_id) {
        await db.routines.update(routine.id, { user_id: currentUserId });
      }

      const { data: serverRoutine, error: getError } = await supabase
        .from('routines')
        .select('*')
        .eq('id', routine.id)
        .maybeSingle();

      if (getError) {
        console.error('Error fetching server routine:', getError);
        errors.push(`Rutina (obtener): ${getError.message}`);
        continue;
      }

      let success = false;
      if (serverRoutine) {
        const localTime = new Date(routine.updated_at).getTime();
        const serverTime = new Date(serverRoutine.updated_at).getTime();
        if (localTime > serverTime) {
          const { error: upsertError } = await supabase.from('routines').upsert({
            id: routine.id,
            user_id: routineUserId,
            name: routine.name,
            description: routine.description,
            deleted: routine.deleted === 1,
            updated_at: routine.updated_at,
          });
          if (!upsertError) success = true;
          else {
            console.error('Error upserting routine:', upsertError);
            errors.push(`Rutina (actualizar): ${upsertError.message}`);
          }
        } else {
          await db.routines.put({
            ...serverRoutine,
            deleted: serverRoutine.deleted ? 1 : 0,
            synced: 1,
          });
          success = true;
        }
      } else {
        const { error: insertError } = await supabase.from('routines').upsert({
          id: routine.id,
          user_id: routineUserId,
          name: routine.name,
          description: routine.description,
          deleted: routine.deleted === 1,
          created_at: routine.created_at || new Date().toISOString(),
          updated_at: routine.updated_at || new Date().toISOString(),
        });
        if (!insertError || isDuplicateKeyError(insertError)) success = true;
        else {
          console.error('Error inserting routine:', insertError);
          errors.push(`Rutina (insertar): ${insertError.message}`);
        }
      }

      if (success) {
        if (routine.deleted === 1) {
          await db.routines.delete(routine.id);
        } else {
          await db.routines.update(routine.id, { synced: 1, user_id: routineUserId });
        }
      }
    }

    // 3. Sincronizar ejercicios
    const unsyncedExercises = await db.exercises
      .where('synced')
      .equals(0)
      .toArray();

      for (const exercise of unsyncedExercises) {
        // Autorrecuperación: asegurar que la rutina padre exista en Supabase antes de subir el ejercicio
        if (exercise.routine_id) {
          const routineOk = await ensureServerRoutine(exercise.routine_id);
          if (!routineOk) {
            console.warn(`Omitiendo ejercicio ${exercise.id} porque no se pudo asegurar su rutina padre`);
            continue;
          }
        }

        const { data: serverExercise, error: getError } = await supabase
          .from('exercises')
          .select('*')
          .eq('id', exercise.id)
          .maybeSingle();

        if (getError) {
          console.error('Error fetching server exercise:', getError);
          errors.push(`Ejercicio (obtener): ${getError.message}`);
          continue;
        }

        let success = false;
        if (serverExercise) {
          const localTime = new Date(exercise.updated_at).getTime();
          const serverTime = new Date(serverExercise.updated_at).getTime();
          if (localTime > serverTime) {
            const { error: upsertError } = await supabase.from('exercises').upsert({
              id: exercise.id,
              routine_id: exercise.routine_id,
              name: exercise.name,
              muscle_group: exercise.muscle_group,
              series: exercise.series,
              reps: exercise.reps,
              weight: exercise.weight,
              order_index: exercise.order_index,
              deleted: exercise.deleted === 1,
              updated_at: exercise.updated_at,
              image_data: exercise.image_data,
            });
            if (!upsertError) success = true;
            else {
              console.error('Error upserting exercise:', upsertError);
              errors.push(`Ejercicio (actualizar): ${upsertError.message}`);
            }
          } else {
            await db.exercises.put({
              ...serverExercise,
              deleted: serverExercise.deleted ? 1 : 0,
              synced: 1,
            });
            success = true;
          }
        } else {
          const { error: insertError } = await supabase.from('exercises').upsert({
            id: exercise.id,
            routine_id: exercise.routine_id,
            name: exercise.name,
            muscle_group: exercise.muscle_group,
            series: exercise.series,
            reps: exercise.reps,
            weight: exercise.weight,
            order_index: exercise.order_index,
            deleted: exercise.deleted === 1,
            created_at: exercise.created_at,
            updated_at: exercise.updated_at,
            image_data: exercise.image_data,
          });
          if (!insertError || isDuplicateKeyError(insertError)) {
            success = true;
          } else {
            console.error('Error inserting exercise:', insertError);
            errors.push(`Ejercicio (insertar): ${insertError.message}`);
          }
        }

        if (success) {
          if (exercise.deleted === 1) {
            await db.exercises.delete(exercise.id);
          } else {
            await db.exercises.update(exercise.id, { synced: 1 });
          }
        }
      }

    // 4. Sincronizar registros de entrenamiento (Workout Logs)
    const unsyncedLogs = await db.workout_logs
      .where('synced')
      .equals(0)
      .toArray();

        for (const log of unsyncedLogs) {
          // Autorrecuperación: asegurar que el ejercicio padre exista en Supabase antes de subir el log
          if (log.exercise_id) {
            const exerciseOk = await ensureServerExercise(log.exercise_id);
            if (!exerciseOk) {
              console.warn(`Omitiendo log ${log.id} porque no se pudo asegurar su ejercicio padre`);
              continue;
            }
          }

          const { data: serverLog, error: getError } = await supabase
            .from('workout_logs')
            .select('*')
            .eq('id', log.id)
            .maybeSingle();

          if (getError) {
            console.error('Error fetching server workout log:', getError);
            errors.push(`Registro de entreno (obtener): ${getError.message}`);
            continue;
          }

          let success = false;
          if (serverLog) {
            const localTime = new Date(log.updated_at).getTime();
            const serverTime = new Date(serverLog.updated_at).getTime();
            if (localTime > serverTime) {
              const { error: upsertError } = await supabase.from('workout_logs').upsert({
                id: log.id,
                exercise_id: log.exercise_id,
                weight_lifted: log.weight_lifted,
                reps_done: log.reps_done,
                logged_at: log.logged_at,
                deleted: log.deleted === 1,
                updated_at: log.updated_at,
              });
              if (!upsertError) success = true;
              else {
                console.error('Error upserting workout log:', upsertError);
                errors.push(`Registro de entreno (actualizar): ${upsertError.message}`);
              }
            } else {
              await db.workout_logs.put({
                ...serverLog,
                deleted: serverLog.deleted ? 1 : 0,
                synced: 1,
              });
              success = true;
            }
          } else {
            const { error: insertError } = await supabase.from('workout_logs').upsert({
              id: log.id,
              exercise_id: log.exercise_id,
              weight_lifted: log.weight_lifted,
              reps_done: log.reps_done,
              logged_at: log.logged_at,
              deleted: log.deleted === 1,
              created_at: log.created_at,
              updated_at: log.updated_at,
            });
            if (!insertError || isDuplicateKeyError(insertError)) {
              success = true;
            } else {
              console.error('Error inserting workout log:', insertError);
              errors.push(`Registro de entreno (insertar): ${insertError.message}`);
            }
          }

          if (success) {
            if (log.deleted === 1) {
              await db.workout_logs.delete(log.id);
            } else {
              await db.workout_logs.update(log.id, { synced: 1 });
            }
          }
        }

    // 5. Sincronizar métricas corporales (Body Metrics)
    const unsyncedMetrics = await db.body_metrics
      .where('synced')
      .equals(0)
      .toArray();

    for (const metric of unsyncedMetrics) {
      const metricUserId = metric.user_id || currentUserId;
      if (!metric.user_id && currentUserId) {
        await db.body_metrics.update(metric.id, { user_id: currentUserId });
      }

      const { data: serverMetric, error: getError } = await supabase
        .from('body_metrics')
        .select('*')
        .eq('id', metric.id)
        .maybeSingle();

      if (getError) {
        console.error('Error fetching server body metric:', getError);
        errors.push(`Métricas corporales (obtener): ${getError.message}`);
        continue;
      }

      let success = false;
      if (serverMetric) {
        const localTime = new Date(metric.updated_at).getTime();
        const serverTime = new Date(serverMetric.updated_at).getTime();
        if (localTime > serverTime) {
          const { error: upsertError } = await supabase.from('body_metrics').upsert({
            id: metric.id,
            user_id: metricUserId,
            weight: metric.weight,
            bmi: metric.bmi || 0,
            body_fat: metric.body_fat || 0,
            muscle_mass: metric.muscle_mass || 0,
            bmr: metric.bmr || 0,
            body_age: metric.body_age || 0,
            visceral_fat: metric.visceral_fat || 0,
            logged_at: metric.logged_at,
            deleted: metric.deleted === 1,
            updated_at: metric.updated_at,
          });
          if (!upsertError) success = true;
          else {
            console.error('Error upserting body metric:', upsertError);
            errors.push(`Métricas corporales (actualizar): ${upsertError.message}`);
          }
        } else {
          await db.body_metrics.put({
            ...serverMetric,
            deleted: serverMetric.deleted ? 1 : 0,
            synced: 1,
          });
          success = true;
        }
      } else {
        const { error: insertError } = await supabase.from('body_metrics').upsert({
          id: metric.id,
          user_id: metricUserId,
          weight: metric.weight,
          bmi: metric.bmi || 0,
          body_fat: metric.body_fat || 0,
          muscle_mass: metric.muscle_mass || 0,
          bmr: metric.bmr || 0,
          body_age: metric.body_age || 0,
          visceral_fat: metric.visceral_fat || 0,
          logged_at: metric.logged_at,
          deleted: metric.deleted === 1,
          created_at: metric.created_at,
          updated_at: metric.updated_at,
        });
        if (!insertError || isDuplicateKeyError(insertError)) {
          success = true;
        } else {
          console.error('Error inserting body metric:', insertError);
          errors.push(`Métricas corporales (insertar): ${insertError.message}`);
        }
      }

      if (success) {
        if (metric.deleted === 1) {
          await db.body_metrics.delete(metric.id);
        } else {
          await db.body_metrics.update(metric.id, { synced: 1 });
        }
      }
    }

    // 6. Sincronizar Nutrición (tolerante a tablas aún no migradas en Supabase)
    try {
      const unsyncedGoals = await db.nutrition_goals
        .where('user_id')
        .equals(currentUserId)
        .and(g => g.synced === 0)
        .toArray();
      for (const g of unsyncedGoals) {
        const { error } = await supabase.from('nutrition_goals').upsert({
          id: g.id,
          user_id: g.user_id,
          daily_calories: g.daily_calories,
          carbs_pct: g.carbs_pct,
          fat_pct: g.fat_pct,
          protein_pct: g.protein_pct,
          goal_type: g.goal_type,
          activity_level: g.activity_level,
          created_at: g.created_at,
          updated_at: g.updated_at,
        });
        if (!error) {
          nutritionTablesReadyRef.current = true;
          await db.nutrition_goals.update(g.id, { synced: 1 });
        } else if (error.code === 'PGRST205' || error.message?.includes('Could not find the table')) {
          nutritionTablesReadyRef.current = false;
        }
      }

      const unsyncedFoods = await db.food_items
        .where('user_id')
        .equals(currentUserId)
        .and(f => f.synced === 0)
        .toArray();
      for (const f of unsyncedFoods) {
        const { error } = await supabase.from('food_items').upsert({
          id: f.id,
          user_id: f.user_id,
          name: f.name,
          brand: f.brand || null,
          serving_label: f.serving_label,
          calories: f.calories,
          protein_g: f.protein_g,
          carbs_g: f.carbs_g,
          fat_g: f.fat_g,
          fiber_g: f.fiber_g,
          category: f.category,
          deleted: f.deleted === 1,
          created_at: f.created_at,
          updated_at: f.updated_at,
        });
        if (!error) {
          if (f.deleted === 1) await db.food_items.delete(f.id);
          else await db.food_items.update(f.id, { synced: 1 });
        }
      }

      const unsyncedFoodLogs = await db.food_logs
        .where('user_id')
        .equals(currentUserId)
        .and(l => l.synced === 0)
        .toArray();
      for (const l of unsyncedFoodLogs) {
        const { error } = await supabase.from('food_logs').upsert({
          id: l.id,
          user_id: l.user_id,
          log_date: l.log_date,
          meal_type: l.meal_type,
          food_id: l.food_id,
          food_name: l.food_name,
          serving_label: l.serving_label,
          servings: l.servings,
          calories: l.calories,
          protein_g: l.protein_g,
          carbs_g: l.carbs_g,
          fat_g: l.fat_g,
          fiber_g: l.fiber_g,
          deleted: l.deleted === 1,
          created_at: l.created_at,
          updated_at: l.updated_at,
        });
        if (!error) {
          nutritionTablesReadyRef.current = true;
          if (l.deleted === 1) await db.food_logs.delete(l.id);
          else await db.food_logs.update(l.id, { synced: 1 });
        } else if (error.code === 'PGRST205' || error.message?.includes('Could not find the table')) {
          nutritionTablesReadyRef.current = false;
        }
      }
    } catch (nutriPushErr) {
      console.warn('Sync nutrición push omitido (posible tabla pendiente en Supabase):', nutriPushErr);
    }

    if (errors.length > 0) {
      throw new Error(`Errores al subir cambios locales: ${errors.join('; ')}`);
    }
  }, [currentUserId, currentUserEmail, currentUserName]);

  // Descargar cambios desde el servidor
  const pullServerChanges = useCallback(async (force = false) => {
    if (!currentUserId) return;

    const lastSyncKey = `last_sync_timestamp_${currentUserId}`;
    const lastSync = force ? new Date(0).toISOString() : (localStorage.getItem(lastSyncKey) || new Date(0).toISOString());
    const currentSyncTime = new Date().toISOString();
    const errors: string[] = [];

    // 1. Descargar perfiles (sólo del usuario actual)
    const { data: serverProfiles, error: pullError } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', currentUserId)
      .gt('updated_at', lastSync);

    if (pullError) {
      console.error('Error pulling server profiles:', pullError);
      errors.push(`Descarga de perfiles: ${pullError.message}`);
    } else if (serverProfiles) {
      for (const sProfile of serverProfiles) {
        const local = await db.profiles.get(sProfile.id);
        if (!local || local.synced === 1 || new Date(sProfile.updated_at).getTime() > new Date(local.updated_at).getTime()) {
          await db.profiles.put({ ...sProfile, synced: 1 });
        }
      }
    }

    // 2. Descargar rutinas
    const { data: serverRoutines, error: routinesError } = await supabase
      .from('routines')
      .select('*')
      .eq('user_id', currentUserId)
      .gt('updated_at', lastSync);

    if (routinesError) {
      console.error('Error pulling server routines:', routinesError);
      errors.push(`Descarga de rutinas: ${routinesError.message}`);
    } else if (serverRoutines) {
      for (const sRoutine of serverRoutines) {
        const local = await db.routines.get(sRoutine.id);
        if (!local || local.synced === 1 || new Date(sRoutine.updated_at).getTime() > new Date(local.updated_at).getTime()) {
          if (sRoutine.deleted) {
            await db.routines.delete(sRoutine.id);
          } else {
            await db.routines.put({
              id: sRoutine.id,
              user_id: sRoutine.user_id,
              name: sRoutine.name,
              description: sRoutine.description || '',
              deleted: 0,
              created_at: sRoutine.created_at,
              updated_at: sRoutine.updated_at,
              synced: 1,
            });
          }
        }
      }
    }

    // Obtener los IDs de rutinas de este usuario para descargar ejercicios y logs relacionados
    const userRoutines = await db.routines.where('user_id').equals(currentUserId).toArray();
    const routineIds = userRoutines.map(r => r.id);

    // 3. Descargar ejercicios relacionados con las rutinas del usuario
    if (routineIds.length > 0) {
      const { data: serverExercises, error: exercisesError } = await supabase
        .from('exercises')
        .select('*')
        .in('routine_id', routineIds)
        .gt('updated_at', lastSync);

      if (exercisesError) {
        console.error('Error pulling server exercises:', exercisesError);
        errors.push(`Descarga de ejercicios: ${exercisesError.message}`);
      } else if (serverExercises) {
        for (const sExercise of serverExercises) {
          const local = await db.exercises.get(sExercise.id);
          if (!local || local.synced === 1 || new Date(sExercise.updated_at).getTime() > new Date(local.updated_at).getTime()) {
            if (sExercise.deleted) {
              await db.exercises.delete(sExercise.id);
            } else {
              await db.exercises.put({
                id: sExercise.id,
                routine_id: sExercise.routine_id,
                name: sExercise.name,
                muscle_group: sExercise.muscle_group,
                series: sExercise.series,
                reps: sExercise.reps,
                weight: Number(sExercise.weight),
                order_index: sExercise.order_index !== undefined ? sExercise.order_index : 0,
                deleted: 0,
                created_at: sExercise.created_at,
                updated_at: sExercise.updated_at,
                synced: 1,
                image_data: sExercise.image_data,
              });
            }
          }
        }
      }

      // Descargar logs relacionados con los ejercicios del usuario
      const userExercises = await db.exercises.where('routine_id').anyOf(routineIds).toArray();
      const exerciseIds = userExercises.map(ex => ex.id);

      if (exerciseIds.length > 0) {
        const { data: serverLogs, error: logsError } = await supabase
          .from('workout_logs')
          .select('*')
          .in('exercise_id', exerciseIds)
          .gt('updated_at', lastSync);

        if (logsError) {
          console.error('Error pulling server workout logs:', logsError);
          errors.push(`Descarga de registros de entrenamiento: ${logsError.message}`);
        } else if (serverLogs) {
          for (const sLog of serverLogs) {
            const local = await db.workout_logs.get(sLog.id);
            if (!local || local.synced === 1 || new Date(sLog.updated_at).getTime() > new Date(local.updated_at).getTime()) {
              if (sLog.deleted) {
                await db.workout_logs.delete(sLog.id);
              } else {
                await db.workout_logs.put({
                  id: sLog.id,
                  exercise_id: sLog.exercise_id,
                  weight_lifted: Number(sLog.weight_lifted),
                  reps_done: sLog.reps_done,
                  logged_at: sLog.logged_at,
                  deleted: 0,
                  created_at: sLog.created_at,
                  updated_at: sLog.updated_at,
                  synced: 1,
                });
              }
            }
          }
        }
      }
    }

    // 5. Descargar métricas corporales
    const { data: serverMetrics, error: metricsError } = await supabase
      .from('body_metrics')
      .select('*')
      .eq('user_id', currentUserId)
      .gt('updated_at', lastSync);

    if (metricsError) {
      console.error('Error pulling server body metrics:', metricsError);
      errors.push(`Descarga de métricas corporales: ${metricsError.message}`);
    } else if (serverMetrics) {
      for (const sMetric of serverMetrics) {
        const local = await db.body_metrics.get(sMetric.id);
        if (!local || local.synced === 1 || new Date(sMetric.updated_at).getTime() > new Date(local.updated_at).getTime()) {
          if (sMetric.deleted) {
            await db.body_metrics.delete(sMetric.id);
          } else {
            await db.body_metrics.put({
              id: sMetric.id,
              user_id: sMetric.user_id,
              weight: Number(sMetric.weight),
              bmi: sMetric.bmi ? Number(sMetric.bmi) : undefined,
              body_fat: Number(sMetric.body_fat),
              muscle_mass: Number(sMetric.muscle_mass),
              bmr: sMetric.bmr ? Number(sMetric.bmr) : undefined,
              body_age: sMetric.body_age ? Number(sMetric.body_age) : undefined,
              visceral_fat: sMetric.visceral_fat ? Number(sMetric.visceral_fat) : undefined,
              logged_at: sMetric.logged_at,
              deleted: 0,
              created_at: sMetric.created_at,
              updated_at: sMetric.updated_at,
              synced: 1,
            });
          }
        }
      }
    }

    // 6. Descargar Nutrición (tolerante a tablas aún no migradas en Supabase)
    try {
      const { data: sGoals } = await supabase
        .from('nutrition_goals')
        .select('*')
        .eq('user_id', currentUserId)
        .gte('updated_at', lastSync);
      if (sGoals) {
        for (const sg of sGoals) {
          const local = await db.nutrition_goals.get(sg.id);
          if (!local || local.synced === 1 || new Date(sg.updated_at).getTime() > new Date(local.updated_at).getTime()) {
            await db.nutrition_goals.put({ ...sg, synced: 1 });
          }
        }
      }

      const { data: sFoods } = await supabase
        .from('food_items')
        .select('*')
        .eq('user_id', currentUserId)
        .gte('updated_at', lastSync);
      if (sFoods) {
        for (const sf of sFoods) {
          const local = await db.food_items.get(sf.id);
          if (!local || local.synced === 1 || new Date(sf.updated_at).getTime() > new Date(local.updated_at).getTime()) {
            if (sf.deleted) await db.food_items.delete(sf.id);
            else {
              await db.food_items.put({
                ...sf,
                calories: Number(sf.calories),
                protein_g: Number(sf.protein_g),
                carbs_g: Number(sf.carbs_g),
                fat_g: Number(sf.fat_g),
                fiber_g: Number(sf.fiber_g),
                is_custom: 1,
                deleted: 0,
                synced: 1,
              });
            }
          }
        }
      }

      const { data: sFoodLogs } = await supabase
        .from('food_logs')
        .select('*')
        .eq('user_id', currentUserId)
        .gte('updated_at', lastSync);
      if (sFoodLogs) {
        for (const sl of sFoodLogs) {
          const local = await db.food_logs.get(sl.id);
          if (!local || local.synced === 1 || new Date(sl.updated_at).getTime() > new Date(local.updated_at).getTime()) {
            if (sl.deleted) await db.food_logs.delete(sl.id);
            else {
              await db.food_logs.put({
                ...sl,
                servings: Number(sl.servings),
                calories: Number(sl.calories),
                protein_g: Number(sl.protein_g),
                carbs_g: Number(sl.carbs_g),
                fat_g: Number(sl.fat_g),
                fiber_g: Number(sl.fiber_g),
                deleted: 0,
                synced: 1,
              });
            }
          }
        }
      }
    } catch (nutriPullErr) {
      console.warn('Sync nutrición pull omitido (posible tabla pendiente en Supabase):', nutriPullErr);
    }

    if (errors.length > 0) {
      throw new Error(`Errores al descargar datos del servidor: ${errors.join('; ')}`);
    }

    localStorage.setItem(lastSyncKey, currentSyncTime);
  }, [currentUserId]);

  // Forzar un reinicio de sincronización único para corregir desincronizaciones y claves foráneas previas
  const forceResetSyncStatus = useCallback(async () => {
    if (!currentUserId) return;
    const key = `forced_resync_v4_${currentUserId}`;
    if (localStorage.getItem(key)) return;

    try {
      console.log('Iniciando forced_resync_v4 para autorrecuperar registros locales...');

      // 1. Asignar user_id a rutinas locales huérfanas y marcar todas como no sincronizadas
      await db.routines.toCollection().modify(r => {
        if (!r.user_id) r.user_id = currentUserId;
        r.synced = 0;
      });

      // 2. Marcar todos los registros locales como no sincronizados para asegurar subida en cascada
      await db.profiles.where('id').equals(currentUserId).modify({ synced: 0 });
      await db.exercises.toCollection().modify({ synced: 0 });
      await db.workout_logs.toCollection().modify({ synced: 0 });
      await db.body_metrics.toCollection().modify(m => {
        if (!m.user_id) m.user_id = currentUserId;
        m.synced = 0;
      });

      // 3. Limpiar la marca temporal del último pull para reconciliar todo desde el servidor
      const lastSyncKey = `last_sync_timestamp_${currentUserId}`;
      localStorage.removeItem(lastSyncKey);

      // 4. Marcar como completado el reset para este usuario
      localStorage.setItem(key, 'true');
      console.log('forced_resync_v4 inicializado exitosamente');
    } catch (e) {
      console.error('Error during forced resync initialization:', e);
    }
  }, [currentUserId]);

  // Función principal de disparo de sincronización
  const triggerSync = useCallback(async (force = false) => {
    if (!navigator.onLine || !currentUserId) return;
    if (syncInProgressRef.current) {
      console.log('Sincronización ya en curso, omitiendo ejecución simultánea');
      return;
    }
    syncInProgressRef.current = true;
    setIsSyncing(true);
    if (force) {
      setSyncError(null);
    }
    try {
      await forceResetSyncStatus();
      await ensureUserProfile();
      // 1. PUSH
      await pushLocalChanges();
      // 2. PULL
      await pullServerChanges(force);
      // 3. Actualizar conteo
      await updatePendingCount();
      // Limpiar error si todo se completó correctamente
      setSyncError(null);
    } catch (error: any) {
      console.error('Error durante la sincronización:', error);
      const errMsg = error?.message || String(error) || 'Error desconocido de sincronización';
      setSyncError(errMsg);
    } finally {
      syncInProgressRef.current = false;
      setIsSyncing(false);
    }
  }, [currentUserId, forceResetSyncStatus, ensureUserProfile, pushLocalChanges, pullServerChanges, updatePendingCount]);

  // Manejo de eventos online/offline y conteo de carga inicial
  useEffect(() => {
    if (!currentUserId) return;

    const handleOnline = () => {
      setIsOnline(true);
      triggerSync(true);
    };
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    ensureUserProfile().then(() => {
      updatePendingCount();
      if (navigator.onLine) {
        triggerSync();
      }
    });

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentUserId]);

  return { isOnline, isSyncing, pendingCount, syncError, triggerSync, updatePendingCount };
}
