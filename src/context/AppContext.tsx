import AsyncStorage from '@react-native-async-storage/async-storage';
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';

import { MOCK_POSTS } from '@/data/mockPosts';
import { getDatabase, insertBrunoDemoSample } from '@/database/database';
import * as appointmentRepo from '@/database/repositories/appointmentRepository';
import * as healthRecordRepo from '@/database/repositories/healthRecordRepository';
import * as medicationRepo from '@/database/repositories/medicationRepository';
import * as petRepo from '@/database/repositories/petRepository';
import * as vaccinationRepo from '@/database/repositories/vaccinationRepository';
import { deleteManagedMediaFile } from '@/services/imageService';
import {
  cancelMultipleNotifications,
  cancelScheduledNotification,
  configureNotifications,
  getNotificationPermissionStatus,
  requestNotificationPermission,
  scheduleReminderNotification,
} from '@/services/notificationService';
import {
  Appointment,
  AppointmentStatus,
  CommunityPost,
  CreateAppointmentInput,
  CreateHealthRecordInput,
  CreateMedicationInput,
  CreatePetInput,
  CreateVaccinationInput,
  HealthRecord,
  Medication,
  Pet,
  PetType,
  PostCategory,
  Reminder,
  UpdateAppointmentInput,
  UpdateHealthRecordInput,
  UpdateMedicationInput,
  UpdatePetInput,
  UpdateVaccinationInput,
  UserProfile,
  Vaccination,
} from '@/types';
import {
  combineDateAndTime,
  formatDisplayDate,
  formatDisplayTime,
  getTodayIsoDate,
  isAppointmentUpcoming,
  isMedicationActive,
} from '@/utils/dateUtils';

const STORAGE_KEYS = {
  ONBOARDING: '@petpal_connect_onboarding_v1',
  SESSION: '@petpal_connect_demo_session_v1',
} as const;

export interface CreatePostInput {
  content: string;
  category: Exclude<PostCategory, 'All'>;
  petName: string;
  petBreed: string;
  petType: PetType;
}

export interface SaveReminderFeedback {
  reminderNote: string | null;
}

interface AppContextValue {
  isHydrated: boolean;
  dbError: string | null;
  hasCompletedOnboarding: boolean;
  user: UserProfile | null;
  pets: Pet[];
  vaccinations: Vaccination[];
  medications: Medication[];
  appointments: Appointment[];
  reminders: Reminder[];
  posts: CommunityPost[];
  notificationsEnabled: boolean;
  notificationPermissionGranted: boolean;
  refreshHealthData: () => Promise<void>;
  completeOnboarding: () => Promise<void>;
  resetOnboarding: () => Promise<void>;
  loginDemo: (email: string) => Promise<void>;
  registerDemo: (fullName: string, email: string) => Promise<void>;
  logoutDemo: () => Promise<void>;
  addPet: (input: CreatePetInput) => Promise<Pet>;
  updatePet: (petId: string, updates: UpdatePetInput) => Promise<Pet>;
  deletePet: (petId: string) => Promise<void>;
  restoreDemoPet: () => Promise<boolean>;
  getHealthRecordsForPet: (petId: string) => Promise<HealthRecord[]>;
  addHealthRecord: (input: CreateHealthRecordInput) => Promise<HealthRecord>;
  editHealthRecord: (
    id: string,
    updates: UpdateHealthRecordInput
  ) => Promise<HealthRecord>;
  removeHealthRecord: (id: string) => Promise<void>;
  addVaccination: (
    input: Omit<CreateVaccinationInput, 'notificationId'>,
    petName: string
  ) => Promise<{ record: Vaccination } & SaveReminderFeedback>;
  editVaccination: (
    existing: Vaccination,
    updates: Omit<UpdateVaccinationInput, 'notificationId'>,
    petName: string
  ) => Promise<{ record: Vaccination } & SaveReminderFeedback>;
  removeVaccination: (vaccination: Vaccination) => Promise<void>;
  addMedication: (
    input: Omit<CreateMedicationInput, 'notificationId'>,
    petName: string
  ) => Promise<{ record: Medication } & SaveReminderFeedback>;
  editMedication: (
    existing: Medication,
    updates: Omit<UpdateMedicationInput, 'notificationId'>,
    petName: string
  ) => Promise<{ record: Medication } & SaveReminderFeedback>;
  removeMedication: (medication: Medication) => Promise<void>;
  addAppointment: (
    input: Omit<CreateAppointmentInput, 'notificationId'>,
    petName: string
  ) => Promise<{ record: Appointment } & SaveReminderFeedback>;
  editAppointment: (
    existing: Appointment,
    updates: Omit<UpdateAppointmentInput, 'notificationId'>,
    petName: string
  ) => Promise<{ record: Appointment } & SaveReminderFeedback>;
  changeAppointmentStatus: (
    existing: Appointment,
    status: AppointmentStatus
  ) => Promise<Appointment>;
  removeAppointment: (appointment: Appointment) => Promise<void>;
  toggleLikePost: (postId: string) => void;
  createPost: (input: CreatePostInput) => void;
  addComment: (postId: string, text: string) => void;
  toggleReminderCompleted: (reminderId: string) => void;
  toggleNotifications: () => Promise<void>;
}

