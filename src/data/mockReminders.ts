import { Reminder } from '@/types';

export const MOCK_REMINDERS: Reminder[] = [
  {
    id: 'rem-1',
    petId: 'pet-bruno',
    petName: 'Bruno',
    kind: 'vaccination',
    title: 'DHPPi-L Booster Vaccination',
    subtitle: 'Annual core booster • Paws & Claws Clinic (Sample)',
    dueLabel: 'In 15 days',
    completed: false,
  },
  {
    id: 'rem-2',
    petId: 'pet-bruno',
    petName: 'Bruno',
    kind: 'appointment',
    title: 'Dental Wellness Checkup',
    subtitle: 'Dr. Hannah Ortiz • 10:30 AM (Sample)',
    dueLabel: 'Thu, 28 Dec',
    completed: false,
  },
  {
    id: 'rem-3',
    petId: 'pet-bruno',
    petName: 'Bruno',
    kind: 'medication',
    title: 'Heartgard Plus Chewable',
    subtitle: '1 monthly chewable tablet',
    dueLabel: '01 Jan',
    completed: false,
  },
];
