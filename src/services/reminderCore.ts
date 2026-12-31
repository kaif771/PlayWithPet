import type {
  Appointment,
  Medication,
  Pet,
  Reminder,
  Vaccination,
} from '@/types';
import {
  formatDisplayDate,
  formatDisplayTime,
  isAppointmentUpcoming,
  isMedicationActive,
} from '../utils/dateUtils';

const DEMO_PET_IDS = new Set(['pet-bruno-demo']);
const DEMO_RECORD_PREFIXES = ['hr-demo-', 'vac-demo-', 'med-demo-', 'appt-demo-'];

export function isDemoPetForNotifications(
  pet: Pick<Pet, 'id' | 'isDemo'> | null | undefined
): boolean {
  if (!pet) return false;
  return Boolean(pet.isDemo) || DEMO_PET_IDS.has(pet.id);
}

export function isDemoRecordId(id: string | null | undefined): boolean {
  if (!id) return false;
  return DEMO_RECORD_PREFIXES.some((prefix) => id.startsWith(prefix));
}

export interface BuildCareRemindersInput {
  pets: Pet[];
  vaccinations: Vaccination[];
  appointments: Appointment[];
  medications: Medication[];
  completedReminderIds: Record<string, boolean>;
}

/**
 * Derives pet-care reminder notifications exclusively from genuine,
 * user-created pets and records. Demo pets (e.g. Bruno sample pet) and
 * seeded demo records are excluded so Notifications stay clean for real data.
 */
export function buildCareReminders({
  pets,
  vaccinations,
  appointments,
  medications,
  completedReminderIds,
}: BuildCareRemindersInput): Reminder[] {
  const realPetNameById = new Map<string, string>();
  pets.forEach((pet) => {
    if (!isDemoPetForNotifications(pet)) {
      realPetNameById.set(pet.id, pet.name);
    }
  });

  const items: Reminder[] = [];

  vaccinations.forEach((v) => {
    if (isDemoRecordId(v.id)) return;
    const petName = realPetNameById.get(v.petId);
    if (!petName) return;

    if (v.status === 'Due soon' || v.status === 'Overdue') {
      items.push({
        id: `rem-vac-${v.id}`,
        petId: v.petId,
        petName,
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
    if (isDemoRecordId(a.id)) return;
    const petName = realPetNameById.get(a.petId);
    if (!petName) return;

    if (isAppointmentUpcoming(a)) {
      items.push({
        id: `rem-appt-${a.id}`,
        petId: a.petId,
        petName,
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
    if (isDemoRecordId(m.id)) return;
    const petName = realPetNameById.get(m.petId);
    if (!petName) return;

    if (isMedicationActive(m)) {
      items.push({
        id: `rem-med-${m.id}`,
        petId: m.petId,
        petName,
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
}
