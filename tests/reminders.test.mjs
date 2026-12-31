import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test from 'node:test';

const require = createRequire(import.meta.url);
const { buildCareReminders } = require('../.tmp-test/services/reminderCore.js');
const { addDaysToIsoDate, getTodayIsoDate } = require('../.tmp-test/utils/dateUtils.js');

test('1. Care notifications exclude demo pet and seeded demo records completely', () => {
  const today = getTodayIsoDate();
  const futureDate = addDaysToIsoDate(today, 10);

  const demoPet = {
    id: 'pet-bruno-demo',
    name: 'Bruno',
    species: 'Dog',
    breed: 'Golden Retriever',
    dateOfBirth: '2024-06-15',
    gender: 'Male',
    weight: 29.5,
    weightUnit: 'kg',
    color: 'Golden',
    photoUri: null,
    notes: 'Demo pet',
    isDemo: true,
    createdAt: today,
    updatedAt: today,
  };

  const result = buildCareReminders({
    pets: [demoPet],
    vaccinations: [
      {
        id: 'vac-demo-1',
        petId: 'pet-bruno-demo',
        vaccineName: 'DHPPi-L (5-in-1) Booster',
        administeredDate: today,
        nextDueDate: futureDate,
        veterinarianName: 'Dr. Hannah Ortiz',
        notes: null,
        status: 'Due soon',
        reminderEnabled: false,
        notificationId: null,
        createdAt: today,
      },
    ],
    appointments: [
      {
        id: 'appt-demo-1',
        petId: 'pet-bruno-demo',
        appointmentTitle: 'Dental Wellness Checkup (Sample)',
        clinicName: 'Paws & Claws Veterinary Clinic',
        veterinarianName: 'Dr. Hannah Ortiz',
        appointmentDate: futureDate,
        appointmentTime: '10:30',
        notes: null,
        status: 'Scheduled',
        reminderEnabled: false,
        notificationId: null,
        createdAt: today,
      },
    ],
    medications: [
      {
        id: 'med-demo-1',
        petId: 'pet-bruno-demo',
        medicationName: 'Heartgard Plus Chewable (Sample)',
        dosage: '1 chew',
        frequency: 'Monthly',
        startDate: today,
        endDate: futureDate,
        instructions: null,
        reminderEnabled: false,
        reminderTime: '19:00',
        notificationId: null,
        createdAt: today,
      },
    ],
    completedReminderIds: {},
  });

  assert.equal(result.length, 0);
});

test('2. Care notifications still include genuine user pets and track completion state', () => {
  const today = getTodayIsoDate();
  const futureDate = addDaysToIsoDate(today, 5);

  const realPet = {
    id: 'pet-real-1',
    name: 'Milo',
    species: 'Cat',
    breed: 'Domestic Shorthair',
    dateOfBirth: '2023-03-01',
    gender: 'Male',
    weight: 4.5,
    weightUnit: 'kg',
    color: 'Orange',
    photoUri: null,
    notes: null,
    isDemo: false,
    createdAt: today,
    updatedAt: today,
  };

  const result = buildCareReminders({
    pets: [realPet],
    vaccinations: [
      {
        id: 'vac-real-1',
        petId: 'pet-real-1',
        vaccineName: 'FVRCP Booster',
        administeredDate: today,
        nextDueDate: futureDate,
        veterinarianName: 'Dr. Lee',
        notes: null,
        status: 'Due soon',
        reminderEnabled: true,
        notificationId: 'notif-1',
        createdAt: today,
      },
    ],
    appointments: [
      {
        id: 'appt-real-1',
        petId: 'pet-real-1',
        appointmentTitle: 'Annual Exam',
        clinicName: 'City Vet',
        veterinarianName: 'Dr. Lee',
        appointmentDate: futureDate,
        appointmentTime: '14:00',
        notes: null,
        status: 'Scheduled',
        reminderEnabled: true,
        notificationId: 'notif-2',
        createdAt: today,
      },
    ],
    medications: [],
    completedReminderIds: { 'rem-vac-vac-real-1': true },
  });

  assert.equal(result.length, 2);
  assert.equal(result[0].petName, 'Milo');
  assert.equal(result[0].completed, true);
  assert.equal(result[1].petName, 'Milo');
  assert.equal(result[1].completed, false);
});
