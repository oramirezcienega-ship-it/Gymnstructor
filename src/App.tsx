import { useState, useEffect, useCallback } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from './db/db';
import type { LocalRoutine, LocalExercise, LocalWorkoutLog } from './db/db';
import { useSync } from './hooks/useSync';
import { supabase } from './supabaseClient';
import { ProgressView } from './components/ProgressView';
import { WorkoutHistoryView } from './components/WorkoutHistoryView';
import { NutritionView } from './components/NutritionView';
import { CARDIO_MINUTES, CARDIO_MUSCLE_GROUP, estimateRoutineCalories, isCardioExercise } from './utils/calories';
import {
  Flame,
  HeartPulse,
  Dumbbell,
  Plus,
  Trash2,
  Edit,
  Save,
  X,
  ChevronUp,
  ChevronDown,
  Cloud,
  CloudOff,
  RefreshCw,
  Calendar,
  Sparkles,
  Check,
  TrendingUp,
  Play,
  ArrowLeft,
  AlertCircle,
  Lock,
  User,
  Camera,
  Search,
  Layers,
  ArrowRight,
  Zap,
  ChevronRight,
  Image as ImageIcon,
  Utensils
} from 'lucide-react';

const getExerciseImage = (name: string): string | null => {
  const norm = name.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, ""); // Quitar acentos
  if (norm.includes('banca') || norm.includes('bench press') || norm.includes('smith')) {
    return '/exercises/press_banca.png';
  }
  if (norm.includes('sentadilla') || norm.includes('squat')) {
    return '/exercises/sentadilla.png';
  }
  return null;
};

const getRoutineCategory = (routine: LocalRoutine, rExercises: Partial<LocalExercise>[]): string => {
  const norm = (routine.name + ' ' + (routine.description || '')).toLowerCase();
  if (norm.includes('pierna') || norm.includes('leg') || norm.includes('squat') || norm.includes('gluteo') || norm.includes('pantorrilla')) return 'Piernas';
  if ((norm.includes('hombro') || norm.includes('militar') || norm.includes('deltoid')) && (norm.includes('core') || norm.includes('abdomen') || norm.includes('abdominal'))) return 'Core & Hombros';
  if (norm.includes('hombro') || norm.includes('militar') || norm.includes('deltoid')) return 'Hombros';
  if (norm.includes('core') || norm.includes('abdomen') || norm.includes('abdominal')) return 'Core';
  if (norm.includes('empuje') || norm.includes('push') || norm.includes('pecho') || norm.includes('tricep') || norm.includes('trícep')) return 'Empuje / Pecho';
  if (norm.includes('jalon') || norm.includes('jalón') || norm.includes('pull') || norm.includes('espalda') || norm.includes('bicep') || norm.includes('bícep')) return 'Jalón / Espalda';
  if (norm.includes('full') || norm.includes('cuerpo')) return 'Full Body';
  
  if (rExercises.length > 0) {
    const counts: Record<string, number> = {};
    rExercises.forEach(e => {
      const g = e.muscle_group || 'General';
      counts[g] = (counts[g] || 0) + 1;
    });
    const sorted = Object.entries(counts).sort((a, b) => b[1] - a[1]);
    if (sorted.length > 0) return sorted[0][0];
  }
  return 'General';
};

export type SplitType = 'pierna' | 'espalda_biceps' | 'pecho_triceps' | 'core_hombros';

export interface SplitDefinition {
  key: SplitType;
  name: string;
  badge: string;
  icon: string;
  filterKey: string;
  description: string;
}

export const SPLIT_DEFINITIONS: Record<SplitType, SplitDefinition> = {
  pierna: {
    key: 'pierna',
    name: 'Pierna',
    badge: 'Piernas (Legs)',
    icon: '🦵',
    filterKey: 'Piernas',
    description: 'Cuádriceps, Isquiotibiales, Glúteos y Pantorrillas'
  },
  espalda_biceps: {
    key: 'espalda_biceps',
    name: 'Espalda y Bíceps',
    badge: 'Espalda & Bíceps (Pull)',
    icon: '⚡',
    filterKey: 'Espalda',
    description: 'Tirón vertical, remos para espalda y flexión para bíceps'
  },
  pecho_triceps: {
    key: 'pecho_triceps',
    name: 'Pecho y Tríceps',
    badge: 'Pecho & Tríceps (Push)',
    icon: '💪',
    filterKey: 'Pecho',
    description: 'Empuje horizontal, press inclinado y extensión de tríceps'
  },
  core_hombros: {
    key: 'core_hombros',
    name: 'Core y Hombros',
    badge: 'Core & Hombros (Deltoides / Abdomen)',
    icon: '🛡️',
    filterKey: 'Hombros',
    description: 'Deltoides anterior, lateral, posterior y estabilidad central profunda'
  }
};

const matchRoutineToSplit = (routine: LocalRoutine, rExercises: Partial<LocalExercise>[]): SplitType | 'otro' => {
  const norm = (routine.name + ' ' + (routine.description || '')).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  
  if ((norm.includes('hombro') || norm.includes('militar') || norm.includes('deltoid')) &&
      (norm.includes('core') || norm.includes('abdomen') || norm.includes('abdominal'))) {
    return 'core_hombros';
  }
  if (norm.includes('core') || norm.includes('abdomen')) {
    return 'core_hombros';
  }
  if (norm.includes('pierna') || norm.includes('leg') || norm.includes('squat') || norm.includes('sentadilla') || norm.includes('cuad') || norm.includes('gluteo') || norm.includes('pantorrilla')) {
    return 'pierna';
  }
  if ((norm.includes('espalda') || norm.includes('pull') || norm.includes('jalon') || norm.includes('remo')) &&
      (norm.includes('bicep'))) {
    return 'espalda_biceps';
  }
  if ((norm.includes('pecho') || norm.includes('push') || norm.includes('empuje') || norm.includes('banca')) &&
      (norm.includes('tricep'))) {
    return 'pecho_triceps';
  }
  if (norm.includes('espalda') || norm.includes('pull') || norm.includes('jalon') || norm.includes('remo')) {
    return 'espalda_biceps';
  }
  if (norm.includes('pecho') || norm.includes('push') || norm.includes('empuje') || norm.includes('banca')) {
    return 'pecho_triceps';
  }
  if (norm.includes('hombro') || norm.includes('militar') || norm.includes('deltoid')) {
    return 'core_hombros';
  }

  // Verificar grupos musculares en los ejercicios
  const groups = rExercises.map(e => (e.muscle_group || '').toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, ""));
  if (groups.some(g => g.includes('hombro')) && groups.some(g => g.includes('core') || g.includes('abdomen'))) return 'core_hombros';
  if (groups.some(g => g.includes('pierna') || g.includes('cuad') || g.includes('gluteo') || g.includes('pantorrilla'))) return 'pierna';
  if (groups.some(g => g.includes('espalda') || g.includes('bicep'))) return 'espalda_biceps';
  if (groups.some(g => g.includes('pecho') || g.includes('tricep'))) return 'pecho_triceps';
  if (groups.some(g => g.includes('hombro') || g.includes('core') || g.includes('abdomen'))) return 'core_hombros';

  return 'otro';
};

const ACTIVE_WORKOUT_STORAGE_KEY = 'gymstructor_active_workout_session';

interface SavedActiveWorkout {
  userId?: string;
  routine: LocalRoutine;
  sessionLogs: {
    [exerciseId: string]: { seriesIndex: number; weight: number; reps: number; completed: boolean; logId?: string; loggedAt?: string }[];
  };
  exercises: LocalExercise[];
  startedAt?: string;
  lastUpdated?: string;
  cardioDone?: boolean;
}

const getSavedActiveWorkout = (): SavedActiveWorkout | null => {
  try {
    const raw = localStorage.getItem(ACTIVE_WORKOUT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && parsed.routine && parsed.sessionLogs && Array.isArray(parsed.exercises) && parsed.exercises.length > 0) {
      return parsed;
    }
  } catch (e) {
    console.error('Error reading active workout from storage:', e);
  }
  return null;
};