const AppContext = createContext<AppContextValue | undefined>(undefined);

function deriveNameFromEmail(email: string): string {
  const localPart = email.split('@')[0] || 'Alex';
  const cleaned = localPart.replace(/[._-]+/g, ' ').trim();
  if (!cleaned) return 'Alex Morgan';
  return cleaned
    .split(' ')
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

function buildReminderFeedback(
  resultStatus: 'scheduled' | 'past_date' | 'permission_denied' | 'unsupported' | 'error'
): string | null {
  switch (resultStatus) {
    case 'scheduled':
      return null;
    case 'past_date':
      return 'Saved record, but skipped notification because the reminder date/time is in the past.';
    case 'permission_denied':
      return 'Saved record, but notification permission is disabled on this device. You can enable notifications in device settings.';
    case 'unsupported':
      return 'Saved record. Local notifications are only scheduled on Android and iOS devices.';
    case 'error':
      return 'Saved record, though the local notification could not be scheduled on this device.';
  }
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [isHydrated, setIsHydrated] = useState(false);
  const [dbError, setDbError] = useState<string | null>(null);
  const [hasCompletedOnboarding, setHasCompletedOnboarding] = useState(false);
  const [user, setUser] = useState<UserProfile | null>(null);

  const [pets, setPets] = useState<Pet[]>([]);
  const [vaccinations, setVaccinations] = useState<Vaccination[]>([]);
  const [medications, setMedications] = useState<Medication[]>([]);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [completedReminderIds, setCompletedReminderIds] = useState<
    Record<string, boolean>
  >({});

  const [posts, setPosts] = useState<CommunityPost[]>(MOCK_POSTS);
  const [notificationsEnabled, setNotificationsEnabled] = useState(true);
  const [notificationPermissionGranted, setNotificationPermissionGranted] =
    useState(false);

  const loadDatabaseState = useCallback(async () => {
    const [allPets, allVacs, allMeds, allAppts] = await Promise.all([
      petRepo.getAllPets(),
      vaccinationRepo.getAllVaccinations(),
      medicationRepo.getAllMedications(),
      appointmentRepo.getAllAppointments(),
    ]);
    setPets(allPets);
    setVaccinations(allVacs);
    setMedications(allMeds);
    setAppointments(allAppts);
  }, []);

  useEffect(() => {
    let active = true;
    configureNotifications();

    async function hydrate() {
      try {
        const [onboardingValue, sessionValue, permStatus] = await Promise.all([
          AsyncStorage.getItem(STORAGE_KEYS.ONBOARDING),
          AsyncStorage.getItem(STORAGE_KEYS.SESSION),
          getNotificationPermissionStatus(),
        ]);
        if (!active) return;

        setHasCompletedOnboarding(onboardingValue === 'true');
        setNotificationPermissionGranted(permStatus.granted);

        if (sessionValue) {
          const parsed = JSON.parse(sessionValue) as UserProfile;
          if (parsed && parsed.email) {
            setUser(parsed);
          }
        }

        await getDatabase();
        if (!active) return;
        await loadDatabaseState();
      } catch (err) {
        if (active) {
          setDbError(
            err instanceof Error
              ? err.message
              : 'Failed to initialize local pet database.'
          );
        }
      } finally {
        if (active) {
          setIsHydrated(true);
        }
      }
    }

    hydrate();
    return () => {
      active = false;
    };
  }, [loadDatabaseState]);

  const refreshHealthData = useCallback(async () => {
    await loadDatabaseState();
  }, [loadDatabaseState]);

  const completeOnboarding = useCallback(async () => {
    setHasCompletedOnboarding(true);
    try {
      await AsyncStorage.setItem(STORAGE_KEYS.ONBOARDING, 'true');
    } catch {
      // Non-blocking
    }
  }, []);

  const resetOnboarding = useCallback(async () => {
    setHasCompletedOnboarding(false);
    try {
      await AsyncStorage.removeItem(STORAGE_KEYS.ONBOARDING);
    } catch {
      // Non-blocking
    }
  }, []);

  const loginDemo = useCallback(async (email: string) => {
    const trimmedEmail = email.trim().toLowerCase();
    const demoUser: UserProfile = {
      id: 'demo-user-1',
      fullName: deriveNameFromEmail(trimmedEmail),
      email: trimmedEmail,
      cityLabel: 'Oakwood Neighborhood (Demo)',
      isDemoSession: true,
    };
    setUser(demoUser);
    try {
      await AsyncStorage.setItem(STORAGE_KEYS.SESSION, JSON.stringify(demoUser));
    } catch {
      // Non-blocking
    }
  }, []);

  const registerDemo = useCallback(async (fullName: string, email: string) => {
    const demoUser: UserProfile = {
      id: `demo-user-${Date.now()}`,
      fullName: fullName.trim(),
      email: email.trim().toLowerCase(),
      cityLabel: 'Oakwood Neighborhood (Demo)',
      isDemoSession: true,
    };
    setUser(demoUser);
    try {
      await AsyncStorage.setItem(STORAGE_KEYS.SESSION, JSON.stringify(demoUser));
    } catch {
      // Non-blocking
    }
  }, []);

  const logoutDemo = useCallback(async () => {
    setUser(null);
    try {
      await AsyncStorage.removeItem(STORAGE_KEYS.SESSION);
    } catch {
      // Non-blocking
    }
  }, []);

  const addPet = useCallback(
    async (input: CreatePetInput): Promise<Pet> => {
      const created = await petRepo.createPet(input);
      await loadDatabaseState();
      return created;
    },
    [loadDatabaseState]
  );

  const updatePet = useCallback(
    async (petId: string, updates: UpdatePetInput): Promise<Pet> => {
      const existing = pets.find((p) => p.id === petId);
      const updated = await petRepo.updatePet(petId, updates);
      if (
        existing?.photoUri &&
        existing.photoUri !== (updates.photoUri ?? null)
      ) {
        deleteManagedMediaFile(existing.photoUri);
      }
      await loadDatabaseState();
      return updated;
    },
    [pets, loadDatabaseState]
  );

  const deletePet = useCallback(
    async (petId: string): Promise<void> => {
      const cleanup = await petRepo.getPetCleanupAssets(petId);
      await cancelMultipleNotifications(cleanup.notificationIds);
      deleteManagedMediaFile(cleanup.photoUri);
      cleanup.attachmentUris.forEach((uri) => deleteManagedMediaFile(uri));
      await petRepo.deletePet(petId);
      await loadDatabaseState();
    },
    [loadDatabaseState]
  );

  const restoreDemoPet = useCallback(async (): Promise<boolean> => {
    const inserted = await insertBrunoDemoSample();
    await loadDatabaseState();
    return inserted;
  }, [loadDatabaseState]);

  const getHealthRecordsForPet = useCallback(async (petId: string) => {
    return healthRecordRepo.getHealthRecordsByPet(petId);
  }, []);

  const addHealthRecord = useCallback(
    async (input: CreateHealthRecordInput): Promise<HealthRecord> => {
      return healthRecordRepo.createHealthRecord(input);
    },
    []
  );

  const editHealthRecord = useCallback(
    async (
      id: string,
      updates: UpdateHealthRecordInput
    ): Promise<HealthRecord> => {
      const existing = await healthRecordRepo.getHealthRecordById(id);
      const updated = await healthRecordRepo.updateHealthRecord(id, updates);
      if (
        existing?.attachmentUri &&
        existing.attachmentUri !== (updates.attachmentUri ?? null)
      ) {
        deleteManagedMediaFile(existing.attachmentUri);
      }
      return updated;
    },
    []
  );

  const removeHealthRecord = useCallback(async (id: string): Promise<void> => {
    const existing = await healthRecordRepo.getHealthRecordById(id);
    if (existing?.attachmentUri) {
      deleteManagedMediaFile(existing.attachmentUri);
    }
    await healthRecordRepo.deleteHealthRecord(id);
  }, []);

  const addVaccination = useCallback(
    async (
      input: Omit<CreateVaccinationInput, 'notificationId'>,
      petName: string
    ) => {
      let notificationId: string | null = null;
      let reminderNote: string | null = null;

      if (input.reminderEnabled && notificationsEnabled && input.nextDueDate) {
        const triggerDate = combineDateAndTime(input.nextDueDate, '09:00');
        if (triggerDate) {
          const res = await scheduleReminderNotification({
            title: `${petName}: ${input.vaccineName}`,
            body: `Vaccination due date (${formatDisplayDate(input.nextDueDate)}).`,
            triggerDate,
            data: { petId: input.petId, kind: 'vaccination' },
          });
          if (res.status === 'scheduled') {
            notificationId = res.notificationId;
            setNotificationPermissionGranted(true);
          } else {
            reminderNote = buildReminderFeedback(res.status);
          }
        }
      }

      const record = await vaccinationRepo.createVaccination({
        ...input,
        notificationId,
      });
      await loadDatabaseState();
      return { record, reminderNote };
    },
    [notificationsEnabled, loadDatabaseState]
  );

  const editVaccination = useCallback(
    async (
      existing: Vaccination,
      updates: Omit<UpdateVaccinationInput, 'notificationId'>,
      petName: string
    ) => {
      await cancelScheduledNotification(existing.notificationId);

      let notificationId: string | null = null;
      let reminderNote: string | null = null;

      if (
        updates.reminderEnabled &&
        notificationsEnabled &&
        updates.nextDueDate
      ) {
        const triggerDate = combineDateAndTime(updates.nextDueDate, '09:00');
        if (triggerDate) {
          const res = await scheduleReminderNotification({
            title: `${petName}: ${updates.vaccineName}`,
            body: `Vaccination due date (${formatDisplayDate(updates.nextDueDate)}).`,
            triggerDate,
            data: { petId: existing.petId, kind: 'vaccination' },
          });
          if (res.status === 'scheduled') {
            notificationId = res.notificationId;
            setNotificationPermissionGranted(true);
          } else {
            reminderNote = buildReminderFeedback(res.status);
          }
        }
      }

      const record = await vaccinationRepo.updateVaccination(existing.id, {
        ...updates,
        notificationId,
      });
      await loadDatabaseState();
      return { record, reminderNote };
    },
    [notificationsEnabled, loadDatabaseState]
  );

  const removeVaccination = useCallback(
    async (vaccination: Vaccination) => {
      await cancelScheduledNotification(vaccination.notificationId);
      await vaccinationRepo.deleteVaccination(vaccination.id);
      await loadDatabaseState();
    },
    [loadDatabaseState]
  );

  const addMedication = useCallback(
    async (
      input: Omit<CreateMedicationInput, 'notificationId'>,
      petName: string
    ) => {
      let notificationId: string | null = null;
      let reminderNote: string | null = null;

      if (input.reminderEnabled && notificationsEnabled) {
        const today = getTodayIsoDate();
        const targetDateStr =
          input.startDate >= today ? input.startDate : today;
        const triggerDate = combineDateAndTime(
          targetDateStr,
          input.reminderTime || '09:00'
        );
        if (triggerDate) {
          const res = await scheduleReminderNotification({
            title: `${petName}: ${input.medicationName}`,
            body: `Medication reminder (${input.dosage} • ${input.frequency}).`,
            triggerDate,
            data: { petId: input.petId, kind: 'medication' },
          });
          if (res.status === 'scheduled') {
            notificationId = res.notificationId;
            setNotificationPermissionGranted(true);
          } else {
            reminderNote = buildReminderFeedback(res.status);
          }
        }
      }

      const record = await medicationRepo.createMedication({
        ...input,
        notificationId,
      });
      await loadDatabaseState();
      return { record, reminderNote };
    },
    [notificationsEnabled, loadDatabaseState]
  );

  const editMedication = useCallback(
    async (
      existing: Medication,
      updates: Omit<UpdateMedicationInput, 'notificationId'>,
      petName: string
    ) => {
      await cancelScheduledNotification(existing.notificationId);

      let notificationId: string | null = null;
      let reminderNote: string | null = null;

      if (updates.reminderEnabled && notificationsEnabled) {
        const today = getTodayIsoDate();
        const targetDateStr =
          updates.startDate >= today ? updates.startDate : today;
        const triggerDate = combineDateAndTime(
          targetDateStr,
          updates.reminderTime || '09:00'
        );
        if (triggerDate) {
          const res = await scheduleReminderNotification({
            title: `${petName}: ${updates.medicationName}`,
            body: `Medication reminder (${updates.dosage} • ${updates.frequency}).`,
            triggerDate,
            data: { petId: existing.petId, kind: 'medication' },
          });
          if (res.status === 'scheduled') {
            notificationId = res.notificationId;
            setNotificationPermissionGranted(true);
          } else {
            reminderNote = buildReminderFeedback(res.status);
          }
        }
      }

      const record = await medicationRepo.updateMedication(existing.id, {
        ...updates,
        notificationId,
      });
      await loadDatabaseState();
      return { record, reminderNote };
    },
    [notificationsEnabled, loadDatabaseState]
  );

  const removeMedication = useCallback(
    async (medication: Medication) => {
      await cancelScheduledNotification(medication.notificationId);
      await medicationRepo.deleteMedication(medication.id);
      await loadDatabaseState();
    },
    [loadDatabaseState]
  );

  const addAppointment = useCallback(
    async (
      input: Omit<CreateAppointmentInput, 'notificationId'>,
      petName: string
    ) => {
      let notificationId: string | null = null;
      let reminderNote: string | null = null;

      if (
        input.reminderEnabled &&
        notificationsEnabled &&
        (input.status ?? 'Scheduled') === 'Scheduled'
      ) {
        const triggerDate = combineDateAndTime(
          input.appointmentDate,
          input.appointmentTime
        );
        if (triggerDate) {
          const res = await scheduleReminderNotification({
            title: `${petName}: ${input.appointmentTitle}`,
            body: `${input.clinicName ? `${input.clinicName} • ` : ''}${formatDisplayDate(
              input.appointmentDate
            )} at ${formatDisplayTime(input.appointmentTime)}`,
            triggerDate,
            data: { petId: input.petId, kind: 'appointment' },
          });
          if (res.status === 'scheduled') {
            notificationId = res.notificationId;
            setNotificationPermissionGranted(true);
          } else {
            reminderNote = buildReminderFeedback(res.status);
          }
        }
      }

      const record = await appointmentRepo.createAppointment({
        ...input,
        notificationId,
      });
      await loadDatabaseState();
      return { record, reminderNote };
    },
    [notificationsEnabled, loadDatabaseState]
  );

  const editAppointment = useCallback(
    async (
      existing: Appointment,
      updates: Omit<UpdateAppointmentInput, 'notificationId'>,
      petName: string
    ) => {
      await cancelScheduledNotification(existing.notificationId);

      let notificationId: string | null = null;
      let reminderNote: string | null = null;

      if (
        updates.reminderEnabled &&
        notificationsEnabled &&
        updates.status === 'Scheduled'
      ) {
        const triggerDate = combineDateAndTime(
          updates.appointmentDate,
          updates.appointmentTime
        );
        if (triggerDate) {
          const res = await scheduleReminderNotification({
            title: `${petName}: ${updates.appointmentTitle}`,
            body: `${updates.clinicName ? `${updates.clinicName} • ` : ''}${formatDisplayDate(
              updates.appointmentDate
            )} at ${formatDisplayTime(updates.appointmentTime)}`,
            triggerDate,
            data: { petId: existing.petId, kind: 'appointment' },
          });
          if (res.status === 'scheduled') {
            notificationId = res.notificationId;
            setNotificationPermissionGranted(true);
          } else {
            reminderNote = buildReminderFeedback(res.status);
          }
        }
      }

      const record = await appointmentRepo.updateAppointment(existing.id, {
        ...updates,
        notificationId,
      });
      await loadDatabaseState();
      return { record, reminderNote };
    },
    [notificationsEnabled, loadDatabaseState]
  );

  const changeAppointmentStatus = useCallback(
    async (
      existing: Appointment,
      status: AppointmentStatus
    ): Promise<Appointment> => {
      if (status !== 'Scheduled' && existing.notificationId) {
        await cancelScheduledNotification(existing.notificationId);
      }
      const updated = await appointmentRepo.updateAppointmentStatus(
        existing.id,
        status,
        status === 'Scheduled' ? existing.notificationId : null
      );
      await loadDatabaseState();
      return updated;
    },
    [loadDatabaseState]
  );

  const removeAppointment = useCallback(
    async (appointment: Appointment) => {
      await cancelScheduledNotification(appointment.notificationId);
      await appointmentRepo.deleteAppointment(appointment.id);
      await loadDatabaseState();
    },
    [loadDatabaseState]
  );

  const toggleLikePost = useCallback((postId: string) => {
    setPosts((prev) =>
      prev.map((post) => {
        if (post.id !== postId) return post;
        const nextLiked = !post.likedByMe;
        return {
          ...post,
          likedByMe: nextLiked,
          likes: nextLiked ? post.likes + 1 : Math.max(0, post.likes - 1),
        };
      })
    );
  }, []);

  const createPost = useCallback(
    (input: CreatePostInput) => {
      const authorName = user?.fullName || 'Alex Morgan';
      const newPost: CommunityPost = {
        id: `post-${Date.now()}`,
        authorName,
        petName: input.petName.trim() || 'Bruno',
        petBreed: input.petBreed.trim() || 'Golden Retriever',
        petType: input.petType,
        category: input.category,
        timeAgo: 'Just now',
        content: input.content.trim(),
        photoLabel: `${input.petName.trim() || 'Pet'} • ${input.category} snapshot`,
        photoAccentIndex: Math.floor(Math.random() * 5),
        likes: 0,
        likedByMe: false,
        commentCount: 0,
        comments: [],
      };
      setPosts((prev) => [newPost, ...prev]);
    },
    [user?.fullName]
  );

  const addComment = useCallback(
    (postId: string, text: string) => {
      const trimmed = text.trim();
      if (!trimmed) return;
      const author = user?.fullName || 'Alex Morgan';
      setPosts((prev) =>
        prev.map((post) => {
          if (post.id !== postId) return post;
          return {
            ...post,
            commentCount: post.commentCount + 1,
            comments: [
              ...post.comments,
              {
                id: `comment-${Date.now()}`,
                author,
                text: trimmed,
                timeAgo: 'Just now',
              },
            ],
          };
        })
      );
    },
    [user?.fullName]
  );

  const toggleReminderCompleted = useCallback((reminderId: string) => {
    setCompletedReminderIds((prev) => ({
      ...prev,
      [reminderId]: !prev[reminderId],
    }));
  }, []);

  const toggleNotifications = useCallback(async () => {
    const next = !notificationsEnabled;
    setNotificationsEnabled(next);
    if (next) {
      const res = await requestNotificationPermission();
      setNotificationPermissionGranted(res.granted);
    } else {
      const allIds = [
        ...vaccinations.map((v) => v.notificationId),
        ...medications.map((m) => m.notificationId),
        ...appointments.map((a) => a.notificationId),
      ];
      await cancelMultipleNotifications(allIds);
    }
  }, [notificationsEnabled, vaccinations, medications, appointments]);

  const reminders = useMemo<Reminder[]>(() => {
    const petNameById = new Map(pets.map((p) => [p.id, p.name]));
    const items: Reminder[] = [];

    vaccinations.forEach((v) => {
      if (v.status === 'Due soon' || v.status === 'Overdue') {
        items.push({
          id: `rem-vac-${v.id}`,
          petId: v.petId,
          petName: petNameById.get(v.petId) ?? 'Pet',
          kind: 'vaccination',
          title: v.vaccineName,
          subtitle:
            v.status === 'Overdue'
              ? `Overdue • ${v.veterinarianName || 'Vet check'}`
              : `Due soon • ${v.veterinarianName || 'Booster'}`,
          dueLabel: formatDisplayDate(v.nextDueDate),
          completed: Boolean(completedReminderIds[`rem-vac-${v.id}`]),
          routeTarget: 'vaccinations',
        });
      }
    });

    appointments.forEach((a) => {
      if (isAppointmentUpcoming(a)) {
        items.push({
          id: `rem-appt-${a.id}`,
          petId: a.petId,
          petName: petNameById.get(a.petId) ?? 'Pet',
          kind: 'appointment',
          title: a.appointmentTitle,
          subtitle: a.clinicName || a.veterinarianName || 'Vet Appointment',
          dueLabel: `${formatDisplayDate(a.appointmentDate)} • ${formatDisplayTime(
            a.appointmentTime
          )}`,
          completed: Boolean(completedReminderIds[`rem-appt-${a.id}`]),
          routeTarget: 'appointments',
        });
      }
    });

    medications.forEach((m) => {
      if (isMedicationActive(m)) {
        items.push({
          id: `rem-med-${m.id}`,
          petId: m.petId,
          petName: petNameById.get(m.petId) ?? 'Pet',
          kind: 'medication',
          title: m.medicationName,
          subtitle: `${m.dosage} • ${m.frequency}`,
          dueLabel: m.reminderTime
            ? formatDisplayTime(m.reminderTime)
            : 'Active',
          completed: Boolean(completedReminderIds[`rem-med-${m.id}`]),
          routeTarget: 'medications',
        });
      }
    });

    return items;
  }, [pets, vaccinations, appointments, medications, completedReminderIds]);

  const value = useMemo<AppContextValue>(
    () => ({
      isHydrated,
      dbError,
      hasCompletedOnboarding,
      user,
      pets,
      vaccinations,
      medications,
      appointments,
      reminders,
      posts,
      notificationsEnabled,
      notificationPermissionGranted,
      refreshHealthData,
      completeOnboarding,
      resetOnboarding,
      loginDemo,
      registerDemo,
      logoutDemo,
      addPet,
      updatePet,
      deletePet,
      restoreDemoPet,
      getHealthRecordsForPet,
      addHealthRecord,
      editHealthRecord,
      removeHealthRecord,
      addVaccination,
      editVaccination,
      removeVaccination,
      addMedication,
      editMedication,
      removeMedication,
      addAppointment,
      editAppointment,
      changeAppointmentStatus,
      removeAppointment,
      toggleLikePost,
      createPost,
      addComment,
      toggleReminderCompleted,
      toggleNotifications,
    }),
    [
      isHydrated,
      dbError,
      hasCompletedOnboarding,
      user,
      pets,
      vaccinations,
      medications,
      appointments,
      reminders,
      posts,
      notificationsEnabled,
      notificationPermissionGranted,
      refreshHealthData,
      completeOnboarding,
      resetOnboarding,
      loginDemo,
      registerDemo,
      logoutDemo,
      addPet,
      updatePet,
      deletePet,
      restoreDemoPet,
      getHealthRecordsForPet,
      addHealthRecord,
      editHealthRecord,
      removeHealthRecord,
      addVaccination,
      editVaccination,
      removeVaccination,
      addMedication,
      editMedication,
      removeMedication,
      addAppointment,
      editAppointment,
      changeAppointmentStatus,
      removeAppointment,
      toggleLikePost,
      createPost,
      addComment,
      toggleReminderCompleted,
      toggleNotifications,
    ]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useApp must be used inside an AppProvider');
  }
  return ctx;
}