function App() {
  // Estados para Autenticación
  const [user, setUser] = useState<any>(null);
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [authMode, setAuthMode] = useState<'login' | 'signup' | 'forgot_password'>('login');
  const [emailInput, setEmailInput] = useState<string>('');
  const [passwordInput, setPasswordInput] = useState<string>('');
  const [nameInput, setNameInput] = useState<string>('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);

  // Estados nuevos para Perfil y Recuperación de Contraseña
  const [showProfileModal, setShowProfileModal] = useState<boolean>(false);
  const [newPasswordInput, setNewPasswordInput] = useState<string>('');
  const [confirmNewPasswordInput, setConfirmNewPasswordInput] = useState<string>('');
  const [isRecoveringPassword, setIsRecoveringPassword] = useState<boolean>(false);
  const [passwordResetEmailSent, setPasswordResetEmailSent] = useState<boolean>(false);
  const [isSavingPassword, setIsSavingPassword] = useState<boolean>(false);
  const [passwordChangeError, setPasswordChangeError] = useState<string | null>(null);
  const [passwordChangeSuccess, setPasswordChangeSuccess] = useState<boolean>(false);

  // Inputs del perfil de usuario en el modal
  const [profileNameInput, setProfileNameInput] = useState<string>('');
  const [profileBirthDateInput, setProfileBirthDateInput] = useState<string>('');

  // Función para calcular la edad dinámicamente
  const calculateAge = (birthDateStr: string): number | null => {
    if (!birthDateStr) return null;
    const birthDate = new Date(birthDateStr);
    if (isNaN(birthDate.getTime())) return null;
    const today = new Date();
    let age = today.getFullYear() - birthDate.getFullYear();
    const m = today.getMonth() - birthDate.getMonth();
    if (m < 0 || (m === 0 && today.getDate() < birthDate.getDate())) {
      age--;
    }
    return age;
  };

  // Función para formatear fechas a DD/MM/YYYY
  const formatDate = (dateValue: string | Date | undefined | null): string => {
    if (!dateValue) return '';
    if (typeof dateValue === 'string' && dateValue.includes('T')) {
      const parts = dateValue.split('T')[0].split('-');
      if (parts.length === 3) {
        const [y, m, d] = parts;
        return `${d}/${m}/${y}`;
      }
    }
    const date = typeof dateValue === 'string' ? new Date(dateValue) : dateValue;
    if (isNaN(date.getTime())) return '';
    const day = String(date.getDate()).padStart(2, '0');
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const year = date.getFullYear();
    return `${day}/${month}/${year}`;
  };

  // Función para ordenar ejercicios respetando order_index
  const sortExercises = <T extends Partial<LocalExercise>>(list: T[]): T[] => {
    return list.slice().sort((a, b) => {
      if (a.order_index !== undefined && b.order_index !== undefined) {
        return a.order_index - b.order_index;
      }
      const timeA = new Date(a.created_at || a.updated_at || 0).getTime();
      const timeB = new Date(b.created_at || b.updated_at || 0).getTime();
      return timeA - timeB;
    });
  };

  // Estados para la comunidad
  const [communityRoutines, setCommunityRoutines] = useState<any[]>([]);
  const [communityExercises, setCommunityExercises] = useState<any[]>([]);
  const [isLoadingCommunity, setIsLoadingCommunity] = useState<boolean>(false);

  const currentUserId = user?.id || '';

  const { isOnline, isSyncing, pendingCount, syncError, triggerSync } = useSync(
    currentUserId || null,
    user?.email || null,
    user?.user_metadata?.name || null
  );
  const [view, setView] = useState<'dashboard' | 'edit_routine' | 'workout' | 'history' | 'progress' | 'community' | 'nutrition'>(() => {
    return getSavedActiveWorkout() ? 'workout' : 'dashboard';
  });

  // Reactividad local mediante Dexie
  const routines = useLiveQuery(
    () => {
      if (!currentUserId) return [];
      return db.routines.where('user_id').equals(currentUserId).and(r => r.deleted === 0).toArray();
    },
    [currentUserId]
  );
  const allExercises = useLiveQuery(() => db.exercises.where('deleted').equals(0).toArray());
  // El cardio final se guarda como un ejercicio oculto por rutina: se excluye de listas y edición
  const exercises = allExercises?.filter(ex => !isCardioExercise(ex));
  const workoutLogs = useLiveQuery(() => db.workout_logs.where('deleted').equals(0).sortBy('logged_at'));
  const profile = useLiveQuery(
    () => {
      if (!currentUserId) return undefined;
      return db.profiles.get(currentUserId);
    },
    [currentUserId]
  );
  const bodyMetrics = useLiveQuery(
    async () => {
      if (!currentUserId) return [];
      const list = await db.body_metrics.where('user_id').equals(currentUserId).and(m => m.deleted === 0).toArray();
      return list.sort((a, b) => new Date(a.logged_at).getTime() - new Date(b.logged_at).getTime());
    },
    [currentUserId]
  );

  const latestWeightKg = bodyMetrics && bodyMetrics.length > 0
    ? [...bodyMetrics].reverse().find(m => Number(m.weight) > 0)?.weight
    : undefined;

  const userRoutines = routines || [];
  const userRoutineIds = userRoutines.map(r => r.id);
  const userExercises = exercises?.filter(ex => userRoutineIds.includes(ex.routine_id)) || [];
  const userExerciseIds = userExercises.map(ex => ex.id);
  const userWorkoutLogs = workoutLogs?.filter(log => userExerciseIds.includes(log.exercise_id)) || [];

  // Estados para CRUD de Rutinas
  const [activeRoutine, setActiveRoutine] = useState<LocalRoutine | null>(null);
  const [routineName, setRoutineName] = useState('');
  const [routineDescription, setRoutineDescription] = useState('');
  const [routineExercises, setRoutineExercises] = useState<Partial<LocalExercise>[]>([]);

  // Estados para el Entrenamiento en curso (Workout Session) - Restaurados automáticamente si se recarga la pantalla
  const [workoutRoutine, setWorkoutRoutine] = useState<LocalRoutine | null>(() => {
    return getSavedActiveWorkout()?.routine || null;
  });
  const [workoutSessionLogs, setWorkoutSessionLogs] = useState<{
    [exerciseId: string]: { seriesIndex: number; weight: number; reps: number; completed: boolean; logId?: string; loggedAt?: string }[];
  }>(() => {
    return getSavedActiveWorkout()?.sessionLogs || {};
  });

  // Ejercicio actualmente activo/expandido en la sesión de entrenamiento (modo acordeón inteligente)
  const [activeWorkoutExerciseId, setActiveWorkoutExerciseId] = useState<string | null>(() => {
    const saved = getSavedActiveWorkout();
    if (!saved || !saved.exercises || saved.exercises.length === 0) return null;
    const incomplete = saved.exercises.find(ex => {
      const series = saved.sessionLogs[ex.id] || [];
      return series.length === 0 || series.some(s => !s.completed);
    });
    return incomplete ? incomplete.id : saved.exercises[0].id;
  });

  // Estado para previsualizar la técnica/imagen completa en modal (sin recortar)
  const [previewExerciseImage, setPreviewExerciseImage] = useState<{
    name: string;
    imageUrl: string;
    muscleGroup: string;
  } | null>(null);

  const [isSavingProfile, setIsSavingProfile] = useState<boolean>(false);
  
  // Inputs del perfil físico
  const [userHeight, setUserHeight] = useState<number>(0);
  const [userGender, setUserGender] = useState<string>('');
  const [userBirthDate, setUserBirthDate] = useState<string>('');

  // Estado para expandir/colapsar plantillas de ejercicios en el Dashboard
  const [isTemplatesExpanded, setIsTemplatesExpanded] = useState<boolean>(false);

  // Estados para búsqueda y filtrado de rutinas en Dashboard
  const [routineSearchQuery, setRoutineSearchQuery] = useState<string>('');
  const [routineMuscleFilter, setRoutineMuscleFilter] = useState<string>('Todas');

  // Helper para generar UUIDs locales (con fallback para contextos HTTP no seguros)
  const generateUUID = () => {
    if (typeof crypto !== 'undefined' && crypto.randomUUID) {
      return crypto.randomUUID();
    }
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
      const r = (Math.random() * 16) | 0;
      const v = c === 'x' ? r : (r & 0x3) | 0x8;
      return v.toString(16);
    });
  };

  // Estado local para los ejercicios en curso (permite reordenar dinámicamente)
  const [workoutExercises, setWorkoutExercises] = useState<LocalExercise[]>(() => {
    return getSavedActiveWorkout()?.exercises || [];
  });
  const [cardioDone, setCardioDone] = useState<boolean>(() => !!getSavedActiveWorkout()?.cardioDone);

  // Persistir en localStorage el estado del entrenamiento activo de forma reactiva
  useEffect(() => {
    if (workoutRoutine && workoutExercises.length > 0) {
      const sessionData: SavedActiveWorkout = {
        userId: currentUserId || undefined,
        routine: workoutRoutine,
        sessionLogs: workoutSessionLogs,
        exercises: workoutExercises,
        startedAt: getSavedActiveWorkout()?.startedAt || new Date().toISOString(),
        lastUpdated: new Date().toISOString(),
        cardioDone
      };
      localStorage.setItem(ACTIVE_WORKOUT_STORAGE_KEY, JSON.stringify(sessionData));
    }
  }, [workoutRoutine, workoutSessionLogs, workoutExercises, currentUserId, cardioDone]);

  // Si cambia de usuario autenticado y el entrenamiento guardado pertenece a otro usuario, limpiarlo
  useEffect(() => {
    if (!currentUserId) return;
    const saved = getSavedActiveWorkout();
    if (saved && saved.userId && saved.userId !== currentUserId) {
      localStorage.removeItem(ACTIVE_WORKOUT_STORAGE_KEY);
      setWorkoutRoutine(null);
      setWorkoutSessionLogs({});
      setWorkoutExercises([]);
      if (view === 'workout') setView('dashboard');
    }
  }, [currentUserId, view]);

  // Advertir al usuario antes de recargar o cerrar pestaña si hay un entrenamiento activo
  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (workoutRoutine) {
        e.preventDefault();
        e.returnValue = 'Tienes un entrenamiento activo en curso.';
        return e.returnValue;
      }
    };

    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };
  }, [workoutRoutine]);

  // Compresión y conversión de imágenes para almacenamiento local ligero y sincronización
  const compressAndConvertToBase64 = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = (event) => {
        const img = new Image();
        img.src = event.target?.result as string;
        img.onload = () => {
          const canvas = document.createElement('canvas');
          const MAX_WIDTH = 450;
          const MAX_HEIGHT = 450;
          let width = img.width;
          let height = img.height;

          if (width > height) {
            if (width > MAX_WIDTH) {
              height *= MAX_WIDTH / width;
              width = MAX_WIDTH;
            }
          } else {
            if (height > MAX_HEIGHT) {
              width *= MAX_HEIGHT / height;
              height = MAX_HEIGHT;
            }
          }

          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          ctx?.drawImage(img, 0, 0, width, height);
          
          // Comprimir al 70% de calidad en JPEG para reducir huella en BD (IndexedDB y Supabase)
          const dataUrl = canvas.toDataURL('image/jpeg', 0.7);
          resolve(dataUrl);
        };
        img.onerror = (err) => reject(err);
      };
      reader.onerror = (err) => reject(err);
    });
  };

  // Función para reordenar dinámicamente el orden de los ejercicios en el entrenamiento activo
  const handleMoveExercise = (exerciseId: string, direction: 'up' | 'down') => {
    const index = workoutExercises.findIndex(ex => ex.id === exerciseId);
    if (index === -1) return;

    const newIndex = direction === 'up' ? index - 1 : index + 1;
    if (newIndex < 0 || newIndex >= workoutExercises.length) return;

    const copy = [...workoutExercises];
    // Intercambiar
    const temp = copy[index];
    copy[index] = copy[newIndex];
    copy[newIndex] = temp;

    setWorkoutExercises(copy);
  };

  // Prefilar valores de altura, sexo y fecha de nacimiento en el estado al cargar el perfil
  useEffect(() => {
    if (profile) {
      setUserHeight(profile.height || 0);
      setUserGender(profile.gender || '');
      setUserBirthDate(profile.birth_date || '');
    }
  }, [profile]);

  // Inicializar inputs del modal de perfil cuando se abre
  useEffect(() => {
    if (showProfileModal && profile) {
      setProfileNameInput(profile.name || '');
      setProfileBirthDateInput(profile.birth_date || '');
      // Reiniciar estados del formulario de cambio de contraseña
      setNewPasswordInput('');
      setConfirmNewPasswordInput('');
      setPasswordChangeError(null);
      setPasswordChangeSuccess(false);
    }
  }, [showProfileModal, profile]);

  // Escuchar estado de autenticación de Supabase
  useEffect(() => {
    supabase.auth.getSession().then(({ data }: any) => {
      const session = data?.session;
      setUser(session?.user ?? null);
      setIsAuthenticated(!!session);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event: any, session: any) => {
      setUser(session?.user ?? null);
      setIsAuthenticated(!!session);
      
      if (event === 'PASSWORD_RECOVERY') {
        setIsRecoveringPassword(true);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  // Cargar rutinas de la comunidad
  const loadCommunityData = useCallback(async () => {
    if (!isOnline) return;
    setIsLoadingCommunity(true);
    try {
      const { data: routinesData, error: routinesError } = await supabase
        .from('community_routines')
        .select('*')
        .order('created_at', { ascending: false });
      
      if (routinesError) throw routinesError;

      const { data: exercisesData, error: exercisesError } = await supabase
        .from('community_exercises')
        .select('*');

      if (exercisesError) throw exercisesError;

      setCommunityRoutines(routinesData || []);
      setCommunityExercises(exercisesData || []);
    } catch (err) {
      console.error('Error loading community data:', err);
    } finally {
      setIsLoadingCommunity(false);
    }
  }, [isOnline]);

  useEffect(() => {
    if (view === 'community') {
      loadCommunityData();
    }
  }, [view, loadCommunityData]);

  const getErrorMessage = (err: any): string => {
    if (!err) return 'Error desconocido';
    if (typeof err === 'string') return err;
    if (err.message && typeof err.message === 'string') {
      if (err.message === '{}' || err.message.trim() === '') {
        return 'Error de conexión o de credenciales (Servidor Supabase no responde o clave inválida).';
      }
      return err.message;
    }
    if (err.error_description && typeof err.error_description === 'string') return err.error_description;
    return JSON.stringify(err);
  };

  const handleSignIn = async () => {
    if (!emailInput.trim() || !passwordInput.trim()) {
      setAuthError('Introduce tu correo y contraseña.');
      return;
    }
    setAuthError(null);
    setIsLoading(true);
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: emailInput,
        password: passwordInput
      });
      if (error) throw error;
      
      if (data.user) {
        // Buscar el perfil en el servidor
        const { data: serverProfile } = await supabase
          .from('profiles')
          .select('*')
          .eq('id', data.user.id)
          .maybeSingle();

        const now = new Date().toISOString();
        const profileName = serverProfile?.name || data.user.user_metadata?.name || '';
        
        // Guardar/Actualizar localmente en IndexedDB
        await db.profiles.put({
          id: data.user.id,
          email: data.user.email || '',
          name: profileName,
          height: serverProfile?.height || 0.0,
          gender: serverProfile?.gender || '',
          birth_date: serverProfile?.birth_date || '',
          created_at: serverProfile?.created_at || now,
          updated_at: serverProfile?.updated_at || now,
          synced: 1
        });

        // Limpiar inputs
        setEmailInput('');
        setPasswordInput('');
        setNameInput('');
      }
    } catch (err: any) {
      console.error(err);
      setAuthError(getErrorMessage(err));
    } finally {
      setIsLoading(false);
    }
  };

  const handleSignUp = async () => {
    if (!nameInput.trim() || !emailInput.trim() || !passwordInput.trim()) {
      setAuthError('Por favor completa todos los campos.');
      return;
    }
    if (passwordInput.length < 6) {
      setAuthError('La contraseña debe tener al menos 6 caracteres.');
      return;
    }
    setAuthError(null);
    setIsLoading(true);
    try {
      const { data, error } = await supabase.auth.signUp({
        email: emailInput,
        password: passwordInput,
        options: {
          data: {
            name: nameInput
          }
        }
      });
      if (error) throw error;
      
      if (data.user) {
        const now = new Date().toISOString();
        // Guardar perfil en Supabase
        const { error: dbError } = await supabase.from('profiles').insert({
          id: data.user.id,
          email: data.user.email,
          name: nameInput,
          height: 0.0,
          gender: '',
          birth_date: '',
          created_at: now,
          updated_at: now
        });
        if (dbError) throw dbError;

        // Guardar perfil local en IndexedDB
        await db.profiles.put({
          id: data.user.id,
          email: data.user.email || '',
          name: nameInput,
          height: 0.0,
          gender: '',
          birth_date: '',
          created_at: now,
          updated_at: now,
          synced: 1
        });

        alert('Registro exitoso. ¡Bienvenido!');
        setEmailInput('');
        setPasswordInput('');
        setNameInput('');
        setAuthMode('login');
      }
    } catch (err: any) {
      console.error(err);
      setAuthError(getErrorMessage(err));
    } finally {
      setIsLoading(false);
    }
  };

  const handleSignOut = async () => {
    if (!confirm('¿Seguro que deseas cerrar la sesión?')) return;
    setIsLoading(true);
    try {
      await supabase.auth.signOut();
      localStorage.removeItem(ACTIVE_WORKOUT_STORAGE_KEY);
      setWorkoutRoutine(null);
      setWorkoutSessionLogs({});
      setWorkoutExercises([]);
      setIsAuthenticated(false);
      setUser(null);
      setView('dashboard');
      setShowProfileModal(false);
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleForgotPassword = async () => {
    if (!emailInput.trim()) {
      setAuthError('Por favor introduce tu correo electrónico.');
      return;
    }
    setAuthError(null);
    setIsLoading(true);
    setPasswordResetEmailSent(false);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(emailInput.trim(), {
        redirectTo: window.location.origin
      });
      if (error) throw error;
      setPasswordResetEmailSent(true);
    } catch (err: any) {
      console.error(err);
      setAuthError(getErrorMessage(err));
    } finally {
      setIsLoading(false);
    }
  };

  const handleUpdatePassword = async (isRecoveryFlow: boolean) => {
    if (!newPasswordInput || !confirmNewPasswordInput) {
      const errMsg = 'Introduce y confirma tu nueva contraseña.';
      if (isRecoveryFlow) setAuthError(errMsg);
      else setPasswordChangeError(errMsg);
      return;
    }
    if (newPasswordInput.length < 6) {
      const errMsg = 'La contraseña debe tener al menos 6 caracteres.';
      if (isRecoveryFlow) setAuthError(errMsg);
      else setPasswordChangeError(errMsg);
      return;
    }
    if (newPasswordInput !== confirmNewPasswordInput) {
      const errMsg = 'Las contraseñas no coinciden.';
      if (isRecoveryFlow) setAuthError(errMsg);
      else setPasswordChangeError(errMsg);
      return;
    }

    if (isRecoveryFlow) setAuthError(null);
    else setPasswordChangeError(null);

    setIsSavingPassword(true);
    try {
      const { error } = await supabase.auth.updateUser({
        password: newPasswordInput
      });
      if (error) throw error;
      
      if (isRecoveryFlow) {
        alert('Contraseña restablecida con éxito. Ya puedes iniciar sesión con tu nueva contraseña.');
        setIsRecoveringPassword(false);
        setAuthMode('login');
        setEmailInput('');
      } else {
        setPasswordChangeSuccess(true);
      }
      setNewPasswordInput('');
      setConfirmNewPasswordInput('');
    } catch (err: any) {
      console.error(err);
      const errMsg = getErrorMessage(err);
      if (isRecoveryFlow) setAuthError(errMsg);
      else setPasswordChangeError(errMsg);
    } finally {
      setIsSavingPassword(false);
    }
  };

  const handleSaveUserProfile = async () => {
    if (!currentUserId) return;
    setIsSavingProfile(true);
    const now = new Date().toISOString();
    try {
      await db.profiles.update(currentUserId, {
        name: profileNameInput.trim(),
        birth_date: profileBirthDateInput,
        updated_at: now,
        synced: 0
      });
      alert('Perfil actualizado con éxito.');
      setShowProfileModal(false);
    } catch (err) {
      console.error(err);
      alert('Error al guardar el perfil.');
    } finally {
      setIsSavingProfile(false);
    }
    if (isOnline) triggerSync();
  };

  const handleShareRoutine = async (routine: LocalRoutine) => {
    if (!isOnline) {
      alert('Debes estar online para compartir una rutina.');
      return;
    }
    if (!confirm('¿Deseas compartir esta rutina y sus ejercicios públicamente con la comunidad?')) return;
    
    setIsLoading(true);
    try {
      const localExs = sortExercises((exercises || []).filter(ex => ex.routine_id === routine.id && ex.deleted === 0));
      
      const { data: sharedRoutine, error: routineError } = await supabase
        .from('community_routines')
        .insert({
          name: routine.name,
          description: routine.description,
          creator_name: profile?.name || 'Atleta',
          creator_id: currentUserId
        })
        .select()
        .single();
        
      if (routineError) throw routineError;
      
      if (localExs.length > 0 && sharedRoutine) {
        const exsToInsert = localExs.map(ex => ({
          community_routine_id: sharedRoutine.id,
          name: ex.name,
          muscle_group: ex.muscle_group,
          series: ex.series,
          reps: ex.reps,
          weight: ex.weight
        }));
        
        const { error: exsError } = await supabase
          .from('community_exercises')
          .insert(exsToInsert);
          
        if (exsError) throw exsError;
      }
      
      alert('¡Rutina compartida con éxito con la comunidad!');
      if (view === 'community') loadCommunityData();
    } catch (err: any) {
      console.error(err);
      alert('Error al compartir rutina: ' + getErrorMessage(err));
    } finally {
      setIsLoading(false);
    }
  };

  const handleImportCommunityRoutine = async (cRoutine: any, cExs: any[]) => {
    const now = new Date().toISOString();
    const newRoutineId = generateUUID();
    
    setIsLoading(true);
    try {
      await db.routines.add({
        id: newRoutineId,
        user_id: currentUserId,
        name: `${cRoutine.name} (Comunidad)`,
        description: cRoutine.description || `Rutina compartida por ${cRoutine.creator_name}.`,
        deleted: 0,
        created_at: now,
        updated_at: now,
        synced: 0
      });
      
      for (const ex of cExs) {
        await db.exercises.add({
          id: generateUUID(),
          routine_id: newRoutineId,
          name: ex.name,
          muscle_group: ex.muscle_group,
          series: ex.series,
          reps: ex.reps,
          weight: ex.weight,
          deleted: 0,
          created_at: now,
          updated_at: now,
          synced: 0
        });
      }
      
      alert('Rutina importada con éxito. Ya la puedes ver y usar en tu Dashboard.');
      setView('dashboard');
      if (isOnline) triggerSync();
    } catch (err) {
      console.error(err);
      alert('Error al importar la rutina.');
    } finally {
      setIsLoading(false);
    }
  };

  // Guardar datos físicos generales del usuario
  const handleSavePhysicalProfile = async () => {
    if (!currentUserId) return;
    setIsSavingProfile(true);
    const now = new Date().toISOString();
    try {
      await db.profiles.update(currentUserId, {
        height: Number(userHeight) || 0,
        gender: userGender,
        birth_date: userBirthDate,
        updated_at: now,
        synced: 0
      });
      alert('Perfil físico actualizado correctamente.');
    } catch (err) {
      console.error(err);
      alert('Error al guardar datos físicos.');
    } finally {
      setIsSavingProfile(false);
    }
    if (isOnline) triggerSync();
  };

  // --- GENERACIÓN DE 3 RUTINAS DE CORE Y HOMBROS ---
  const seedCoreHombrosRoutines = async () => {
    if (!currentUserId) return;
    const now = new Date().toISOString();

    const routinesToSeed = [
      {
        name: 'Core y Hombros: Fuerza & Estabilidad',
        description: 'Press militar pesado con barra, trabajo deltoideo completo 3D y estabilidad de la zona media profunda.',
        exercises: [
          { name: 'Press militar con barra', muscle_group: 'Hombros', series: 4, reps: 8, weight: 65 },
          { name: 'Elevaciones laterales con mancuernas', muscle_group: 'Hombros', series: 4, reps: 12, weight: 20 },
          { name: 'Pájaros con mancuerna (posterior)', muscle_group: 'Hombros', series: 3, reps: 15, weight: 15 },
          { name: 'Rueda abdominal (Ab Wheel)', muscle_group: 'Abdomen', series: 3, reps: 10, weight: 0 },
          { name: 'Plancha con toque de hombros', muscle_group: 'Abdomen', series: 3, reps: 20, weight: 0 },
          { name: 'Elevación de piernas colgado', muscle_group: 'Abdomen', series: 3, reps: 12, weight: 0 }
        ]
      },
      {
        name: 'Core y Hombros: Hipertrofia 3D & Antirrotación',
        description: 'Hipertrofia en los 3 ángulos del deltoides combinada con fuerza antirrotacional del core y poleas de tensión constante.',
        exercises: [
          { name: 'Press Arnold con mancuernas', muscle_group: 'Hombros', series: 4, reps: 10, weight: 35 },
          { name: 'Elevaciones laterales en polea', muscle_group: 'Hombros', series: 4, reps: 12, weight: 15 },
          { name: 'Face pull en polea alta con cuerda', muscle_group: 'Hombros', series: 4, reps: 15, weight: 35 },
          { name: 'Press Pallof en polea', muscle_group: 'Abdomen', series: 3, reps: 12, weight: 20 },
          { name: 'Crunch en polea con cuerda', muscle_group: 'Abdomen', series: 4, reps: 15, weight: 50 },
          { name: 'Plancha lateral con elevación', muscle_group: 'Abdomen', series: 3, reps: 12, weight: 0 }
        ]
      },
      {
        name: 'Core y Hombros: Definición & Tensión Continua',
        description: 'Aislamiento de deltoides bajo tensión continua con máquina y barra Z, sumado a control isométrico de abdomen y oblicuos.',
        exercises: [
          { name: 'Press de hombros en máquina Smith', muscle_group: 'Hombros', series: 4, reps: 10, weight: 50 },
          { name: 'Elevaciones frontales con disco', muscle_group: 'Hombros', series: 3, reps: 12, weight: 25 },
          { name: 'Remo al mentón con barra Z', muscle_group: 'Hombros', series: 3, reps: 12, weight: 45 },
          { name: 'Hollow body hold (isométrico)', muscle_group: 'Abdomen', series: 3, reps: 45, weight: 0 },
          { name: 'Giros rusos con disco (Russian twists)', muscle_group: 'Abdomen', series: 3, reps: 20, weight: 15 },
          { name: 'Dead bug isométrico con mancuerna', muscle_group: 'Abdomen', series: 3, reps: 12, weight: 10 }
        ]
      }
    ];

    for (const rData of routinesToSeed) {
      const exists = (routines || []).some(r => r.name.toLowerCase().trim() === rData.name.toLowerCase().trim() && r.deleted === 0);
      if (exists) continue;

      const routineId = generateUUID();
      await db.routines.add({
        id: routineId,
        user_id: currentUserId,
        name: rData.name,
        description: rData.description,
        deleted: 0,
        created_at: now,
        updated_at: now,
        synced: 0
      });

      let order = 0;
      for (const ex of rData.exercises) {
        await db.exercises.add({
          id: generateUUID(),
          routine_id: routineId,
          name: ex.name,
          muscle_group: ex.muscle_group,
          series: ex.series,
          reps: ex.reps,
          weight: ex.weight,
          order_index: order++,
          deleted: 0,
          created_at: now,
          updated_at: now,
          synced: 0
        });
      }
    }

    if (isOnline) {
      triggerSync();
    }
  };

  // --- GENERACIÓN DE PLANTILLAS POR DEFECTO ---
  const generateTemplateRoutine = async (type: 'Push' | 'Pull' | 'Legs' | 'Fullbody' | 'PechoTriceps' | 'EspaldaBiceps' | 'CoreHombros') => {
    if (type === 'CoreHombros') {
      await seedCoreHombrosRoutines();
      return;
    }
    const routineId = generateUUID();
    const now = new Date().toISOString();

    let name = '';
    let description = '';
    let exercisesTemplate: { name: string; muscle_group: string; series: number; reps: number; weight: number }[] = [];

    if (type === 'Push') {
      name = 'Rutina de Empuje (Push)';
      description = 'Enfoque en pecho, hombros y tríceps.';
      exercisesTemplate = [
        { name: 'Press de Banca Plano', muscle_group: 'Pecho', series: 4, reps: 10, weight: 135 },
        { name: 'Press Militar con Barra', muscle_group: 'Hombros', series: 3, reps: 8, weight: 75 },
        { name: 'Fondos de Tríceps', muscle_group: 'Tríceps', series: 3, reps: 12, weight: 0 },
        { name: 'Aperturas con Mancuernas', muscle_group: 'Pecho', series: 3, reps: 12, weight: 30 }
      ];
    } else if (type === 'Pull') {
      name = 'Rutina de Tirón (Pull)';
      description = 'Enfoque en espalda, bíceps y deltoides posterior.';
      exercisesTemplate = [
        { name: 'Dominadas (o Polea Alta)', muscle_group: 'Espalda', series: 4, reps: 8, weight: 0 },
        { name: 'Remo con Barra', muscle_group: 'Espalda', series: 3, reps: 10, weight: 115 },
        { name: 'Curl de Bíceps con Barra', muscle_group: 'Bíceps', series: 3, reps: 10, weight: 55 },
        { name: 'Pájaros con Mancuerna', muscle_group: 'Hombros', series: 3, reps: 15, weight: 15 }
      ];
    } else if (type === 'Legs') {
      name = 'Rutina de Piernas (Legs)';
      description = 'Enfoque en cuádriceps, femorales y pantorrillas.';
      exercisesTemplate = [
        { name: 'Sentadilla Trasera con Barra', muscle_group: 'Piernas', series: 4, reps: 8, weight: 175 },
        { name: 'Peso Muerto Rumano', muscle_group: 'Piernas', series: 3, reps: 10, weight: 155 },
        { name: 'Prensa de Piernas', muscle_group: 'Piernas', series: 3, reps: 12, weight: 265 },
        { name: 'Elevación de Pantorrillas', muscle_group: 'Pantorrillas', series: 4, reps: 15, weight: 90 }
      ];
    } else if (type === 'PechoTriceps') {
      name = 'Pecho y tríceps';
      description = 'Rutina inicial enfocada en empuje horizontal y extensión de tríceps.';
      exercisesTemplate = [
        { name: 'Press banca en Smith', muscle_group: 'Pecho', series: 4, reps: 12, weight: 45 },
        { name: 'Press inclinado mancuernas', muscle_group: 'Pecho', series: 3, reps: 12, weight: 40 },
        { name: 'Cable crossover', muscle_group: 'Pecho', series: 3, reps: 15, weight: 22.5 },
        { name: 'Jalón tríceps en polea', muscle_group: 'Tríceps', series: 3, reps: 15, weight: 52 },
        { name: 'Fondos asistidos', muscle_group: 'Tríceps', series: 3, reps: 12, weight: 70 },
        { name: 'Jalón cuerda sobre cabeza', muscle_group: 'Tríceps', series: 3, reps: 12, weight: 42.5 }
      ];
    } else if (type === 'EspaldaBiceps') {
      name = 'Espalda y bíceps';
      description = 'Rutina de tirón vertical, remos para espalda y flexión para bíceps.';
      exercisesTemplate = [
        { name: 'Jalón al pecho en polea', muscle_group: 'Espalda', series: 4, reps: 12, weight: 52 },
        { name: 'Remo con mancuerna', muscle_group: 'Espalda', series: 3, reps: 12, weight: 35 },
        { name: 'Remo en polea baja', muscle_group: 'Espalda', series: 3, reps: 12, weight: 40 },
        { name: 'Máquina espalda baja', muscle_group: 'Espalda', series: 3, reps: 12, weight: 30 },
        { name: 'Curl con barra', muscle_group: 'Bíceps', series: 3, reps: 12, weight: 30 },
        { name: 'Curl martillo', muscle_group: 'Bíceps', series: 3, reps: 12, weight: 25 },
        { name: 'Curl concentrado', muscle_group: 'Bíceps', series: 2, reps: 12, weight: 20 }
      ];
    } else {
      name = 'Cuerpo Completo (Full Body)';
      description = 'Rutina general para todo el cuerpo.';
      exercisesTemplate = [
        { name: 'Sentadillas', muscle_group: 'Piernas', series: 3, reps: 10, weight: 135 },
        { name: 'Press de Banca', muscle_group: 'Pecho', series: 3, reps: 10, weight: 115 },
        { name: 'Remo con Mancuerna', muscle_group: 'Espalda', series: 3, reps: 10, weight: 45 },
        { name: 'Plancha Abdominal', muscle_group: 'Abdomen', series: 3, reps: 60, weight: 0 }
      ];
    }

    // Insertar en IndexedDB
    await db.routines.add({
      id: routineId,
      user_id: currentUserId,
      name,
      description,
      deleted: 0,
      created_at: now,
      updated_at: now,
      synced: 0
    });

    let order = 0;
    for (const ex of exercisesTemplate) {
      await db.exercises.add({
        id: generateUUID(),
        routine_id: routineId,
        name: ex.name,
        muscle_group: ex.muscle_group,
        series: ex.series,
        reps: ex.reps,
        weight: ex.weight,
        order_index: order++,
        deleted: 0,
        created_at: now,
        updated_at: now,
        synced: 0
      });
    }

    if (isOnline) {
      triggerSync();
    }
  };

  // Autocarga de las rutinas solicitadas ("Espalda y bíceps", "Pecho y tríceps" y "Core y hombros") si aún no existen
  useEffect(() => {
    if (!currentUserId || !routines) return;

    // 1. Espalda y bíceps
    const hasBackBiceps = routines.some(r =>
      r.name.toLowerCase().includes('espalda') && (r.name.toLowerCase().includes('bíceps') || r.name.toLowerCase().includes('biceps')) && r.deleted === 0
    );
    const keyBack = `auto_loaded_espalda_biceps_${currentUserId}`;
    if (!hasBackBiceps && !localStorage.getItem(keyBack)) {
      localStorage.setItem(keyBack, 'true');
      generateTemplateRoutine('EspaldaBiceps');
    }

    // 2. Pecho y tríceps
    const hasChestTriceps = routines.some(r =>
      r.name.toLowerCase().includes('pecho') && (r.name.toLowerCase().includes('tríceps') || r.name.toLowerCase().includes('triceps')) && r.deleted === 0
    );
    const keyChest = `auto_loaded_pecho_triceps_${currentUserId}`;
    if (!hasChestTriceps && !localStorage.getItem(keyChest)) {
      localStorage.setItem(keyChest, 'true');
      generateTemplateRoutine('PechoTriceps');
    }

    // 3. Core y hombros (3 rutinas completas solicitadas)
    const coreHombrosRoutines = routines.filter(r => {
      const norm = (r.name + ' ' + (r.description || '')).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
      return (norm.includes('hombro') || norm.includes('deltoid') || norm.includes('militar')) && 
             (norm.includes('core') || norm.includes('abdomen') || norm.includes('abdominal')) &&
             r.deleted === 0;
    });
    const keyCoreHombros = `auto_loaded_core_hombros_3_${currentUserId}`;
    if (coreHombrosRoutines.length < 3 && !localStorage.getItem(keyCoreHombros)) {
      localStorage.setItem(keyCoreHombros, 'true');
      seedCoreHombrosRoutines();
    }
  }, [currentUserId, routines]);

  // Deduplicación automática de rutinas: deja únicamente la más completa con descripción y ejercicios reales
  useEffect(() => {
    if (!currentUserId || !routines || routines.length === 0 || !exercises) return;

    // 1. Limpieza de Espalda y Bíceps
    const backBicepsRoutines = routines.filter(r => {
      const name = r.name.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
      return name.includes('espalda') && name.includes('bicep');
    });

    if (backBicepsRoutines.length > 1) {
      const scored = backBicepsRoutines.map(routine => {
        const rExs = exercises.filter(ex => ex.routine_id === routine.id && ex.deleted === 0);
        let score = 0;
        // Bonificación por descripción detallada
        if (routine.description && routine.description.trim().length > 10 && !routine.description.includes('Sin descripción')) {
          score += 100;
        }
        score += rExs.length * 10;
        // Bonificación por ejercicios genuinos de espalda y bíceps
        rExs.forEach(ex => {
          const m = (ex.muscle_group || '').toLowerCase();
          const n = (ex.name || '').toLowerCase();
          if (m.includes('espalda') || m.includes('bicep') || n.includes('jalon') || n.includes('remo') || n.includes('curl')) {
            score += 15;
          }
          if (ex.weight && ex.weight > 0) score += 5;
        });
        return { routine, score, exercises: rExs };
      });

      scored.sort((a, b) => b.score - a.score);

      // Conservamos la más completa (mayor puntaje) y eliminamos las duplicadas/incompletas
      const duplicatesToDelete = scored.slice(1);
      const now = new Date().toISOString();

      duplicatesToDelete.forEach(async ({ routine, exercises: rExs }) => {
        await db.routines.update(routine.id, {
          deleted: 1,
          synced: 0,
          updated_at: now
        });
        for (const ex of rExs) {
          await db.exercises.update(ex.id, {
            deleted: 1,
            synced: 0,
            updated_at: now
          });
        }
      });

      if (isOnline) triggerSync();
    }

    // 2. Limpieza de Pecho y Tríceps duplicadas (si aplica)
    const chestTricepsRoutines = routines.filter(r => {
      const name = r.name.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
      return name.includes('pecho') && name.includes('tricep');
    });

    if (chestTricepsRoutines.length > 1) {
      const scoredChest = chestTricepsRoutines.map(routine => {
        const rExs = exercises.filter(ex => ex.routine_id === routine.id && ex.deleted === 0);
        let score = 0;
        if (routine.description && routine.description.trim().length > 10 && !routine.description.includes('Sin descripción')) {
          score += 100;
        }
        score += rExs.length * 10;
        rExs.forEach(ex => {
          const m = (ex.muscle_group || '').toLowerCase();
          const n = (ex.name || '').toLowerCase();
          if (m.includes('pecho') || m.includes('tricep') || n.includes('banca') || n.includes('press') || n.includes('cable')) {
            score += 15;
          }
          if (ex.weight && ex.weight > 0) score += 5;
        });
        return { routine, score, exercises: rExs };
      });

      scoredChest.sort((a, b) => b.score - a.score);

      const duplicatesChest = scoredChest.slice(1);
      const now = new Date().toISOString();

      duplicatesChest.forEach(async ({ routine, exercises: rExs }) => {
        await db.routines.update(routine.id, {
          deleted: 1,
          synced: 0,
          updated_at: now
        });
        for (const ex of rExs) {
          await db.exercises.update(ex.id, {
            deleted: 1,
            synced: 0,
            updated_at: now
          });
        }
      });

      if (isOnline) triggerSync();
    }

    // 3. Limpieza de rutinas duplicadas de Core y Hombros (si aplica)
    const coreHombroNames = [
      'Core y Hombros: Fuerza & Estabilidad',
      'Core y Hombros: Hipertrofia 3D & Antirrotación',
      'Core y Hombros: Definición & Tensión Continua'
    ];
    for (const rName of coreHombroNames) {
      const matchingRoutines = routines.filter(r => r.name.toLowerCase().trim() === rName.toLowerCase().trim() && r.deleted === 0);
      if (matchingRoutines.length > 1) {
        const scored = matchingRoutines.map(routine => {
          const rExs = exercises.filter(ex => ex.routine_id === routine.id && ex.deleted === 0);
          const score = (routine.description?.length || 0) + rExs.length * 10;
          return { routine, score, exercises: rExs };
        }).sort((a, b) => b.score - a.score);

        const duplicates = scored.slice(1);
        const now = new Date().toISOString();
        duplicates.forEach(async ({ routine, exercises: rExs }) => {
          await db.routines.update(routine.id, { deleted: 1, synced: 0, updated_at: now });
          for (const ex of rExs) {
            await db.exercises.update(ex.id, { deleted: 1, synced: 0, updated_at: now });
          }
        });
        if (isOnline) triggerSync();
      }
    }
  }, [currentUserId, routines, exercises, isOnline, triggerSync]);

  // --- CRUD ACCIONES ---
  const handleOpenCreateRoutine = () => {
    setActiveRoutine(null);
    setRoutineName('');
    setRoutineDescription('');
    setRoutineExercises([]);
    setView('edit_routine');
  };

  const handleOpenEditRoutine = (routine: LocalRoutine) => {
    setActiveRoutine(routine);
    setRoutineName(routine.name);
    setRoutineDescription(routine.description);
    
    // Filtrar los ejercicios de esta rutina que no estén borrados y ordenarlos por posición
    const existing = sortExercises((exercises || []).filter(ex => ex.routine_id === routine.id && ex.deleted === 0));
    setRoutineExercises(existing);
    setView('edit_routine');
  };

  const handleAddExerciseRow = () => {
    setRoutineExercises([
      ...routineExercises,
      {
        id: generateUUID(),
        name: '',
        muscle_group: 'Pecho',
        series: 3,
        reps: 10,
        weight: 0
      }
    ]);
  };

  const handleRemoveExerciseRow = (index: number) => {
    const copy = [...routineExercises];
    copy.splice(index, 1);
    setRoutineExercises(copy);
  };

  const handleMoveEditExercise = (index: number, direction: 'up' | 'down') => {
    if (direction === 'up' && index === 0) return;
    if (direction === 'down' && index === routineExercises.length - 1) return;
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    const copy = [...routineExercises];
    const temp = copy[index];
    copy[index] = copy[targetIndex];
    copy[targetIndex] = temp;
    setRoutineExercises(copy);
  };

  const handleExerciseChange = (index: number, field: string, value: any) => {
    const copy = [...routineExercises];
    copy[index] = { ...copy[index], [field]: value };
    setRoutineExercises(copy);
  };

  const handleSaveRoutine = async () => {
    if (!routineName.trim()) {
      alert('Por favor introduce un nombre para la rutina');
      return;
    }

    const now = new Date().toISOString();
    const routineId = activeRoutine ? activeRoutine.id : generateUUID();

    const routineData: LocalRoutine = {
      id: routineId,
      user_id: currentUserId,
      name: routineName,
      description: routineDescription,
      deleted: 0,
      created_at: activeRoutine ? activeRoutine.created_at : now,
      updated_at: now,
      synced: 0
    };

    // Guardar o actualizar rutina
    await db.routines.put(routineData);

    // Obtener los ejercicios antiguos de IndexedDB para esta rutina
    const oldExercises = await db.exercises.where('routine_id').equals(routineId).toArray();

    // Marcar como borrados los ejercicios que ya no están en la lista actual
    for (const oldEx of oldExercises) {
      if (isCardioExercise(oldEx)) continue;
      const stillExists = routineExercises.some(ex => ex.id === oldEx.id);
      if (!stillExists) {
        await db.exercises.update(oldEx.id, {
          deleted: 1,
          synced: 0,
          updated_at: now
        });
      }
    }

    // Guardar / actualizar los ejercicios de la lista actual en su nuevo orden
    for (let i = 0; i < routineExercises.length; i++) {
      const ex = routineExercises[i];
      if (!ex.name?.trim()) continue;

      const exData: LocalExercise = {
        id: ex.id || generateUUID(),
        routine_id: routineId,
        name: ex.name,
        muscle_group: ex.muscle_group || 'Pecho',
        series: Number(ex.series) || 3,
        reps: Number(ex.reps) || 10,
        weight: Number(ex.weight) || 0,
        order_index: i,
        deleted: 0,
        created_at: ex.created_at || now,
        updated_at: now,
        synced: 0,
        image_data: ex.image_data
      };
      await db.exercises.put(exData);
    }

    setView('dashboard');
    if (isOnline) {
      triggerSync();
    }
  };

  const handleDeleteRoutine = async (routineId: string) => {
    if (!confirm('¿Seguro que deseas eliminar esta rutina?')) return;
    const now = new Date().toISOString();
    
    // Soft delete de la rutina
    await db.routines.update(routineId, {
      deleted: 1,
      synced: 0,
      updated_at: now
    });

    // Soft delete de sus ejercicios
    const rExercises = await db.exercises.where('routine_id').equals(routineId).toArray();
    for (const ex of rExercises) {
      await db.exercises.update(ex.id, {
        deleted: 1,
        synced: 0,
        updated_at: now
      });
    }

    if (isOnline) {
      triggerSync();
    }
  };

  // --- ENTRENAMIENTO ACTIVO ---
  const handleStartWorkout = async (routine: LocalRoutine) => {
    if (workoutRoutine && workoutRoutine.id !== routine.id) {
      if (!confirm(`Tienes un entrenamiento en curso ("${workoutRoutine.name}"). ¿Deseas descartarlo e iniciar "${routine.name}"?`)) {
        return;
      }
    }
    setWorkoutRoutine(routine);
    setCardioDone(false);
    const rExercises = sortExercises((exercises || []).filter(ex => ex.routine_id === routine.id && ex.deleted === 0));
    
    // Inicializar la estructura del registro de series
    const initialSession: typeof workoutSessionLogs = {};
    
    for (const ex of rExercises) {
      // Buscar el último log de este ejercicio en IndexedDB
      const logs = await db.workout_logs
        .where('exercise_id')
        .equals(ex.id)
        .toArray();
      
      const activeLogs = logs.filter(l => l.deleted === 0);
      
      let defaultWeight = ex.weight;
      let defaultReps = ex.reps;
      
      if (activeLogs.length > 0) {
        // Ordenar por fecha descendente (más reciente primero)
        activeLogs.sort((a, b) => new Date(b.logged_at).getTime() - new Date(a.logged_at).getTime());
        defaultWeight = activeLogs[0].weight_lifted;
        defaultReps = activeLogs[0].reps_done;
      }

      initialSession[ex.id] = Array.from({ length: ex.series }).map(() => ({
        seriesIndex: 0,
        weight: defaultWeight,
        reps: defaultReps,
        completed: false
      }));
    }
    
    setWorkoutSessionLogs(initialSession);
    setWorkoutExercises(rExercises);
    if (rExercises.length > 0) {
      setActiveWorkoutExerciseId(rExercises[0].id);
    }
    setPreviewExerciseImage(null);
    setView('workout');
  };

  const handleToggleWorkoutSeries = async (exerciseId: string, seriesIndex: number) => {
    const copy = { ...workoutSessionLogs };
    const list = copy[exerciseId] ? [...copy[exerciseId]] : [];
    if (!list[seriesIndex]) return;

    const series = { ...list[seriesIndex] };
    const willBeCompleted = !series.completed;
    series.completed = willBeCompleted;

    const now = new Date().toISOString();

    if (willBeCompleted) {
      // Asignar logId y timestamp si no existen
      const logId = series.logId || generateUUID();
      const loggedAt = series.loggedAt || now;
      series.logId = logId;
      series.loggedAt = loggedAt;

      // Registrar inmediatamente el avance de la serie en la base de datos (db.workout_logs)
      const logData: LocalWorkoutLog = {
        id: logId,
        exercise_id: exerciseId,
        weight_lifted: Number(series.weight) || 0,
        reps_done: Number(series.reps) || 0,
        logged_at: loggedAt,
        deleted: 0,
        created_at: now,
        updated_at: now,
        synced: 0
      };
      await db.workout_logs.put(logData);

      // Progresión de carga: actualizar peso y reps sugeridas en el ejercicio para futuras sesiones
      if (Number(series.weight) > 0) {
        await db.exercises.update(exerciseId, {
          weight: Number(series.weight),
          reps: Number(series.reps),
          updated_at: now,
          synced: 0
        });
      }

      // Sincronización en segundo plano con Supabase si estamos online
      if (isOnline) {
        triggerSync();
      }
    } else {
      // Si el usuario desmarca la serie, marcar como borrado en db.workout_logs
      if (series.logId) {
        await db.workout_logs.update(series.logId, {
          deleted: 1,
          updated_at: now,
          synced: 0
        });
        if (isOnline) {
          triggerSync();
        }
      }
    }

    list[seriesIndex] = series;
    copy[exerciseId] = list;
    setWorkoutSessionLogs(copy);

    // Auto-avance inteligente: Si con esta serie se completaron TODAS las series de este ejercicio,
    // avanzar automáticamente al siguiente ejercicio pendiente de la rutina
    if (willBeCompleted) {
      const isExerciseFinished = list.length > 0 && list.every(s => s.completed);
      if (isExerciseFinished) {
        const curIdx = workoutExercises.findIndex(e => e.id === exerciseId);
        // Buscar el siguiente ejercicio en la rutina que aún tenga series incompletas
        const nextIncomplete = workoutExercises.slice(curIdx + 1).find(e => {
          const sList = copy[e.id] || [];
          return sList.length === 0 || sList.some(s => !s.completed);
        }) || workoutExercises.slice(0, curIdx).find(e => {
          const sList = copy[e.id] || [];
          return sList.length === 0 || sList.some(s => !s.completed);
        });

        if (nextIncomplete) {
          setActiveWorkoutExerciseId(nextIncomplete.id);
        }
      }
    }
  };

  const handleWorkoutValueChange = async (exerciseId: string, seriesIndex: number, field: 'weight' | 'reps', value: any) => {
    const copy = { ...workoutSessionLogs };
    const list = copy[exerciseId] ? [...copy[exerciseId]] : [];
    if (!list[seriesIndex]) return;

    const series = { ...list[seriesIndex] };
    series[field] = value;
    list[seriesIndex] = series;
    copy[exerciseId] = list;
    setWorkoutSessionLogs(copy);

    // Si la serie ya estaba completada y registrada en BD, actualizar el log inmediatamente
    if (series.completed && series.logId) {
      const now = new Date().toISOString();
      const numVal = field === 'weight' ? (parseFloat(value) || 0) : (parseInt(value) || 0);
      await db.workout_logs.update(series.logId, {
        [field === 'weight' ? 'weight_lifted' : 'reps_done']: numVal,
        updated_at: now,
        synced: 0
      });
      if (isOnline) {
        triggerSync();
      }
    }
  };

  const handlePropagateSeriesValue = (exerciseId: string, fromSeriesIndex: number, field: 'weight' | 'reps', value: number) => {
    const copy = { ...workoutSessionLogs };
    const list = copy[exerciseId] ? [...copy[exerciseId]] : [];
    if (!list) return;

    for (let i = fromSeriesIndex + 1; i < list.length; i++) {
      if (!list[i].completed) {
        list[i] = { ...list[i], [field]: value };
      }
    }
    copy[exerciseId] = list;
    setWorkoutSessionLogs(copy);
  };

  const handleFinishWorkout = async () => {
    if (!workoutRoutine) return;
    const now = new Date().toISOString();

    let logsAdded = 0;

    // Asegurar que todas las series completadas estén en db.workout_logs y actualizar peso de ejercicio
    for (const exerciseId of Object.keys(workoutSessionLogs)) {
      const seriesList = workoutSessionLogs[exerciseId];
      let maxWeightUsed = 0;
      let targetReps = 10;
      let targetSeries = seriesList.length;

      const completedSeries = seriesList.filter(s => s.completed);
      
      for (const s of completedSeries) {
        const logId = s.logId || generateUUID();
        const logData: LocalWorkoutLog = {
          id: logId,
          exercise_id: exerciseId,
          weight_lifted: Number(s.weight) || 0,
          reps_done: Number(s.reps) || 0,
          logged_at: s.loggedAt || now,
          deleted: 0,
          created_at: now,
          updated_at: now,
          synced: 0
        };
        await db.workout_logs.put(logData);
        logsAdded++;

        if (s.weight > maxWeightUsed) {
          maxWeightUsed = s.weight;
          targetReps = s.reps;
        }
      }

      // Progresar la carga: Guardar peso/reps por defecto actualizado para las siguientes sesiones
      let weightToSave = maxWeightUsed;
      let repsToSave = targetReps;

      if (weightToSave <= 0 && seriesList.length > 0) {
        weightToSave = seriesList[seriesList.length - 1].weight || seriesList[0].weight;
        repsToSave = seriesList[seriesList.length - 1].reps || seriesList[0].reps;
      }

      if (weightToSave > 0) {
        await db.exercises.update(exerciseId, {
          weight: weightToSave,
          reps: repsToSave,
          series: targetSeries,
          updated_at: now,
          synced: 0
        });
      }
    }

    // Registrar el cardio final como log (minutos en reps_done) en un ejercicio oculto de la rutina
    if (cardioDone) {
      const existingCardio = await db.exercises
        .where('routine_id').equals(workoutRoutine.id)
        .and(e => e.deleted === 0 && isCardioExercise(e))
        .first();
      let cardioExerciseId = existingCardio?.id;
      if (!cardioExerciseId) {
        cardioExerciseId = generateUUID();
        await db.exercises.put({
          id: cardioExerciseId,
          routine_id: workoutRoutine.id,
          name: 'Cardio',
          muscle_group: CARDIO_MUSCLE_GROUP,
          series: 1,
          reps: CARDIO_MINUTES,
          weight: 0,
          order_index: 9999,
          deleted: 0,
          created_at: now,
          updated_at: now,
          synced: 0
        });
      }
      await db.workout_logs.put({
        id: generateUUID(),
        exercise_id: cardioExerciseId,
        weight_lifted: 0,
        reps_done: CARDIO_MINUTES,
        logged_at: now,
        deleted: 0,
        created_at: now,
        updated_at: now,
        synced: 0
      });
      logsAdded++;
    }

    if (logsAdded === 0) {
      alert('Registra al menos una serie completada (o el cardio) para guardar el entrenamiento.');
      return;
    }

    localStorage.removeItem(ACTIVE_WORKOUT_STORAGE_KEY);
    setWorkoutRoutine(null);
    setWorkoutSessionLogs({});
    setWorkoutExercises([]);
    setCardioDone(false);
    setActiveWorkoutExerciseId(null);
    setPreviewExerciseImage(null);
    setView('dashboard');
    if (isOnline) {
      triggerSync();
    }
  };

  // Función para salir o cancelar el entrenamiento activo de forma segura
  const handleExitWorkout = () => {
    const allSeries = Object.values(workoutSessionLogs).flat();
    const hasCompleted = allSeries.some(s => s.completed);
    if (hasCompleted) {
      if (confirm('¿Deseas salir del entrenamiento actual?\n\nLas series que ya completaste quedarán guardadas en tu historial.')) {
        localStorage.removeItem(ACTIVE_WORKOUT_STORAGE_KEY);
        setWorkoutRoutine(null);
        setWorkoutSessionLogs({});
        setWorkoutExercises([]);
        setActiveWorkoutExerciseId(null);
        setPreviewExerciseImage(null);
        setView('dashboard');
        if (isOnline) triggerSync();
      }
    } else {
      if (confirm('¿Deseas cancelar el entrenamiento actual?')) {
        localStorage.removeItem(ACTIVE_WORKOUT_STORAGE_KEY);
        setWorkoutRoutine(null);
        setWorkoutSessionLogs({});
        setWorkoutExercises([]);
        setActiveWorkoutExerciseId(null);
        setPreviewExerciseImage(null);
        setView('dashboard');
      }
    }
  };

  if (isRecoveringPassword) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center p-6 text-slate-100 selection:bg-emerald-500/30 font-sans">
        <div className="w-full max-w-sm glass-card rounded-3xl border border-slate-900 p-6 space-y-6 relative overflow-hidden">
          {isLoading && (
            <div className="absolute inset-0 bg-slate-950/95 z-50 flex flex-col items-center justify-center space-y-4 transition-all">
              <div className="w-20 h-20 rounded-full border border-emerald-500/20 flex items-center justify-center relative animate-pulse">
                <div className="absolute inset-0 rounded-full border-2 border-emerald-500 border-t-transparent animate-spin"></div>
                <Dumbbell className="w-10 h-10 text-emerald-400 animate-bounce" />
              </div>
              <div className="text-center">
                <p className="text-sm font-bold text-white tracking-wide animate-pulse">Procesando...</p>
              </div>
            </div>
          )}

          <div className="text-center space-y-2">
            <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center mx-auto shadow-lg shadow-emerald-500/5">
              <Dumbbell className="w-6 h-6 text-emerald-400" />
            </div>
            <h1 className="text-xl font-black text-white tracking-tight leading-none">Gymstructor</h1>
            <p className="text-xs text-slate-400">Restablecer tu contraseña</p>
          </div>

          <div className="space-y-4">
            <div className="text-center">
              <p className="text-sm font-bold text-white">Elige tu nueva contraseña</p>
              <p className="text-[10px] text-slate-400 mt-1">Escribe tu nueva contraseña de al menos 6 caracteres</p>
            </div>

            <div className="space-y-3">
              <input
                type="password"
                placeholder="Nueva contraseña"
                value={newPasswordInput}
                onChange={e => setNewPasswordInput(e.target.value)}
                className="w-full bg-slate-900 border border-slate-800 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-emerald-500/50"
              />
              <input
                type="password"
                placeholder="Confirmar nueva contraseña"
                value={confirmNewPasswordInput}
                onChange={e => setConfirmNewPasswordInput(e.target.value)}
                className="w-full bg-slate-900 border border-slate-800 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-emerald-500/50"
              />
            </div>

            {authError && <p className="text-[11px] text-rose-400 text-center font-medium leading-tight">{authError}</p>}

            <button
              onClick={() => handleUpdatePassword(true)}
              className="w-full bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold py-2.5 px-4 rounded-xl flex items-center justify-center gap-1.5 transition-all shadow-md shadow-emerald-500/10 cursor-pointer text-xs"
            >
              Restablecer Contraseña
            </button>

            <div className="text-center pt-2">
              <button
                onClick={() => {
                  setIsRecoveringPassword(false);
                  setAuthMode('login');
                  setAuthError(null);
                }}
                className="text-xs text-slate-400 hover:underline cursor-pointer"
              >
                Volver al inicio
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center p-6 text-slate-100 selection:bg-emerald-500/30 font-sans">
        <div className="w-full max-w-sm glass-card rounded-3xl border border-slate-900 p-6 space-y-6 relative overflow-hidden">
          
          {isLoading && (
            <div className="absolute inset-0 bg-slate-950/95 z-50 flex flex-col items-center justify-center space-y-4 transition-all">
              <div className="w-20 h-20 rounded-full border border-emerald-500/20 flex items-center justify-center relative animate-pulse">
                <div className="absolute inset-0 rounded-full border-2 border-emerald-500 border-t-transparent animate-spin"></div>
                <Dumbbell className="w-10 h-10 text-emerald-400 animate-bounce" />
              </div>
              <div className="text-center">
                <p className="text-sm font-bold text-white tracking-wide animate-pulse">Cargando...</p>
              </div>
            </div>
          )}

          <div className="text-center space-y-2">
            <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center mx-auto shadow-lg shadow-emerald-500/5">
              <Dumbbell className="w-6 h-6 text-emerald-400" />
            </div>
            <h1 className="text-xl font-black text-white tracking-tight leading-none">Gymstructor</h1>
            <p className="text-xs text-slate-400">Tu compañero offline-first de gimnasio</p>
          </div>

          {authMode === 'login' ? (
            // PANTALLA DE INICIAR SESIÓN
            <div className="space-y-4">
              <div className="text-center">
                <p className="text-sm font-bold text-white">Inicia sesión en tu cuenta</p>
                <p className="text-[10px] text-slate-400 mt-1">Introduce tus credenciales para sincronizar tus rutinas</p>
              </div>

              <div className="space-y-3">
                <input
                  type="email"
                  placeholder="Correo electrónico"
                  value={emailInput}
                  onChange={e => setEmailInput(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-800 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-emerald-500/50"
                />
                <input
                  type="password"
                  placeholder="Contraseña"
                  value={passwordInput}
                  onChange={e => setPasswordInput(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-800 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-emerald-500/50"
                />
              </div>

              {authError && <p className="text-[11px] text-rose-400 text-center font-medium leading-tight">{authError}</p>}

              <button
                onClick={handleSignIn}
                className="w-full bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold py-2.5 px-4 rounded-xl flex items-center justify-center gap-1.5 transition-all shadow-md shadow-emerald-500/10 cursor-pointer text-xs"
              >
                <Lock className="w-4 h-4" /> Iniciar Sesión
              </button>

              <div className="text-center pt-2 flex flex-col gap-2">
                <button
                  onClick={() => {
                    setAuthMode('signup');
                    setAuthError(null);
                  }}
                  className="text-xs text-emerald-400 hover:underline cursor-pointer"
                >
                  ¿No tienes una cuenta? Regístrate
                </button>
                <button
                  onClick={() => {
                    setAuthMode('forgot_password');
                    setAuthError(null);
                    setPasswordResetEmailSent(false);
                  }}
                  className="text-[11px] text-slate-400 hover:text-slate-350 hover:underline cursor-pointer"
                >
                  ¿Olvidaste tu contraseña?
                </button>
              </div>
            </div>
          ) : authMode === 'forgot_password' ? (
            // PANTALLA DE OLVIDÉ MI CONTRASEÑA
            <div className="space-y-4">
              <div className="text-center">
                <p className="text-sm font-bold text-white">Recuperar Contraseña</p>
                <p className="text-[10px] text-slate-400 mt-1">Te enviaremos un enlace a tu correo para restablecerla</p>
              </div>

              <div className="space-y-3">
                <input
                  type="email"
                  placeholder="Correo electrónico"
                  value={emailInput}
                  onChange={e => setEmailInput(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-800 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-emerald-500/50"
                />
              </div>

              {passwordResetEmailSent && (
                <div className="p-3 bg-emerald-950/30 border border-emerald-500/20 rounded-xl text-center text-emerald-400 text-[11px] font-medium leading-tight">
                  ¡Enlace enviado! Revisa la bandeja de entrada de tu correo electrónico.
                </div>
              )}

              {authError && <p className="text-[11px] text-rose-450 text-center font-medium leading-tight">{authError}</p>}

              <button
                onClick={handleForgotPassword}
                className="w-full bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold py-2.5 px-4 rounded-xl flex items-center justify-center gap-1.5 transition-all shadow-md shadow-emerald-500/10 cursor-pointer text-xs"
              >
                Enviar enlace de recuperación
              </button>

              <div className="text-center pt-2">
                <button
                  onClick={() => {
                    setAuthMode('login');
                    setAuthError(null);
                  }}
                  className="text-xs text-emerald-400 hover:underline cursor-pointer"
                >
                  Volver a Iniciar Sesión
                </button>
              </div>
            </div>
          ) : (
            // PANTALLA DE REGISTRO
            <div className="space-y-4">
              <div className="text-center">
                <p className="text-sm font-bold text-white">Crea tu cuenta de Atleta</p>
                <p className="text-[10px] text-slate-400 mt-1">Regístrate para mantener tu historial a salvo en la nube</p>
              </div>

              <div className="space-y-3">
                <input
                  type="text"
                  placeholder="Tu Nombre"
                  value={nameInput}
                  onChange={e => setNameInput(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-800 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-emerald-500/50"
                />
                <input
                  type="email"
                  placeholder="Correo electrónico"
                  value={emailInput}
                  onChange={e => setEmailInput(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-800 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-emerald-500/50"
                />
                <input
                  type="password"
                  placeholder="Contraseña"
                  value={passwordInput}
                  onChange={e => setPasswordInput(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-800 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-emerald-500/50"
                />
              </div>

              {authError && <p className="text-[11px] text-rose-450 text-center font-medium leading-tight">{authError}</p>}

              <button
                onClick={handleSignUp}
                className="w-full bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold py-2.5 px-4 rounded-xl flex items-center justify-center gap-1.5 transition-all shadow-md shadow-emerald-500/10 cursor-pointer text-xs"
              >
                <User className="w-4 h-4" /> Registrarse
              </button>

              <div className="text-center pt-2">
                <button
                  onClick={() => {
                    setAuthMode('login');
                    setAuthError(null);
                  }}
                  className="text-xs text-emerald-400 hover:underline cursor-pointer"
                >
                  ¿Ya tienes cuenta? Inicia Sesión
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  // Métricas rápidas del entrenamiento activo si está en curso
  const activeWorkoutAllSeries = workoutRoutine ? Object.values(workoutSessionLogs).flat() : [];
  const activeWorkoutCompletedCount = activeWorkoutAllSeries.filter(s => s.completed).length;
  const activeWorkoutTotalCount = activeWorkoutAllSeries.length;
  const activeWorkoutPct = activeWorkoutTotalCount > 0 ? Math.round((activeWorkoutCompletedCount / activeWorkoutTotalCount) * 100) : 0;

  return (
    <div className="flex flex-col min-h-screen pb-16 md:pb-8 bg-slate-950">
      {/* HEADER / BARRA DE CONEXIÓN */}
      <header 
        className="sticky top-0 z-40 bg-slate-950/95 backdrop-blur-md border-b border-slate-900 px-4 py-2.5 sm:py-3 transition-all relative shadow-sm"
        style={{ paddingTop: 'max(0.75rem, env(safe-area-inset-top))' }}
      >
        {view === 'workout' && workoutRoutine ? (
          /* Cabecera Adaptativa para Modo Entrenamiento Activo */
          <div className="flex items-center justify-between w-full gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                type="button"
                onClick={() => setView('dashboard')}
                className="p-1.5 sm:p-2 rounded-xl bg-slate-900 border border-slate-800 text-slate-400 hover:text-white transition-colors cursor-pointer shrink-0"
                title="Pausar y volver al menú principal"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="flex h-2 w-2 relative shrink-0">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                  </span>
                  <h2 className="text-sm sm:text-base font-extrabold text-white truncate m-0 leading-tight">
                    {workoutRoutine.name}
                  </h2>
                </div>
                <div className="flex items-center gap-2 mt-0.5">
                  <span className="text-[10px] text-emerald-400 font-bold">
                    {activeWorkoutCompletedCount} de {activeWorkoutTotalCount} series ({activeWorkoutPct}%)
                  </span>
                  <span className="text-[9px] text-slate-500 font-medium hidden xs:inline">
                    {isOnline ? '• Offline-Ready' : '• Offline'}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setView('dashboard')}
                className="text-xs bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-800 px-2.5 sm:px-3 py-1.5 rounded-xl transition-all cursor-pointer font-semibold"
                title="Pausar temporalmente"
              >
                Pausar
              </button>
              <button
                type="button"
                onClick={handleExitWorkout}
                className="text-xs bg-rose-950/30 hover:bg-rose-900/30 text-rose-400 border border-rose-500/20 px-2.5 sm:px-3 py-1.5 rounded-xl transition-all cursor-pointer font-semibold"
                title="Salir del entrenamiento"
              >
                Salir
              </button>
            </div>
          </div>
        ) : view === 'edit_routine' ? (
          /* Cabecera Adaptativa para Crear / Editar Rutina */
          <div className="flex items-center justify-between w-full">
            <div className="flex items-center gap-2.5">
              <button 
                onClick={() => setView('dashboard')} 
                className="p-1.5 sm:p-2 rounded-xl bg-slate-900 border border-slate-800 text-slate-400 hover:text-white transition-colors cursor-pointer"
                title="Volver"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
              <div>
                <h2 className="text-sm sm:text-base font-bold text-white m-0 leading-tight">
                  {activeRoutine ? 'Editar Rutina' : 'Crear Rutina'}
                </h2>
                <span className="text-[10px] text-slate-400">Personaliza tus ejercicios y series</span>
              </div>
            </div>
            <button
              onClick={handleSaveRoutine}
              className="bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold px-3 py-1.5 rounded-xl text-xs flex items-center gap-1.5 cursor-pointer shadow-md shadow-emerald-500/10 transition-all"
            >
              <Save className="w-3.5 h-3.5" /> Guardar
            </button>
          </div>
        ) : (
          /* Cabecera Estándar de la Aplicación */
          <>
            <div className="flex items-center gap-2">
              <div className="w-9 h-9 rounded-xl bg-emerald-500/10 flex items-center justify-center border border-emerald-500/20">
                <Dumbbell className="w-5 h-5 text-emerald-400" />
              </div>
              <div>
                <h1 className="text-lg font-bold tracking-tight text-white m-0 leading-none">Gymstructor</h1>
                <span className="text-[10px] text-slate-400 font-medium tracking-wider uppercase">Offline-First App</span>
              </div>
            </div>

            {/* Navegación Desktop */}
            {(view === 'dashboard' || view === 'progress' || view === 'nutrition' || view === 'history' || view === 'community') && (
              <nav className="hidden md:flex items-center gap-1 bg-slate-900/90 border border-slate-800 p-1 rounded-xl">
                <button
                  onClick={() => setView('dashboard')}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    view === 'dashboard'
                      ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 shadow-sm'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <Dumbbell className="w-4 h-4" /> Rutinas
                </button>
                <button
                  onClick={() => setView('progress')}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    view === 'progress'
                      ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 shadow-sm'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <TrendingUp className="w-4 h-4" /> Progreso
                </button>
                <button
                  onClick={() => setView('nutrition')}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    view === 'nutrition'
                      ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 shadow-sm'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <Utensils className="w-4 h-4" /> Nutrición
                </button>
                <button
                  onClick={() => setView('community')}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    view === 'community'
                      ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 shadow-sm'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <Sparkles className="w-4 h-4" /> Comunidad
                </button>
                <button
                  onClick={() => setView('history')}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    view === 'history'
                      ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 shadow-sm'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <Calendar className="w-4 h-4" /> Historial
                </button>
                {workoutRoutine && (
                  <button
                    onClick={() => setView('workout')}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 hover:bg-emerald-500/30 animate-pulse shadow-sm"
                  >
                    <TrendingUp className="w-4 h-4" /> En Curso
                  </button>
                )}
              </nav>
            )}

            {/* Estatus e Interacción de Sincronización */}
            <div className="flex items-center gap-2">
              {/* Conexión */}
              <div className={`flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium border ${
                isOnline 
                  ? 'bg-emerald-950/30 text-emerald-400 border-emerald-500/20' 
                  : 'bg-rose-950/30 text-rose-400 border-rose-500/20'
              }`}>
                {isOnline ? <Cloud className="w-3.5 h-3.5" /> : <CloudOff className="w-3.5 h-3.5" />}
                <span className="hidden sm:inline">{isOnline ? 'Online' : 'Offline'}</span>
              </div>

              {/* Sincronización */}
              <button
                onClick={() => triggerSync(true)}
                disabled={!isOnline}
                className={`flex items-center gap-1.5 px-3 py-1 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                  pendingCount > 0
                    ? 'bg-amber-500 text-slate-950 border-amber-400 hover:bg-amber-400 shadow-lg shadow-amber-500/20'
                    : 'bg-slate-900 text-slate-300 border-slate-800 hover:bg-slate-800 disabled:opacity-50'
                }`}
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
                <span>Sincronizar</span>
                {pendingCount > 0 && (
                  <span className="bg-slate-950 text-white rounded-full px-1.5 py-0.5 text-[9px] font-bold">
                    {pendingCount}
                  </span>
                )}
              </button>

              {/* Avatar estilo Netflix */}
              <button
                onClick={() => setShowProfileModal(true)}
                className="flex items-center justify-center w-9 h-9 rounded-lg bg-gradient-to-tr from-emerald-600 to-emerald-400 text-slate-950 hover:scale-105 transition-all shadow-md shadow-emerald-500/10 cursor-pointer overflow-hidden relative group border border-emerald-500/20"
                title="Ver Perfil"
              >
                {/* Ojos y sonrisa estilo Netflix */}
                <svg viewBox="0 0 32 32" className="w-6 h-6 fill-slate-950 opacity-90">
                  <circle cx="10" cy="11" r="2.5" />
                  <circle cx="22" cy="11" r="2.5" />
                  <path d="M 6 18 C 6 18, 9 24, 16 24 C 23 24, 26 18, 26 18" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" fill="none" />
                </svg>
              </button>
            </div>
          </>
        )}

        {/* Barra de progreso de series del entrenamiento activo */}
        {view === 'workout' && workoutRoutine && (
          <div className="absolute bottom-0 left-0 right-0 h-[2px] bg-slate-900/80 overflow-hidden">
            <div 
              className="h-full bg-emerald-400 transition-all duration-300 shadow-[0_0_8px_rgba(52,211,153,0.7)]"
              style={{ width: `${activeWorkoutPct}%` }}
            />
          </div>
        )}
      </header>

      {/* FEEDBACK DE ERROR DE SYNC */}
      {syncError && (
        <div className="mx-4 mt-3 p-3 bg-rose-950/40 border border-rose-500/20 rounded-2xl flex items-start gap-2 text-rose-300 text-xs">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold">Error al sincronizar con Supabase:</p>
            <p className="opacity-90">{syncError}</p>
          </div>
        </div>
      )}

      {/* CUERPO PRINCIPAL */}
      <main className={`flex-1 px-4 py-6 mx-auto w-full transition-all duration-300 ${
        view === 'workout'
          ? 'max-w-5xl sm:px-6 lg:px-8'
          : view === 'edit_routine'
          ? 'max-w-4xl sm:px-6 lg:px-8'
          : 'max-w-[1750px] sm:px-6 lg:px-8 xl:px-10'
      }`}>

        {/* Banner de Entrenamiento Activo (si se navegó a otra vista) */}
        {workoutRoutine && view !== 'workout' && (
          <div className="mb-6 bg-gradient-to-r from-emerald-950/80 via-slate-900 to-slate-900 border border-emerald-500/40 rounded-3xl p-4 sm:p-5 shadow-2xl shadow-emerald-500/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4 animate-fade-in relative overflow-hidden">
            <div className="absolute right-0 top-0 w-96 h-full bg-gradient-to-l from-emerald-500/5 to-transparent pointer-events-none"></div>

            <div className="flex items-center gap-3.5 min-w-0 relative z-10">
              <div className="w-12 h-12 rounded-2xl bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center shrink-0 shadow-lg shadow-emerald-500/10">
                <TrendingUp className="w-6 h-6 text-emerald-400 animate-pulse" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-black uppercase tracking-wider text-emerald-300 bg-emerald-500/20 px-2.5 py-0.5 rounded-md border border-emerald-500/30">
                    Entrenamiento Activo
                  </span>
                  <span className="text-xs text-slate-300 font-semibold">
                    {activeWorkoutCompletedCount} de {activeWorkoutTotalCount} series completadas ({activeWorkoutPct}%)
                  </span>
                </div>
                <h4 className="text-base sm:text-lg font-extrabold text-white truncate mt-1">
                  {workoutRoutine.name}
                </h4>
                {/* Barra de progreso rápida */}
                <div className="w-48 sm:w-64 h-1.5 bg-slate-800 rounded-full mt-2 overflow-hidden">
                  <div 
                    className="h-full bg-gradient-to-r from-emerald-500 to-teal-400 transition-all duration-300"
                    style={{ width: `${activeWorkoutPct}%` }}
                  ></div>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 relative z-10 shrink-0">
              <button
                onClick={() => setView('workout')}
                className="bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black px-4 py-2.5 rounded-xl text-xs sm:text-sm flex items-center gap-2 transition-all shadow-lg shadow-emerald-500/20 cursor-pointer hover:scale-[1.02]"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>Reanudar Entrenamiento</span>
              </button>
            </div>
          </div>
        )}

        {/* 1. DASHBOARD VIEW */}
        {view === 'dashboard' && (() => {
          // 1. Antigüedad y Perfil del Atleta (Regla del primer mes vs usuario experimentado)
          const profileCreatedAt = profile?.created_at ? new Date(profile.created_at).getTime() : 0;
          const accountAgeDays = profileCreatedAt > 0 
            ? Math.floor((Date.now() - profileCreatedAt) / (1000 * 60 * 60 * 24)) 
            : 0;
          // Usuario de más de 1 mes (>= 30 días) O usuario con rutinas ya establecidas (>= 2 rutinas)
          const isExperiencedUser = accountAgeDays >= 30 || (routines && routines.length >= 2);

          // 2. Contadores de rutinas por cada combinación muscular principal
          const countRoutinesForSplit = (splitKey: SplitType) => {
            return (routines || []).filter(r => {
              const rExs = (exercises || []).filter(e => e.routine_id === r.id && e.deleted === 0);
              return matchRoutineToSplit(r, rExs) === splitKey;
            }).length;
          };

          const piernaRoutinesCount = countRoutinesForSplit('pierna');
          const espaldaBicepsRoutinesCount = countRoutinesForSplit('espalda_biceps');
          const pechoTricepsRoutinesCount = countRoutinesForSplit('pecho_triceps');
          const coreHombrosRoutinesCount = countRoutinesForSplit('core_hombros');

          // 3. Análisis del historial semanal de entrenamientos para sugerir el grupo del día
          let lastPiernaTimestamp = 0;
          let lastEspaldaTimestamp = 0;
          let lastPechoTimestamp = 0;
          let lastCoreHombrosTimestamp = 0;
          let mostRecentWorkoutTimestamp = 0;
          let mostRecentWorkoutSplit: SplitType | null = null;

          (userWorkoutLogs || []).forEach(log => {
            const ex = (exercises || []).find(e => e.id === log.exercise_id);
            const routine = (routines || []).find(r => r.id === ex?.routine_id);
            if (!ex || !routine) return;

            const split = matchRoutineToSplit(routine, [ex]);
            const time = new Date(log.logged_at).getTime();
            if (!isNaN(time) && (split === 'pierna' || split === 'espalda_biceps' || split === 'pecho_triceps' || split === 'core_hombros')) {
              if (time > mostRecentWorkoutTimestamp) {
                mostRecentWorkoutTimestamp = time;
                mostRecentWorkoutSplit = split;
              }
              if (split === 'pierna' && time > lastPiernaTimestamp) lastPiernaTimestamp = time;
              if (split === 'espalda_biceps' && time > lastEspaldaTimestamp) lastEspaldaTimestamp = time;
              if (split === 'pecho_triceps' && time > lastPechoTimestamp) lastPechoTimestamp = time;
              if (split === 'core_hombros' && time > lastCoreHombrosTimestamp) lastCoreHombrosTimestamp = time;
            }
          });

          // 4. Determinación rotacional de qué grupo muscular toca hoy
          let suggestedSplitKey: SplitType = 'pierna';
          if (mostRecentWorkoutSplit === 'pecho_triceps') {
            suggestedSplitKey = 'espalda_biceps';
          } else if (mostRecentWorkoutSplit === 'espalda_biceps') {
            suggestedSplitKey = 'pierna';
          } else if (mostRecentWorkoutSplit === 'pierna') {
            suggestedSplitKey = 'core_hombros';
          } else if (mostRecentWorkoutSplit === 'core_hombros') {
            suggestedSplitKey = 'pecho_triceps';
          } else {
            // Si no hay entrenamientos previos registrados, arrancar con Pierna
            suggestedSplitKey = 'pierna';
          }

          const suggestedSplit = SPLIT_DEFINITIONS[suggestedSplitKey];
          const suggestedCount = suggestedSplitKey === 'pierna' 
            ? piernaRoutinesCount 
            : suggestedSplitKey === 'espalda_biceps' 
            ? espaldaBicepsRoutinesCount 
            : suggestedSplitKey === 'pecho_triceps'
            ? pechoTricepsRoutinesCount
            : coreHombrosRoutinesCount;

          // Generación del texto explicativo basado en descansos y semana
          const todayStr = new Date().toISOString().split('T')[0];
          const mostRecentDateStr = mostRecentWorkoutTimestamp > 0 
            ? new Date(mostRecentWorkoutTimestamp).toISOString().split('T')[0] 
            : '';
          const alreadyTrainedToday = mostRecentDateStr === todayStr && mostRecentWorkoutSplit !== null;

          let suggestedReason = '';
          const lastSplitKey = mostRecentWorkoutSplit as SplitType | null;
          if (alreadyTrainedToday && lastSplitKey && SPLIT_DEFINITIONS[lastSplitKey]) {
            const trainedDef = SPLIT_DEFINITIONS[lastSplitKey];
            suggestedReason = `¡Gran trabajo hoy! Ya registraste tu sesión de ${trainedDef.name}. Si vas a realizar una segunda sesión o deseas planear tu siguiente entrenamiento, por rotación corresponde: ${suggestedSplit.name}.`;
          } else if (mostRecentWorkoutTimestamp > 0 && lastSplitKey && SPLIT_DEFINITIONS[lastSplitKey]) {
            const prevDef = SPLIT_DEFINITIONS[lastSplitKey];
            const daysAgo = Math.floor((Date.now() - mostRecentWorkoutTimestamp) / (1000 * 60 * 60 * 24));
            const daysText = daysAgo === 0 ? 'ayer' : daysAgo === 1 ? 'hace 1 día' : `hace ${daysAgo} días`;
            suggestedReason = `Tu última sesión registrada fue ${prevDef.name} (${daysText}). Siguiendo tu rotación semanal balanceada, hoy te toca activar: ${suggestedSplit.name}.`;
          } else {
            suggestedReason = 'Te sugerimos arrancar con Pierna para comenzar tu ciclo semanal con el mayor estímulo metabólico y de fuerza muscular.';
          }

          const handleSelectSuggestedSplit = (filterKey: string) => {
            setRoutineMuscleFilter(filterKey);
            setRoutineSearchQuery('');
            setTimeout(() => {
              const el = document.getElementById('routines-list-section');
              if (el) {
                el.scrollIntoView({ behavior: 'smooth' });
              }
            }, 50);
          };

          // 5. Filtrado de rutinas por búsqueda y músculo seleccionado
          const filteredRoutines = (routines || []).filter(routine => {
            const rExercises = sortExercises((exercises || []).filter(ex => ex.routine_id === routine.id && ex.deleted === 0));
            const category = getRoutineCategory(routine, rExercises);
            const split = matchRoutineToSplit(routine, rExercises);

            // Filtro por Músculo / Categoría
            if (routineMuscleFilter !== 'Todas') {
              const filterLower = routineMuscleFilter.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
              
              const isMatchSplit = 
                (filterLower.includes('pierna') && split === 'pierna') ||
                ((filterLower.includes('espalda') || filterLower.includes('bicep')) && split === 'espalda_biceps') ||
                ((filterLower.includes('pecho') || filterLower.includes('tricep') || filterLower.includes('empuje')) && split === 'pecho_triceps') ||
                ((filterLower.includes('hombro') || filterLower.includes('core') || filterLower.includes('deltoid') || filterLower.includes('abdomen')) && split === 'core_hombros');

              const catLower = category.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
              const nameLower = routine.name.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
              const hasMuscleInExercises = rExercises.some(e => 
                (e.muscle_group || '').toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").includes(filterLower)
              );
              
              const matchesFilter = isMatchSplit || catLower.includes(filterLower) || nameLower.includes(filterLower) || hasMuscleInExercises;
              if (!matchesFilter) return false;
            }

            // Filtro por Búsqueda (nombre, descripción, o nombres de ejercicios)
            if (routineSearchQuery.trim()) {
              const query = routineSearchQuery.toLowerCase().trim();
              const matchesName = routine.name.toLowerCase().includes(query);
              const matchesDesc = (routine.description || '').toLowerCase().includes(query);
              const matchesEx = rExercises.some(e => e.name.toLowerCase().includes(query) || (e.muscle_group || '').toLowerCase().includes(query));
              if (!matchesName && !matchesDesc && !matchesEx) return false;
            }

            return true;
          });

          return (
            <div className="space-y-6">
              
              {/* MODO USUARIO EXPERIMENTADO (> 1 MES O RUTINAS ESTABLECIDAS): ASISTENTE INTELIGENTE DIARIO */}
              {isExperiencedUser ? (
                <div className="glass-card rounded-3xl p-6 sm:p-8 relative overflow-hidden border border-emerald-500/30 bg-gradient-to-br from-slate-900/95 via-slate-900/80 to-emerald-950/30 shadow-2xl">
                  <div className="absolute right-0 top-0 translate-x-12 -translate-y-12 w-96 h-96 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none"></div>

                  <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-6 relative z-10">
                    <div className="space-y-3.5 max-w-3xl">
                      {/* Badge Inteligente */}
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs font-bold tracking-wide">
                          <Zap className="w-3.5 h-3.5 text-emerald-400" />
                          <span>Asistente Diario de Entrenamiento</span>
                        </span>
                        <span className="text-[11px] text-slate-400 font-medium">
                          Basado en tu rotación y descansos musculares
                        </span>
                      </div>

                      {/* Propuesta del Día */}
                      <div>
                        <h2 className="text-2xl sm:text-3xl lg:text-4xl font-black text-white tracking-tight leading-tight">
                          ¡Hola, {profile?.name || 'Oscar'}!{' '}
                          <span className="text-emerald-400 block sm:inline">
                            Hoy toca {suggestedSplit.name}, ¿no?
                          </span>
                        </h2>
                        <p className="text-slate-300 text-xs sm:text-sm leading-relaxed mt-2 max-w-2xl">
                          {suggestedReason}
                        </p>
                      </div>

                      {/* Botón Principal Destacado */}
                      <div className="pt-2 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                        <button
                          onClick={() => handleSelectSuggestedSplit(suggestedSplit.filterKey)}
                          className="bg-gradient-to-r from-emerald-500 to-teal-400 hover:from-emerald-400 hover:to-teal-300 text-slate-950 font-black py-3.5 px-6 rounded-2xl flex items-center justify-center gap-2.5 transition-all shadow-xl shadow-emerald-500/25 cursor-pointer text-sm sm:text-base hover:scale-[1.02]"
                        >
                          <span className="text-xl">{suggestedSplit.icon}</span>
                          <span>Ver Rutinas de {suggestedSplit.name} ({suggestedCount})</span>
                          <ArrowRight className="w-4 h-4 ml-1 stroke-[3]" />
                        </button>
                        
                        <div className="text-xs text-slate-400 px-1 flex items-center gap-2">
                          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
                          <span>{suggestedCount} {suggestedCount === 1 ? 'rutina lista' : 'rutinas listas'}</span>
                        </div>
                      </div>
                    </div>

                    {/* Acciones Secundarias (Historial, Progreso, Crear Rutina) */}
                    <div className="flex flex-col gap-2.5 shrink-0 lg:w-64 pt-1">
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          onClick={() => setView('history')}
                          className="bg-slate-900/90 hover:bg-slate-800 border border-slate-800 hover:border-slate-700 text-slate-300 py-2.5 px-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer"
                        >
                          <Calendar className="w-4 h-4 text-emerald-400" /> Historial
                        </button>
                        <button
                          onClick={() => setView('progress')}
                          className="bg-slate-900/90 hover:bg-slate-800 border border-slate-800 hover:border-slate-700 text-slate-300 py-2.5 px-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer"
                        >
                          <TrendingUp className="w-4 h-4 text-emerald-400" /> Progreso
                        </button>
                      </div>

                      {/* Botón secundario discreto de Crear Rutina */}
                      <button
                        onClick={handleOpenCreateRoutine}
                        className="w-full bg-slate-900/80 hover:bg-slate-800 border border-slate-800 hover:border-emerald-500/30 text-slate-300 hover:text-emerald-300 py-2.5 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer"
                      >
                        <Plus className="w-4 h-4 text-emerald-400" /> Crear Nueva Rutina
                      </button>
                    </div>
                  </div>

                  {/* Selector "¿Prefieres hacer otro grupo muscular hoy?" */}
                  <div className="mt-7 pt-5 border-t border-slate-800/80">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
                      <p className="text-xs font-extrabold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
                        <span>¿Prefieres entrenar otro grupo muscular hoy?</span>
                      </p>
                      <span className="text-[11px] text-slate-400">Toca para filtrar tus rutinas:</span>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
                      {[
                        { key: 'pierna', name: 'Pierna', icon: '🦵', filterKey: 'Piernas', count: piernaRoutinesCount, sub: 'Cuádriceps, Isquios, Glúteos' },
                        { key: 'espalda_biceps', name: 'Espalda & Bíceps', icon: '⚡', filterKey: 'Espalda', count: espaldaBicepsRoutinesCount, sub: 'Tirón vertical y flexión' },
                        { key: 'pecho_triceps', name: 'Pecho & Tríceps', icon: '💪', filterKey: 'Pecho', count: pechoTricepsRoutinesCount, sub: 'Empuje plano y extensión' },
                        { key: 'core_hombros', name: 'Core & Hombros', icon: '🛡️', filterKey: 'Hombros', count: coreHombrosRoutinesCount, sub: 'Deltoides 3D y abdomen' },
                        { key: 'todas', name: 'Ver Todas', icon: '🎯', filterKey: 'Todas', count: routines?.length || 0, sub: 'Catálogo completo' }
                      ].map(group => {
                        const isSelected = routineMuscleFilter === group.filterKey;
                        const isSuggested = suggestedSplitKey === group.key;
                        return (
                          <button
                            key={group.key}
                            onClick={() => handleSelectSuggestedSplit(group.filterKey)}
                            className={`p-3 rounded-2xl border text-left transition-all flex items-center justify-between group cursor-pointer ${
                              isSelected 
                                ? 'bg-emerald-500/20 border-emerald-500 text-white shadow-lg shadow-emerald-500/15' 
                                : 'bg-slate-950/60 hover:bg-slate-900 border-slate-800/90 text-slate-300 hover:border-slate-700'
                            }`}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span className="text-xl shrink-0">{group.icon}</span>
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5">
                                  <p className="text-xs font-bold truncate leading-tight group-hover:text-emerald-300 transition-colors">
                                    {group.name}
                                  </p>
                                  {isSuggested && (
                                    <span className="text-[8px] font-black uppercase px-1 py-0.2 rounded bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 shrink-0">
                                      Hoy
                                    </span>
                                  )}
                                </div>
                                <p className="text-[10px] text-slate-400 mt-0.5 truncate">{group.count} {group.count === 1 ? 'rutina' : 'rutinas'}</p>
                              </div>
                            </div>
                            {isSelected ? (
                              <Check className="w-4 h-4 text-emerald-400 shrink-0 ml-1" />
                            ) : (
                              <ChevronRight className="w-3.5 h-3.5 text-slate-600 group-hover:text-slate-400 shrink-0 ml-1" />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              ) : (
                /* MODO PRIMER MES (USUARIO NUEVO / ONBOARDING INICIAL): ENFOCADO EN CREAR RUTINAS */
                <div className="glass-card rounded-3xl p-5 sm:p-7 relative overflow-hidden border border-slate-900 bg-gradient-to-br from-slate-900/90 via-slate-900/50 to-emerald-950/20 shadow-2xl">
                  <div className="absolute right-0 bottom-0 translate-x-12 translate-y-12 opacity-5 pointer-events-none">
                    <Dumbbell className="w-80 h-80 text-emerald-400" />
                  </div>

                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 relative z-10">
                    <div className="space-y-3 max-w-3xl">
                      <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs font-bold tracking-wide">
                        <Sparkles className="w-3.5 h-3.5" /> Primer Mes • Configura tus Rutinas
                      </div>
                      
                      <h2 className="text-2xl sm:text-3xl font-black text-white tracking-tight flex items-center gap-2">
                        ¡Hola, {profile?.name || 'Atleta'}!
                      </h2>
                      
                      <p className="text-slate-400 text-xs sm:text-sm leading-relaxed">
                        Durante tu primer mes, crea tus rutinas personalizadas o genera plantillas basadas en evidencia científica en un solo clic. Una vez configuradas, tu Asistente te propondrá automáticamente qué entrenar cada día.
                      </p>

                      {/* KPI Cards Strip */}
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3 pt-2">
                        <div className="bg-slate-950/60 border border-slate-800/80 rounded-2xl p-3">
                          <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1">
                            <Dumbbell className="w-3 h-3 text-emerald-400" /> Mis Rutinas
                          </p>
                          <p className="text-xl font-extrabold text-white mt-1">{routines?.length || 0}</p>
                        </div>

                        <div className="bg-slate-950/60 border border-slate-800/80 rounded-2xl p-3">
                          <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1">
                            <Layers className="w-3 h-3 text-emerald-400" /> Ejercicios
                          </p>
                          <p className="text-xl font-extrabold text-emerald-400 mt-1">{userExercises.length || 0}</p>
                        </div>

                        <div className="bg-slate-950/60 border border-slate-800/80 rounded-2xl p-3">
                          <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1">
                            <Calendar className="w-3 h-3 text-emerald-400" /> Sesiones
                          </p>
                          <p className="text-xl font-extrabold text-white mt-1">
                            {new Set((userWorkoutLogs || []).map(l => l.logged_at ? l.logged_at.split('T')[0] : '')).size}
                          </p>
                        </div>

                        <div className="bg-slate-950/60 border border-slate-800/80 rounded-2xl p-3">
                          <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1">
                            <Cloud className="w-3 h-3 text-emerald-400" /> Estado
                          </p>
                          <div className="flex items-center gap-1.5 mt-1.5">
                            <span className={`w-2 h-2 rounded-full ${isOnline ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'}`}></span>
                            <span className="text-xs font-bold text-slate-200">{isOnline ? 'Online Sync' : 'Offline'}</span>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Botón de Creación Protagonista para Primer Mes */}
                    <div className="flex flex-col sm:flex-row lg:flex-col gap-3 shrink-0 lg:w-72">
                      <button
                        onClick={handleOpenCreateRoutine}
                        className="w-full bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-black py-3.5 px-5 rounded-2xl flex items-center justify-center gap-2.5 transition-all shadow-xl shadow-emerald-500/20 cursor-pointer text-sm hover:scale-[1.02]"
                      >
                        <Plus className="w-5 h-5 stroke-[3]" /> Crear Nueva Rutina
                      </button>

                      <div className="grid grid-cols-2 gap-2">
                        <button
                          onClick={() => setView('history')}
                          className="bg-slate-900/80 hover:bg-slate-800 border border-slate-800 hover:border-slate-700 text-slate-300 py-2.5 px-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer"
                        >
                          <Calendar className="w-4 h-4 text-emerald-400" /> Historial
                        </button>
                        <button
                          onClick={() => setView('progress')}
                          className="bg-slate-900/80 hover:bg-slate-800 border border-slate-800 hover:border-slate-700 text-slate-300 py-2.5 px-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer"
                        >
                          <TrendingUp className="w-4 h-4 text-emerald-400" /> Progreso
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Generador de Plantillas Rápidas */}
              <div className="glass-card rounded-2xl sm:rounded-3xl p-4 sm:p-5 border border-slate-900 bg-slate-900/40">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400">
                      <Sparkles className="w-4 h-4" />
                    </div>
                    <div>
                      <h3 className="text-xs sm:text-sm font-black text-white uppercase tracking-wider">
                        Generador de Plantillas Rápidas
                      </h3>
                      <p className="text-[11px] text-slate-400 hidden sm:block">
                        Añade rutinas pre-diseñadas basadas en los patrones de entrenamiento más efectivos
                      </p>
                    </div>
                  </div>
                  
                  <button
                    onClick={() => setIsTemplatesExpanded(!isTemplatesExpanded)}
                    className="flex items-center gap-1.5 text-xs font-bold text-emerald-400 hover:text-emerald-300 bg-slate-950/70 border border-slate-800/80 hover:border-emerald-500/30 px-3 py-1.5 rounded-xl transition-all cursor-pointer"
                  >
                    <span>{isTemplatesExpanded ? 'Ocultar' : 'Ver Plantillas'}</span>
                    {isTemplatesExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                  </button>
                </div>

                {isTemplatesExpanded && (
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-2.5 sm:gap-3 mt-4 pt-4 border-t border-slate-900/80 animate-fade-in">
                    {[
                      { type: 'Push' as const, label: 'Push (Empuje)', sub: 'Pecho, Hombro, Tríceps', badge: 'Empuje' },
                      { type: 'Pull' as const, label: 'Pull (Jalón)', sub: 'Espalda, Bíceps, Trapecio', badge: 'Tirón' },
                      { type: 'Legs' as const, label: 'Legs (Pierna)', sub: 'Cuádriceps, Isquios, Gemelos', badge: 'Pierna' },
                      { type: 'Fullbody' as const, label: 'Full Body', sub: 'Cuerpo completo balanceado', badge: 'Global' },
                      { type: 'PechoTriceps' as const, label: 'Pecho & Tríceps', sub: 'Empuje plano, inclinado y tríceps', badge: 'Empuje' },
                      { type: 'EspaldaBiceps' as const, label: 'Espalda & Bíceps', sub: 'Jalón vertical, remos y curl', badge: 'Tirón' },
                      { type: 'CoreHombros' as const, label: 'Core & Hombros', sub: 'Deltoides 3D, fuerza y abdomen', badge: 'Core' }
                    ].map(item => (
                      <button
                        key={item.type}
                        onClick={() => generateTemplateRoutine(item.type)}
                        className="glass-card hover:bg-slate-900/90 p-3 sm:p-3.5 rounded-2xl text-left border border-slate-800/80 hover:border-emerald-500/40 transition-all flex flex-col justify-between group cursor-pointer hover:-translate-y-0.5 hover:shadow-lg hover:shadow-emerald-500/5"
                      >
                        <div>
                          <div className="flex items-center justify-between mb-1.5">
                            <span className="text-[9px] font-extrabold uppercase px-2 py-0.5 rounded-md bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                              {item.badge}
                            </span>
                            <Sparkles className="w-3.5 h-3.5 text-slate-600 group-hover:text-emerald-400 transition-colors" />
                          </div>
                          <p className="text-xs sm:text-sm font-bold text-white group-hover:text-emerald-300 transition-colors leading-snug">
                            {item.label}
                          </p>
                          <p className="text-[10px] text-slate-400 line-clamp-1 mt-1">
                            {item.sub}
                          </p>
                        </div>
                        <div className="mt-3 pt-2 border-t border-slate-900 flex items-center justify-between text-[10px] text-emerald-400 font-semibold group-hover:underline">
                          <span>Generar</span>
                          <span>+</span>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Listado de Rutinas con Barra de Búsqueda y Filtros en Desktop */}
              <div id="routines-list-section" className="space-y-4">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <h3 className="text-xs sm:text-sm font-extrabold text-slate-300 uppercase tracking-widest flex items-center gap-2">
                      <span>Mis Rutinas</span>
                      <span className="bg-slate-800/80 text-emerald-400 px-2.5 py-0.5 rounded-full text-xs font-black border border-slate-700">
                        {filteredRoutines.length}
                      </span>
                    </h3>
                  </div>

                  {/* Buscador de Rutinas y Botón Crear Rutina */}
                  <div className="flex items-center gap-2">
                    <div className="relative w-full sm:w-64 md:w-80">
                      <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        placeholder="Buscar por rutina o ejercicio..."
                        value={routineSearchQuery}
                        onChange={e => setRoutineSearchQuery(e.target.value)}
                        className="w-full bg-slate-900/90 border border-slate-800 rounded-xl pl-9 pr-8 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500/50 transition-colors"
                      />
                      {routineSearchQuery && (
                        <button
                          onClick={() => setRoutineSearchQuery('')}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-white"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>

                    <button
                      onClick={handleOpenCreateRoutine}
                      className="bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border border-emerald-500/20 hover:border-emerald-500/40 px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer shrink-0"
                      title="Crear nueva rutina"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">Nueva</span>
                    </button>
                  </div>
                </div>

                {/* Filtros de Músculo / Enfoque */}
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none text-xs">
                  {[
                    { label: 'Todas', value: 'Todas' },
                    { label: '🦵 Pierna', value: 'Piernas' },
                    { label: '⚡ Espalda & Bíceps', value: 'Espalda' },
                    { label: '💪 Pecho & Tríceps', value: 'Pecho' },
                    { label: '🛡️ Core & Hombros', value: 'Hombros' },
                  ].map(tab => (
                    <button
                      key={tab.value}
                      onClick={() => setRoutineMuscleFilter(tab.value)}
                      className={`px-3.5 py-1.5 rounded-xl font-bold whitespace-nowrap transition-all cursor-pointer flex items-center gap-1.5 ${
                        routineMuscleFilter === tab.value
                          ? 'bg-emerald-500 text-slate-950 shadow-md shadow-emerald-500/20'
                          : 'bg-slate-900/80 text-slate-400 hover:text-slate-200 border border-slate-800 hover:border-slate-700'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                  {(routineMuscleFilter !== 'Todas' || routineSearchQuery) && (
                    <button
                      onClick={() => {
                        setRoutineMuscleFilter('Todas');
                        setRoutineSearchQuery('');
                      }}
                      className="text-xs text-slate-400 hover:text-rose-400 px-2 py-1 underline cursor-pointer whitespace-nowrap ml-1"
                    >
                      Restablecer
                    </button>
                  )}
                </div>

                {/* Grid Responsivo Multi-Columna de Rutinas */}
                {filteredRoutines && filteredRoutines.length > 0 ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-3 2xl:grid-cols-4 gap-4 sm:gap-5">
                    {filteredRoutines.map(routine => {
                      const rExercises = sortExercises((exercises || []).filter(ex => ex.routine_id === routine.id && ex.deleted === 0));
                      const detectedCategory = getRoutineCategory(routine, rExercises);
                      const kcalInfo = estimateRoutineCalories(rExercises, latestWeightKg);

                      return (
                        <div 
                          key={routine.id} 
                          className="glass-card rounded-3xl p-5 border border-slate-900 hover:border-emerald-500/40 transition-all duration-300 flex flex-col justify-between group hover:shadow-2xl hover:shadow-emerald-500/5 hover:-translate-y-1 relative"
                        >
                          <div>
                            {/* Card Header: Category Chip & Status */}
                            <div className="flex items-center justify-between gap-2 mb-3">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-400 bg-emerald-500/10 px-2.5 py-1 rounded-lg border border-emerald-500/20">
                                  {detectedCategory}
                                </span>
                                <span className="text-[10px] font-medium text-slate-400 bg-slate-900/80 px-2 py-1 rounded-lg border border-slate-800">
                                  {rExercises.length} {rExercises.length === 1 ? 'ejercicio' : 'ejercicios'}
                                </span>
                              </div>

                              {routine.synced === 0 ? (
                                <span className="bg-amber-500/10 text-amber-400 border border-amber-500/20 text-[9px] px-2 py-0.5 rounded-full font-bold uppercase shrink-0">
                                  Pendiente
                                </span>
                              ) : (
                                <span className="w-2 h-2 rounded-full bg-emerald-500/40 shrink-0" title="Sincronizada"></span>
                              )}
                            </div>

                            {/* Routine Title & Description */}
                            <h4 className="font-extrabold text-white text-base sm:text-lg leading-snug group-hover:text-emerald-300 transition-colors">
                              {routine.name}
                            </h4>
                            <p className="text-slate-400 text-xs mt-1.5 line-clamp-2 min-h-[2rem]">
                              {routine.description || 'Rutina sin notas adicionales.'}
                            </p>

                            {/* Detalle de Ejercicios */}
                            <div className="mt-4 pt-3 border-t border-slate-900/80 space-y-2">
                              <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                                Ejercicios incluidos:
                              </p>
                              <div className="flex flex-wrap gap-1.5">
                                {rExercises.slice(0, 4).map((ex) => (
                                  <span 
                                    key={ex.id} 
                                    className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-300 bg-slate-950/70 border border-slate-800/80 px-2 py-1 rounded-lg"
                                  >
                                    <span className="w-1.5 h-1.5 bg-emerald-400 rounded-full shrink-0"></span>
                                    <span className="truncate max-w-[130px]">{ex.name}</span>
                                  </span>
                                ))}
                                {rExercises.length > 4 && (
                                  <span className="inline-flex items-center text-[10px] font-bold text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2 py-1 rounded-lg">
                                    +{rExercises.length - 4} más
                                  </span>
                                )}
                                {rExercises.length === 0 && (
                                  <span className="text-[11px] text-slate-500 italic">Sin ejercicios configurados aún</span>
                                )}
                                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-sky-300 bg-sky-500/10 border border-sky-500/20 px-2 py-1 rounded-lg">
                                  <HeartPulse className="w-3 h-3 shrink-0" />
                                  Cardio {CARDIO_MINUTES} min (al final)
                                </span>
                              </div>
                            </div>

                            {/* Estimación de calorías */}
                            <div
                              className="mt-3 flex items-center justify-between gap-2 bg-orange-500/10 border border-orange-500/20 rounded-xl px-3 py-2"
                              title={`Fuerza ~${kcalInfo.strengthKcal} kcal + Cardio ~${kcalInfo.cardioKcal} kcal${kcalInfo.usedDefaultWeight ? ' (estimado con 70 kg; registra tu peso en Progreso)' : ''}`}
                            >
                              <span className="flex items-center gap-1.5 text-xs font-black text-orange-300">
                                <Flame className="w-3.5 h-3.5" /> ~{kcalInfo.totalKcal} kcal
                              </span>
                              <span className="text-[10px] font-medium text-slate-400 text-right">
                                Fuerza {kcalInfo.strengthKcal} + Cardio {kcalInfo.cardioKcal} · ~{kcalInfo.totalMinutes} min
                              </span>
                            </div>
                          </div>

                          {/* Botones de Acción */}
                          <div className="mt-5 pt-3 border-t border-slate-900/80 space-y-2">
                            <button
                              onClick={() => handleStartWorkout(routine)}
                              className="w-full bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black py-2.5 px-3 rounded-xl text-xs flex items-center justify-center gap-2 transition-all shadow-md shadow-emerald-500/10 cursor-pointer hover:shadow-emerald-500/25"
                            >
                              <Play className="w-3.5 h-3.5 fill-current" /> Iniciar Entrenamiento
                            </button>

                            <div className="grid grid-cols-3 gap-1.5">
                              <button
                                onClick={() => handleOpenEditRoutine(routine)}
                                className="bg-slate-900 hover:bg-slate-800 text-slate-300 py-1.5 px-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1 transition-all border border-slate-800 cursor-pointer"
                                title="Editar rutina"
                              >
                                <Edit className="w-3.5 h-3.5" /> Editar
                              </button>

                              {isOnline ? (
                                <button
                                  onClick={() => handleShareRoutine(routine)}
                                  className="bg-slate-900 hover:bg-emerald-950/30 text-slate-300 hover:text-emerald-400 py-1.5 px-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1 transition-all border border-slate-800 hover:border-emerald-500/20 cursor-pointer"
                                  title="Compartir en la comunidad"
                                >
                                  <Sparkles className="w-3.5 h-3.5" /> Compartir
                                </button>
                              ) : (
                                <div className="bg-slate-950/40 border border-slate-900 rounded-xl py-1.5 px-2 flex items-center justify-center text-slate-600 text-[10px] cursor-not-allowed" title="Conéctate para compartir">
                                  Offline
                                </div>
                              )}

                              <button
                                onClick={() => handleDeleteRoutine(routine.id)}
                                className="bg-slate-900 hover:bg-rose-950/40 text-slate-400 hover:text-rose-400 py-1.5 px-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1 transition-all border border-slate-800 hover:border-rose-500/20 cursor-pointer"
                                title="Eliminar rutina"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : routines && routines.length > 0 ? (
                  /* Estado cuando hay rutinas pero no coinciden con los filtros */
                  <div className="glass-card rounded-3xl p-10 border border-slate-900 text-center space-y-3">
                    <Search className="w-10 h-10 text-slate-600 mx-auto" />
                    <p className="text-base font-bold text-white">No se encontraron rutinas coincidentes</p>
                    <p className="text-xs text-slate-400 max-w-sm mx-auto">
                      No hay resultados para "{routineSearchQuery || routineMuscleFilter}". Prueba cambiando el término o restableciendo los filtros.
                    </p>
                    <button
                      onClick={() => {
                        setRoutineMuscleFilter('Todas');
                        setRoutineSearchQuery('');
                      }}
                      className="bg-slate-900 hover:bg-slate-800 text-emerald-400 font-bold px-4 py-2 rounded-xl text-xs border border-slate-800 cursor-pointer inline-flex items-center gap-1.5 mt-2"
                    >
                      Restablecer filtros
                    </button>
                  </div>
                ) : (
                  /* Estado sin ninguna rutina creada */
                  <div className="glass-card rounded-3xl p-10 border border-slate-900 text-center space-y-3">
                    <div className="w-14 h-14 rounded-2xl bg-slate-900/90 border border-slate-800 flex items-center justify-center mx-auto text-slate-600">
                      <Dumbbell className="w-7 h-7" />
                    </div>
                    <h4 className="text-base font-bold text-white">No tienes rutinas registradas</h4>
                    <p className="text-xs text-slate-400 max-w-sm mx-auto">
                      Usa las plantillas rápidas prediseñadas arriba para autogenerar una rutina en 1 clic, o crea una desde cero.
                    </p>
                    <button
                      onClick={handleOpenCreateRoutine}
                      className="bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black px-4 py-2.5 rounded-xl text-xs inline-flex items-center gap-1.5 cursor-pointer shadow-lg shadow-emerald-500/10"
                    >
                      <Plus className="w-4 h-4 stroke-[3]" /> Crear mi primera rutina
                    </button>
                  </div>
                )}
              </div>
            </div>
          );
        })()}

        {/* 2. CREAR / EDITAR RUTINA VIEW */}
        {view === 'edit_routine' && (
          <div className="space-y-5">
            <div className="glass-card rounded-2xl p-4 border border-slate-900 space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-400 uppercase tracking-widest mb-1.5">Nombre de la Rutina</label>
                <input
                  type="text"
                  placeholder="Ej: Empuje / Pecho & Tríceps"
                  value={routineName}
                  onChange={e => setRoutineName(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-emerald-500/50"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-400 uppercase tracking-widest mb-1.5">Descripción (Opcional)</label>
                <textarea
                  placeholder="Notas breves sobre el enfoque de la rutina..."
                  value={routineDescription}
                  onChange={e => setRoutineDescription(e.target.value)}
                  rows={2}
                  className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-emerald-500/50 resize-none"
                />
              </div>
            </div>

            {/* Listado de Ejercicios en la Rutina */}
            <div className="space-y-3">
              <div className="flex items-center justify-between px-1">
                <h3 className="text-xs font-bold text-slate-400 uppercase tracking-widest">Ejercicios ({routineExercises.length})</h3>
                <button
                  onClick={handleAddExerciseRow}
                  className="text-xs text-emerald-400 hover:text-emerald-300 font-bold flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" /> Añadir
                </button>
              </div>

              {routineExercises.length > 0 ? (
                <div className="space-y-3">
                  {routineExercises.map((ex, index) => (
                    <div key={ex.id} className="glass-card rounded-2xl p-4 border border-slate-900 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <input
                          type="text"
                          placeholder="Nombre del Ejercicio (Ej: Press Banca)"
                          value={ex.name || ''}
                          onChange={e => handleExerciseChange(index, 'name', e.target.value)}
                          className="flex-1 bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs font-semibold text-white focus:outline-none focus:border-emerald-500/50"
                        />
                        
                        {/* Reordenar ejercicios (Subir / Bajar) */}
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            disabled={index === 0}
                            onClick={() => handleMoveEditExercise(index, 'up')}
                            className="p-1.5 rounded-lg bg-slate-900 border border-slate-800 text-slate-400 hover:text-white disabled:opacity-20 disabled:hover:text-slate-400 transition-colors cursor-pointer"
                            title="Subir posición"
                          >
                            <ChevronUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={index === routineExercises.length - 1}
                            onClick={() => handleMoveEditExercise(index, 'down')}
                            className="p-1.5 rounded-lg bg-slate-900 border border-slate-800 text-slate-400 hover:text-white disabled:opacity-20 disabled:hover:text-slate-400 transition-colors cursor-pointer"
                            title="Bajar posición"
                          >
                            <ChevronDown className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleRemoveExerciseRow(index)}
                          className="p-2 text-slate-500 hover:text-rose-400 transition-colors cursor-pointer"
                          title="Eliminar ejercicio"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>

                      {/* Indicador y Selector de Foto de Referencia */}
                      {(() => {
                        const customImage = ex.image_data;
                        const defaultImage = getExerciseImage(ex.name || '');
                        const hasImage = Boolean(customImage || defaultImage);
                        const currentImg = customImage || defaultImage;

                        return (
                          <div className="flex items-center justify-between bg-slate-950/60 p-2.5 rounded-xl border border-slate-900 gap-3">
                            <div className="flex items-center gap-3">
                              {hasImage && currentImg ? (
                                <div className="relative w-12 h-12 rounded-lg border border-slate-800 overflow-hidden shrink-0 bg-slate-900">
                                  <img src={currentImg} alt={ex.name || 'Ejercicio'} className="w-full h-full object-cover" />
                                  {customImage && (
                                    <button
                                      type="button"
                                      onClick={() => handleExerciseChange(index, 'image_data', undefined)}
                                      className="absolute top-0.5 right-0.5 bg-rose-950/90 text-rose-300 p-0.5 rounded-md hover:bg-rose-600 hover:text-white transition-colors cursor-pointer"
                                      title="Quitar foto personalizada"
                                    >
                                      <X className="w-3 h-3" />
                                    </button>
                                  )}
                                </div>
                              ) : (
                                <div className="w-12 h-12 rounded-lg border border-dashed border-slate-800 flex items-center justify-center shrink-0 bg-slate-950/40 text-slate-600">
                                  <ImageIcon className="w-5 h-5" />
                                </div>
                              )}

                              <div>
                                <div className="flex items-center gap-1.5">
                                  <span className={`w-2 h-2 rounded-full ${hasImage ? 'bg-emerald-400' : 'bg-amber-400'}`}></span>
                                  <p className="text-xs font-bold text-slate-200">
                                    {customImage 
                                      ? 'Foto Personalizada' 
                                      : defaultImage 
                                      ? 'Foto Estándar' 
                                      : 'Sin foto asignada'}
                                  </p>
                                </div>
                                <p className="text-[10px] text-slate-400 mt-0.5">
                                  {hasImage 
                                    ? 'Esta foto se mostrará al ejecutar la rutina' 
                                    : 'Sube una foto para guiar la ejecución'}
                                </p>
                              </div>
                            </div>

                            {/* Botón para subir o cambiar foto */}
                            <label className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-slate-900 hover:bg-slate-800 text-emerald-400 border border-slate-800 hover:border-emerald-500/30 transition-all cursor-pointer shrink-0">
                              <Camera className="w-3.5 h-3.5" />
                              <span>{customImage ? 'Cambiar Foto' : 'Adjuntar Foto'}</span>
                              <input
                                type="file"
                                accept="image/*"
                                className="hidden"
                                onChange={async (e) => {
                                  const file = e.target.files?.[0];
                                  if (file) {
                                    try {
                                      const base64 = await compressAndConvertToBase64(file);
                                      handleExerciseChange(index, 'image_data', base64);
                                    } catch (err) {
                                      console.error("Error al cargar imagen", err);
                                      alert("Error al procesar la imagen");
                                    }
                                  }
                                }}
                              />
                            </label>
                          </div>
                        );
                      })()}

                      <div className="grid grid-cols-4 gap-2">
                        <div>
                          <label className="block text-[9px] font-bold text-slate-500 uppercase tracking-wider mb-1">Músculo</label>
                          <select
                            value={ex.muscle_group || 'Pecho'}
                            onChange={e => handleExerciseChange(index, 'muscle_group', e.target.value)}
                            className="w-full bg-slate-900 border border-slate-800 rounded-lg p-1 text-[11px] text-slate-300 focus:outline-none focus:border-emerald-500/50"
                          >
                            {['Pecho', 'Espalda', 'Piernas', 'Hombros', 'Bíceps', 'Tríceps', 'Abdomen', 'Core'].map(group => (
                              <option key={group} value={group}>{group}</option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="block text-[9px] font-bold text-slate-500 uppercase tracking-wider mb-1">Series</label>
                          <input
                            type="number"
                            inputMode="numeric"
                            min="1"
                            max="10"
                            value={ex.series !== undefined ? ex.series : ''}
                            onChange={e => {
                              const val = e.target.value;
                              handleExerciseChange(index, 'series', val === '' ? '' : (parseInt(val) || 1));
                            }}
                            className="w-full bg-slate-900 border border-slate-800 rounded-lg p-1 text-[11px] text-center text-white focus:outline-none focus:border-emerald-500/50"
                          />
                        </div>
                        <div>
                          <label className="block text-[9px] font-bold text-slate-500 uppercase tracking-wider mb-1">Reps</label>
                          <input
                            type="number"
                            inputMode="numeric"
                            min="1"
                            max="100"
                            value={ex.reps !== undefined ? ex.reps : ''}
                            onChange={e => {
                              const val = e.target.value;
                              handleExerciseChange(index, 'reps', val === '' ? '' : (parseInt(val) || 1));
                            }}
                            className="w-full bg-slate-900 border border-slate-800 rounded-lg p-1 text-[11px] text-center text-white focus:outline-none focus:border-emerald-500/50"
                          />
                        </div>
                        <div>
                          <label className="block text-[9px] font-bold text-slate-500 uppercase tracking-wider mb-1">Peso (lb)</label>
                          <input
                            type="number"
                            inputMode="decimal"
                            step="0.5"
                            value={ex.weight !== undefined ? ex.weight : ''}
                            onChange={e => {
                              const val = e.target.value;
                              handleExerciseChange(index, 'weight', val === '' ? '' : (parseFloat(val) || 0));
                            }}
                            className="w-full bg-slate-900 border border-slate-800 rounded-lg p-1 text-[11px] text-center text-white focus:outline-none focus:border-emerald-500/50"
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="glass-card rounded-2xl p-6 border border-slate-900 text-center">
                  <p className="text-xs text-slate-400">Haz clic en Añadir para agregar ejercicios a la rutina.</p>
                </div>
              )}
            </div>

            {/* Guardar cambios */}
            <button
              onClick={handleSaveRoutine}
              className="w-full bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold py-3 px-4 rounded-2xl flex items-center justify-center gap-2 transition-all shadow-lg shadow-emerald-500/10 cursor-pointer"
            >
              <Save className="w-5 h-5" /> Guardar Rutina
            </button>
          </div>
        )}

        {/* 3. WORKOUT SESSION VIEW */}
        {view === 'workout' && workoutRoutine && (
          <div className="space-y-4">
            {workoutRoutine.description && (
              <div className="bg-slate-900/40 rounded-2xl p-3.5 sm:p-4 border border-slate-900/60">
                <p className="text-xs text-slate-400 leading-relaxed">{workoutRoutine.description}</p>
              </div>
            )}

            {/* Lista de ejercicios para el entrenamiento (Modo Acordeón Inteligente) */}
            <div className="space-y-3 sm:space-y-4">
              {workoutExercises.map((ex, idx) => {
                const series = workoutSessionLogs[ex.id] || [];
                const completedSeriesCount = series.filter(s => s.completed).length;
                const totalSeriesCount = series.length;
                const allCompleted = totalSeriesCount > 0 && completedSeriesCount === totalSeriesCount;
                const isExpanded = activeWorkoutExerciseId === ex.id;
                const imgUrl = ex.image_data || getExerciseImage(ex.name);

                if (!isExpanded) {
                  // --- ESTADO CONTRAÍDO (Resumen compacto del ejercicio) ---
                  return (
                    <div 
                      key={ex.id}
                      onClick={() => setActiveWorkoutExerciseId(ex.id)}
                      className={`glass-card rounded-2xl border transition-all cursor-pointer p-3.5 sm:p-4 hover:border-slate-700/80 group ${
                        allCompleted 
                          ? 'border-emerald-500/30 bg-emerald-950/10' 
                          : completedSeriesCount > 0
                          ? 'border-emerald-500/20 bg-slate-900/50 hover:bg-slate-900/70'
                          : 'border-slate-800/80 bg-slate-900/40 hover:bg-slate-900/60'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          {/* Número o Check */}
                          <div className={`w-8 h-8 rounded-xl flex items-center justify-center font-black text-xs shrink-0 transition-colors ${
                            allCompleted 
                              ? 'bg-emerald-500 text-slate-950 shadow-md shadow-emerald-500/20' 
                              : completedSeriesCount > 0
                              ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                              : 'bg-slate-800 text-slate-400 border border-slate-700/60'
                          }`}>
                            {allCompleted ? <Check className="w-4 h-4 stroke-[3]" /> : idx + 1}
                          </div>

                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="text-[9px] font-bold text-emerald-400 uppercase bg-emerald-500/10 px-1.5 py-0.5 rounded border border-emerald-500/20 shrink-0">
                                {ex.muscle_group}
                              </span>
                              <h4 className="font-bold text-white text-sm truncate group-hover:text-emerald-300 transition-colors">
                                {ex.name}
                              </h4>
                            </div>
                            <div className="flex items-center gap-2 mt-1">
                              <span className={`text-[11px] font-semibold ${allCompleted ? 'text-emerald-400' : completedSeriesCount > 0 ? 'text-emerald-300' : 'text-slate-400'}`}>
                                {completedSeriesCount} de {totalSeriesCount} series {allCompleted ? '✓' : ''}
                              </span>
                              {series.length > 0 && (
                                <span className="text-[10px] text-slate-500 font-medium hidden xs:inline">
                                  • {series[0].weight} lb × {series[0].reps}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Derecha: Botón de técnica + Chevron expandir */}
                        <div className="flex items-center gap-2 shrink-0">
                          {imgUrl && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setPreviewExerciseImage({
                                  name: ex.name,
                                  imageUrl: imgUrl,
                                  muscleGroup: ex.muscle_group
                                });
                              }}
                              className="p-1.5 rounded-xl bg-slate-950 border border-slate-800 text-slate-400 hover:text-emerald-400 hover:border-emerald-500/30 transition-all cursor-pointer"
                              title="Ver técnica del ejercicio"
                            >
                              <Camera className="w-3.5 h-3.5" />
                            </button>
                          )}
                          <div className="p-1 rounded-lg text-slate-500 group-hover:text-slate-300 transition-colors">
                            <ChevronDown className="w-4 h-4" />
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                }

                // --- ESTADO EXPANDIDO (Ejercicio activo en foco para registrar series) ---
                return (
                  <div 
                    key={ex.id}
                    className={`glass-card rounded-2xl border transition-all overflow-hidden ${
                      allCompleted 
                        ? 'border-emerald-500/40 bg-emerald-950/15 shadow-xl shadow-emerald-500/5' 
                        : 'border-emerald-500/40 bg-slate-900/80 shadow-2xl shadow-emerald-500/5 ring-1 ring-emerald-500/20'
                    }`}
                  >
                    {/* Cabecera del ejercicio expandido */}
                    <div className="p-3.5 sm:p-4 border-b border-slate-800/80 flex items-start justify-between gap-3 bg-slate-950/40">
                      <div className="flex items-start gap-3 min-w-0">
                        <div className={`w-9 h-9 rounded-xl flex items-center justify-center font-black text-xs shrink-0 mt-0.5 ${
                          allCompleted 
                            ? 'bg-emerald-500 text-slate-950 shadow-md shadow-emerald-500/20' 
                            : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 animate-pulse'
                        }`}>
                          {allCompleted ? <Check className="w-4 h-4 stroke-[3]" /> : idx + 1}
                        </div>

                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-[9px] font-bold text-emerald-400 uppercase bg-emerald-500/10 px-2 py-0.5 rounded-md border border-emerald-500/20">
                              {ex.muscle_group}
                            </span>
                            <span className="text-[10px] text-slate-400 font-semibold">
                              {completedSeriesCount} de {totalSeriesCount} series
                            </span>
                          </div>
                          <h3 className="font-extrabold text-white text-base sm:text-lg mt-1 leading-tight">
                            {ex.name}
                          </h3>
                          {series.length > 0 && (
                            <p className="text-[11px] text-slate-400 mt-1 font-medium">
                              Sugerido (último): <span className="text-emerald-400 font-semibold">{series[0].weight} lb</span> × <span className="text-emerald-400 font-semibold">{series[0].reps} reps</span>
                            </p>
                          )}
                        </div>
                      </div>

                      {/* Controles de la cabecera: Ver técnica + Aplicar a siguientes + Reordenar + Colapsar */}
                      <div className="flex items-center gap-1.5 shrink-0 flex-wrap justify-end">
                        {/* Botón para abrir modal con la técnica/imagen completa sin recortar */}
                        {imgUrl && (
                          <button
                            type="button"
                            onClick={() => setPreviewExerciseImage({
                              name: ex.name,
                              imageUrl: imgUrl,
                              muscleGroup: ex.muscle_group
                            })}
                            className="text-[10px] font-bold text-emerald-300 bg-emerald-500/15 hover:bg-emerald-500/25 px-2.5 py-1.5 rounded-xl border border-emerald-500/30 transition-all flex items-center gap-1.5 cursor-pointer shadow-sm hover:scale-[1.02]"
                            title="Ver imagen y técnica completa"
                          >
                            <Camera className="w-3.5 h-3.5 text-emerald-400" />
                            <span className="hidden xs:inline">Ver técnica</span>
                          </button>
                        )}

                        {/* Botón para aplicar el peso a las siguientes series */}
                        {series.length > 1 && (
                          <button
                            type="button"
                            onClick={() => {
                              const firstWeight = series[0]?.weight;
                              if (firstWeight !== undefined && firstWeight > 0) {
                                if (confirm(`¿Deseas aplicar ${firstWeight} a las siguientes series de "${ex.name}"?`)) {
                                  handlePropagateSeriesValue(ex.id, 0, 'weight', firstWeight);
                                }
                              }
                            }}
                            className="text-[10px] font-semibold text-slate-300 hover:text-emerald-300 bg-slate-900 hover:bg-slate-800 px-2.5 py-1.5 rounded-xl border border-slate-800 transition-all flex items-center gap-1 cursor-pointer"
                            title="Copiar peso de la serie 1 a las demás"
                          >
                            <RefreshCw className="w-3 h-3 text-emerald-400" />
                            <span className="hidden sm:inline">Aplicar a siguientes</span>
                          </button>
                        )}

                        {/* Botones de Reordenamiento */}
                        <div className="flex items-center gap-0.5 bg-slate-950 p-0.5 rounded-xl border border-slate-850">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => handleMoveExercise(ex.id, 'up')}
                            className="p-1 rounded-lg text-slate-500 hover:text-white disabled:opacity-30 transition-colors cursor-pointer"
                            title="Subir orden"
                          >
                            <ChevronUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === workoutExercises.length - 1}
                            onClick={() => handleMoveExercise(ex.id, 'down')}
                            className="p-1 rounded-lg text-slate-500 hover:text-white disabled:opacity-30 transition-colors cursor-pointer"
                            title="Bajar orden"
                          >
                            <ChevronDown className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        {/* Botón para colapsar */}
                        <button
                          type="button"
                          onClick={() => setActiveWorkoutExerciseId(null)}
                          className="p-1.5 rounded-xl bg-slate-950 border border-slate-800 text-slate-400 hover:text-white transition-colors cursor-pointer ml-0.5"
                          title="Colapsar ejercicio"
                        >
                          <ChevronUp className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {/* Tabla de series (Foco 100% en el entrenamiento, sin imagen recortada) */}
                    <div className="p-3 sm:p-4 space-y-2">
                      <div className="grid grid-cols-12 text-[10px] font-bold text-slate-500 uppercase px-2 mb-1 tracking-wider">
                        <span className="col-span-2">Serie</span>
                        <span className="col-span-4 text-center">Peso (lb)</span>
                        <span className="col-span-4 text-center">Reps</span>
                        <span className="col-span-2 text-right">Completado</span>
                      </div>

                      {series.map((s, sIdx) => (
                        <div 
                          key={sIdx} 
                          className={`grid grid-cols-12 items-center gap-1.5 p-2 sm:p-2.5 rounded-xl border transition-all ${
                            s.completed 
                              ? 'bg-emerald-950/30 border-emerald-500/30 text-emerald-300' 
                              : 'bg-slate-950/60 border-slate-800/60 hover:border-slate-700'
                          }`}
                        >
                          <span className="col-span-2 text-xs font-black pl-2">{sIdx + 1}</span>
                          
                          {/* Input Peso */}
                          <div className="col-span-4 flex justify-center">
                            <input
                              type="number"
                              inputMode="decimal"
                              step="0.5"
                              disabled={s.completed}
                              value={s.weight !== undefined ? s.weight : ''}
                              onChange={e => {
                                const val = e.target.value;
                                handleWorkoutValueChange(ex.id, sIdx, 'weight', val === '' ? '' : (parseFloat(val) || 0));
                              }}
                              onBlur={e => {
                                const val = parseFloat(e.target.value);
                                if (!isNaN(val) && val > 0) {
                                  const remaining = series.slice(sIdx + 1).filter(item => !item.completed);
                                  if (remaining.length > 0 && remaining.some(item => item.weight !== val)) {
                                    if (confirm(`¿Deseas aplicar ${val} a las siguientes ${remaining.length} series de "${ex.name}"?`)) {
                                      handlePropagateSeriesValue(ex.id, sIdx, 'weight', val);
                                    }
                                  }
                                }
                              }}
                              className="w-20 bg-slate-900 border border-slate-800 rounded-lg py-1.5 text-xs text-center text-white focus:outline-none focus:border-emerald-500/50 disabled:opacity-50 font-bold"
                            />
                          </div>

                          {/* Input Reps */}
                          <div className="col-span-4 flex justify-center">
                            <input
                              type="number"
                              inputMode="numeric"
                              disabled={s.completed}
                              value={s.reps !== undefined ? s.reps : ''}
                              onChange={e => {
                                const val = e.target.value;
                                handleWorkoutValueChange(ex.id, sIdx, 'reps', val === '' ? '' : (parseInt(val) || 0));
                              }}
                              className="w-20 bg-slate-900 border border-slate-800 rounded-lg py-1.5 text-xs text-center text-white focus:outline-none focus:border-emerald-500/50 disabled:opacity-50 font-bold"
                            />
                          </div>

                          {/* Botón Completado */}
                          <div className="col-span-2 flex justify-end pr-1">
                            <button
                              type="button"
                              onClick={() => handleToggleWorkoutSeries(ex.id, sIdx)}
                              className={`w-7 h-7 rounded-xl flex items-center justify-center border transition-all cursor-pointer ${
                                s.completed
                                  ? 'bg-emerald-500 text-slate-950 border-emerald-400 shadow-md shadow-emerald-500/20 hover:scale-105'
                                  : 'bg-slate-900 text-slate-600 border-slate-800 hover:border-slate-700 hover:text-slate-400'
                              }`}
                            >
                              <Check className="w-4 h-4 stroke-[3]" />
                            </button>
                          </div>
                        </div>
                      ))}

                      {/* Botón para pasar al siguiente ejercicio si no es el último */}
                      {idx < workoutExercises.length - 1 && (
                        <div className="pt-2 flex justify-end">
                          <button
                            type="button"
                            onClick={() => setActiveWorkoutExerciseId(workoutExercises[idx + 1].id)}
                            className="text-xs text-slate-400 hover:text-emerald-400 transition-colors flex items-center gap-1 cursor-pointer font-medium py-1 px-2"
                          >
                            <span>Siguiente: {workoutExercises[idx + 1].name}</span>
                            <ChevronRight className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Cardio final de 30 minutos + resumen de calorías */}
            {(() => {
              const kcalInfo = estimateRoutineCalories(workoutExercises, latestWeightKg);
              return (
                <div className={`glass-card rounded-2xl border p-3.5 sm:p-4 transition-all ${
                  cardioDone ? 'border-sky-500/40 bg-sky-950/20' : 'border-slate-800/80'
                }`}>
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                        cardioDone ? 'bg-sky-500 text-slate-950' : 'bg-sky-500/15 text-sky-300 border border-sky-500/30'
                      }`}>
                        {cardioDone ? <Check className="w-4 h-4 stroke-[3]" /> : <HeartPulse className="w-4 h-4" />}
                      </div>
                      <div className="min-w-0">
                        <span className="text-[9px] font-bold text-sky-300 uppercase bg-sky-500/10 px-2 py-0.5 rounded-md border border-sky-500/20">
                          Cardio final
                        </span>
                        <h3 className="font-extrabold text-white text-sm sm:text-base mt-1 leading-tight">
                          {CARDIO_MINUTES} minutos de cardio
                        </h3>
                        <p className="text-[11px] text-slate-400 mt-0.5">
                          Caminadora, elíptica o bici a ritmo moderado · ~{kcalInfo.cardioKcal} kcal
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setCardioDone(!cardioDone)}
                      className={`w-8 h-8 rounded-xl flex items-center justify-center border transition-all cursor-pointer shrink-0 ${
                        cardioDone
                          ? 'bg-sky-500 text-slate-950 border-sky-400 shadow-md shadow-sky-500/20'
                          : 'bg-slate-900 text-slate-600 border-slate-800 hover:border-slate-700 hover:text-slate-400'
                      }`}
                      title="Marcar cardio como completado"
                    >
                      <Check className="w-4 h-4 stroke-[3]" />
                    </button>
                  </div>

                  <div className="mt-3 pt-3 border-t border-slate-800/80 flex items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5 text-sm font-black text-orange-300">
                      <Flame className="w-4 h-4" /> ~{kcalInfo.totalKcal} kcal en total
                    </span>
                    <span className="text-[10px] text-slate-400 text-right">
                      Fuerza {kcalInfo.strengthKcal} + Cardio {kcalInfo.cardioKcal} · ~{kcalInfo.totalMinutes} min
                    </span>
                  </div>
                  {kcalInfo.usedDefaultWeight && (
                    <p className="text-[10px] text-slate-500 mt-1.5">
                      Estimado con 70 kg. Registra tu peso en Progreso para un cálculo más preciso.
                    </p>
                  )}
                </div>
              );
            })()}

            {/* Terminar Entrenamiento */}
            <button
              onClick={handleFinishWorkout}
              className="w-full bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold py-3 px-4 rounded-2xl flex items-center justify-center gap-2 transition-all shadow-lg shadow-emerald-500/10 cursor-pointer"
            >
              <Check className="w-5 h-5 stroke-[2.5]" /> Guardar y Terminar
            </button>
          </div>
        )}

        {/* 4. HISTORIAL VIEW */}
        {view === 'history' && (
          <WorkoutHistoryView
            workoutLogs={userWorkoutLogs}
            exercises={allExercises}
            routines={routines}
            userWeightKg={latestWeightKg}
            onBack={() => setView('dashboard')}
            onStartWorkoutWithRoutine={handleStartWorkout}
            triggerSync={triggerSync}
            isOnline={isOnline}
          />
        )}

        {/* 5. MI PROGRESO VIEW */}
        {view === 'progress' && (
          <ProgressView
            userHeight={userHeight}
            setUserHeight={setUserHeight}
            userGender={userGender}
            setUserGender={setUserGender}
            userBirthDate={userBirthDate}
            setUserBirthDate={setUserBirthDate}
            handleSavePhysicalProfile={handleSavePhysicalProfile}
            isSavingProfile={isSavingProfile}
            bodyMetrics={bodyMetrics}
            currentUserId={currentUserId}
            onSignOut={handleSignOut}
            triggerSync={triggerSync}
            isOnline={isOnline}
          />
        )}

        {/* 5B. NUTRICIÓN VIEW (ESTILO MYFITNESSPAL) */}
        {view === 'nutrition' && (
          <NutritionView
            currentUserId={currentUserId}
            userHeight={userHeight}
            userGender={userGender}
            userBirthDate={userBirthDate}
            bodyMetrics={bodyMetrics || []}
            triggerSync={triggerSync}
            isOnline={isOnline}
          />
        )}
        {/* 6. VISTA DE COMUNIDAD */}
        {view === 'community' && (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-white flex items-center gap-1.5">
                <Sparkles className="w-5 h-5 text-emerald-400" /> Rutinas de la Comunidad
              </h2>
            </div>
            
            <p className="text-xs text-slate-400 leading-normal">
              Aquí puedes ver las rutinas compartidas por otros atletas e importarlas directamente a tus rutinas personales.
            </p>

            {isOnline ? (
              <div className="space-y-4">
                {isLoadingCommunity ? (
                  <div className="text-center py-8">
                    <RefreshCw className="w-8 h-8 text-emerald-400 animate-spin mx-auto mb-2" />
                    <p className="text-xs text-slate-400">Cargando rutinas de la comunidad...</p>
                  </div>
                ) : communityRoutines.length > 0 ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-3 2xl:grid-cols-4 gap-4 sm:gap-5">
                    {communityRoutines.map(cRoutine => {
                      const cExs = communityExercises.filter(ex => ex.community_routine_id === cRoutine.id);
                      return (
                        <div key={cRoutine.id} className="glass-card rounded-2xl p-4 border border-slate-900 flex flex-col justify-between space-y-3">
                          <div>
                            <div className="flex justify-between items-start">
                              <h4 className="font-bold text-white text-base leading-snug">{cRoutine.name}</h4>
                              <span className="bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 text-[9px] px-2 py-0.5 rounded-full font-semibold">
                                Compartido por: {cRoutine.creator_name}
                              </span>
                            </div>
                            <p className="text-slate-400 text-xs mt-1">{cRoutine.description || 'Sin descripción.'}</p>
                            <p className="text-[9px] text-slate-500 mt-0.5">Fecha: {formatDate(cRoutine.created_at)}</p>
                          </div>

                          {/* Ejercicios */}
                          <div className="text-xs text-slate-400 bg-slate-950/40 p-2.5 rounded-xl border border-slate-900/60 space-y-1.5">
                            <p className="text-[9px] font-bold text-slate-500 uppercase tracking-wider">Ejercicios ({cExs.length})</p>
                            {cExs.length > 0 ? (
                              <div className="grid grid-cols-1 gap-1">
                                {cExs.map(ex => (
                                  <div key={ex.id} className="flex justify-between text-[11px]">
                                    <span className="font-medium text-slate-300">
                                      {ex.name} ({ex.muscle_group})
                                    </span>
                                    <span className="text-slate-450 font-semibold">
                                      {ex.series}×{ex.reps} — {ex.weight} lb
                                    </span>
                                  </div>
                                ))}
                              </div>
                            ) : (
                              <p className="text-[10px] text-slate-550">Sin ejercicios agregados.</p>
                            )}
                          </div>

                          {/* Botón Importar */}
                          <button
                            onClick={() => handleImportCommunityRoutine(cRoutine, cExs)}
                            className="w-full bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold py-2.5 rounded-xl text-xs flex items-center justify-center gap-1.5 transition-all shadow-md shadow-emerald-500/5 cursor-pointer"
                          >
                            <Plus className="w-4 h-4" /> Agregar a mis rutinas
                          </button>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="glass-card rounded-2xl p-8 border border-slate-900 text-center">
                    <Sparkles className="w-10 h-10 text-slate-650 mx-auto mb-3" />
                    <p className="text-sm text-slate-400">Aún no hay rutinas compartidas en la comunidad.</p>
                    <p className="text-xs text-slate-500 mt-1">¡Sé el primero en compartir una rutina desde el menú de tus rutinas!</p>
                  </div>
                )}
              </div>
            ) : (
              <div className="glass-card rounded-3xl p-8 border border-slate-900 text-center space-y-3">
                <CloudOff className="w-10 h-10 text-rose-500 mx-auto animate-pulse" />
                <p className="text-sm text-slate-400 font-semibold">Sin conexión a internet</p>
                <p className="text-xs text-slate-500 leading-normal max-w-xs mx-auto">
                  Necesitas estar conectado a internet para explorar y descargar rutinas de la comunidad.
                </p>
              </div>
            )}
          </div>
        )}
      </main>

      {/* BOTTOM NAVIGATION BAR (Persistente en vistas principales) */}
      {(view === 'dashboard' || view === 'progress' || view === 'nutrition' || view === 'history' || view === 'community') && (
        <nav 
          className="md:hidden fixed bottom-0 left-0 right-0 bg-slate-950/90 backdrop-blur-lg border-t border-slate-900 px-4 py-2 flex items-center justify-around z-30"
          style={{ paddingBottom: 'max(0.5rem, env(safe-area-inset-bottom))' }}
        >
          <button
            onClick={() => setView('dashboard')}
            className={`flex flex-col items-center gap-0.5 cursor-pointer transition-colors ${
              view === 'dashboard' ? 'text-emerald-400' : 'text-slate-500 hover:text-slate-300'
            }`}
          >
            <Dumbbell className="w-5 h-5" />
            <span className="text-[10px] font-bold">Rutinas</span>
          </button>
          
          <button
            onClick={() => setView('progress')}
            className={`flex flex-col items-center gap-0.5 cursor-pointer transition-colors ${
              view === 'progress' ? 'text-emerald-400' : 'text-slate-500 hover:text-slate-300'
            }`}
          >
            <TrendingUp className="w-5 h-5" />
            <span className="text-[10px] font-bold">Progreso</span>
          </button>

          <button
            onClick={() => setView('nutrition')}
            className={`flex flex-col items-center gap-0.5 cursor-pointer transition-colors ${
              view === 'nutrition' ? 'text-emerald-400' : 'text-slate-500 hover:text-slate-300'
            }`}
          >
            <Utensils className="w-5 h-5" />
            <span className="text-[10px] font-bold">Nutrición</span>
          </button>

          {workoutRoutine && (
            <button
              onClick={() => setView('workout')}
              className="flex flex-col items-center gap-0.5 cursor-pointer transition-colors text-emerald-400 relative"
            >
              <span className="absolute -top-1 right-2 w-2 h-2 rounded-full bg-emerald-400 animate-ping"></span>
              <TrendingUp className="w-5 h-5 animate-pulse" />
              <span className="text-[10px] font-black">En Curso</span>
            </button>
          )}

          <button
            onClick={() => setView('community')}
            className={`flex flex-col items-center gap-0.5 cursor-pointer transition-colors ${
              view === 'community' ? 'text-emerald-400' : 'text-slate-500 hover:text-slate-300'
            }`}
          >
            <Sparkles className="w-5 h-5" />
            <span className="text-[10px] font-bold">Comunidad</span>
          </button>

          <button
            onClick={() => setView('history')}
            className={`flex flex-col items-center gap-0.5 cursor-pointer transition-colors ${
              view === 'history' ? 'text-emerald-400' : 'text-slate-500 hover:text-slate-300'
            }`}
          >
            <Calendar className="w-5 h-5" />
            <span className="text-[10px] font-bold">Historial</span>
          </button>
        </nav>
      )}

      {/* MODAL DE PERFIL ESTILO NETFLIX */}
      {showProfileModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-fade-in">
          <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-2xl relative overflow-hidden space-y-6 max-h-[90vh] overflow-y-auto">
            {/* Header del Modal */}
            <div className="flex justify-between items-center pb-3 border-b border-slate-800">
              <h3 className="text-base font-bold text-white">Perfil de Atleta</h3>
              <button
                onClick={() => setShowProfileModal(false)}
                className="p-1 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Netflix Avatar y Datos Generales */}
            <div className="flex flex-col items-center text-center space-y-3">
              <div className="w-20 h-20 rounded-2xl bg-gradient-to-tr from-emerald-600 to-emerald-400 flex items-center justify-center shadow-lg shadow-emerald-500/10 relative overflow-hidden">
                <svg viewBox="0 0 32 32" className="w-14 h-14 fill-slate-950 opacity-95">
                  <circle cx="10" cy="11" r="2.5" />
                  <circle cx="22" cy="11" r="2.5" />
                  <path d="M 6 18 C 6 18, 9 24, 16 24 C 23 24, 26 18, 26 18" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" fill="none" />
                </svg>
              </div>
              <div>
                <h4 className="text-lg font-black text-white">{profile?.name || 'Atleta'}</h4>
                <p className="text-xs text-slate-450 font-medium">{user?.email}</p>
                {profile?.birth_date ? (
                  <p className="text-xs text-emerald-400 font-bold mt-1">
                    {calculateAge(profile.birth_date)} años
                  </p>
                ) : (
                  <p className="text-xs text-amber-500 font-semibold mt-1">
                    Edad sin definir (añade tu nacimiento)
                  </p>
                )}
              </div>
            </div>

            {/* Inputs de Edición de Perfil */}
            <div className="space-y-4 pt-2">
              <div className="space-y-1.5">
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider">Nombre del Atleta</label>
                <input
                  type="text"
                  placeholder="Tu Nombre"
                  value={profileNameInput}
                  onChange={e => setProfileNameInput(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-emerald-500/50"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider">Fecha de Nacimiento</label>
                <input
                  type="date"
                  value={profileBirthDateInput}
                  onChange={e => setProfileBirthDateInput(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-emerald-500/50 text-center"
                />
                {profileBirthDateInput && (
                  <p className="text-[10px] text-slate-500 mt-1">
                    Edad calculada: {calculateAge(profileBirthDateInput) ?? 'Desconocida'} años
                  </p>
                )}
              </div>

              <button
                onClick={handleSaveUserProfile}
                disabled={isSavingProfile}
                className="w-full bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold py-2.5 px-4 rounded-xl flex items-center justify-center gap-1.5 transition-all shadow-md shadow-emerald-500/10 cursor-pointer text-xs"
              >
                <Save className="w-4 h-4" /> Guardar Cambios
              </button>
            </div>

            {/* Sección Cambiar Contraseña */}
            <div className="border-t border-slate-800 pt-4 space-y-3">
              <h4 className="text-xs font-bold text-slate-450 uppercase tracking-widest px-1">Seguridad</h4>
              
              <div className="space-y-3 bg-slate-950/40 p-4 rounded-2xl border border-slate-850">
                <p className="text-[10px] text-slate-400 leading-normal">
                  Puedes cambiar tu contraseña de acceso a continuación (mínimo 6 caracteres).
                </p>
                <div className="space-y-2">
                  <input
                    type="password"
                    placeholder="Nueva contraseña"
                    value={newPasswordInput}
                    onChange={e => setNewPasswordInput(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-850 rounded-xl px-3.5 py-2 text-xs text-white focus:outline-none focus:border-emerald-500/50"
                  />
                  <input
                    type="password"
                    placeholder="Confirmar nueva contraseña"
                    value={confirmNewPasswordInput}
                    onChange={e => setConfirmNewPasswordInput(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-850 rounded-xl px-3.5 py-2 text-xs text-white focus:outline-none focus:border-emerald-500/50"
                  />
                </div>

                {passwordChangeError && (
                  <p className="text-[10px] text-rose-455 text-center font-medium leading-tight">{passwordChangeError}</p>
                )}

                {passwordChangeSuccess && (
                  <p className="text-[10px] text-emerald-400 text-center font-semibold leading-tight">¡Contraseña actualizada con éxito!</p>
                )}

                <button
                  onClick={() => handleUpdatePassword(false)}
                  disabled={isSavingPassword}
                  className="w-full bg-slate-900 hover:bg-slate-800 text-slate-300 hover:text-white border border-slate-800 hover:border-emerald-500/30 text-xs font-semibold py-2 rounded-xl transition-all cursor-pointer flex items-center justify-center gap-1.5"
                >
                  <Lock className="w-3.5 h-3.5" /> Actualizar Contraseña
                </button>
              </div>
            </div>

            {/* Botón de Cerrar Sesión */}
            <div className="border-t border-slate-800 pt-4">
              <button
                onClick={handleSignOut}
                className="w-full bg-rose-500/10 hover:bg-rose-550/20 text-rose-400 border border-rose-500/20 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5"
              >
                Cerrar Sesión
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL DE TÉCNICA E ILUSTRACIÓN COMPLETA (SIN RECORTES) */}
      {previewExerciseImage && (
        <div 
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-md animate-fade-in"
          onClick={() => setPreviewExerciseImage(null)}
        >
          <div 
            className="w-full max-w-lg bg-slate-900 border border-slate-800 rounded-3xl p-5 sm:p-6 shadow-2xl relative overflow-hidden space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header del Modal */}
            <div className="flex items-start justify-between gap-3 pb-2 border-b border-slate-800">
              <div>
                <span className="text-[10px] font-black uppercase tracking-wider text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-md border border-emerald-500/20">
                  {previewExerciseImage.muscleGroup} • Técnica & Postura
                </span>
                <h3 className="text-lg sm:text-xl font-extrabold text-white mt-1.5 leading-tight">
                  {previewExerciseImage.name}
                </h3>
              </div>
              <button
                onClick={() => setPreviewExerciseImage(null)}
                className="w-8 h-8 rounded-xl bg-slate-950 border border-slate-800 text-slate-400 hover:text-white flex items-center justify-center transition-all cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Contenedor de la Imagen: COMPLETA, SIN RECORTES */}
            <div className="w-full h-72 sm:h-80 bg-slate-950 rounded-2xl border border-slate-800/80 p-3 flex items-center justify-center overflow-hidden relative">
              <img 
                src={previewExerciseImage.imageUrl} 
                alt={previewExerciseImage.name}
                className="max-w-full max-h-full object-contain"
              />
            </div>

            {/* Consejos de postura y botón de volver */}
            <div className="bg-slate-950/60 p-3 rounded-xl border border-slate-800/60 text-xs text-slate-400 space-y-1">
              <p className="font-semibold text-slate-300">💡 Indicaciones clave:</p>
              <p>Mantén el rango de movimiento completo, controla la fase de bajada (excéntrica) y cuida la respiración durante cada repetición.</p>
            </div>

            <button
              onClick={() => setPreviewExerciseImage(null)}
              className="w-full bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold py-2.5 px-4 rounded-xl text-xs transition-all shadow-md shadow-emerald-500/10 cursor-pointer"
            >
              Volver a las series
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
