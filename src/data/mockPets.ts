import { Pet } from '@/types';

export const MOCK_PETS: Pet[] = [
  {
    id: 'pet-bruno',
    name: 'Bruno',
    type: 'Dog',
    breed: 'Golden Retriever',
    age: '2 years',
    gender: 'Male',
    weight: '29.5 kg',
    avatarIndex: 1,
    healthSummary:
      'Active, healthy coat, and strong appetite. Routine dental check recommended at next wellness visit.',
    dietaryNotes:
      'Twice-daily large-breed adult kibble (320g/day) with salmon oil supplement. Avoid chicken-fat treats.',
    vaccinations: [
      {
        id: 'vac-1',
        name: 'Rabies Booster',
        status: 'Up to Date',
        lastDate: '14 Mar 2026',
        nextDue: '14 Mar 2027',
      },
      {
        id: 'vac-2',
        name: 'DHPPi-L (5-in-1)',
        status: 'Due Soon',
        lastDate: '05 Jan 2026',
        nextDue: '05 Jan 2027',
      },
      {
        id: 'vac-3',
        name: 'Bordetella (Kennel Cough)',
        status: 'Up to Date',
        lastDate: '19 Aug 2026',
        nextDue: '19 Aug 2027',
      },
    ],
    medicalHistory: [
      {
        id: 'med-h-1',
        title: 'Annual Wellness & Hip Screening',
        date: '18 Oct 2026',
        clinic: 'Paws & Claws Veterinary Clinic (Sample)',
        notes: 'Joint mobility normal, heart and lungs clear, ideal body condition score (5/9).',
      },
      {
        id: 'med-h-2',
        title: 'Mild Seasonal Ear Cleaning',
        date: '02 Jul 2026',
        clinic: 'Greenfield Animal Care (Sample)',
        notes: 'Cleared mild moisture buildup after park swim; prescribed weekly ear rinse.',
      },
    ],
    medications: [
      {
        id: 'med-1',
        name: 'Heartgard Plus Chewable',
        dosage: '1 chew (23-45 kg)',
        schedule: 'Monthly on the 1st',
        nextDue: '01 Jan 2027',
      },
      {
        id: 'med-2',
        name: 'Omega-3 Coat Softgel',
        dosage: '1 capsule with dinner',
        schedule: 'Daily',
        nextDue: 'Today, 7:00 PM',
      },
    ],
    isSample: true,
  },
  {
    id: 'pet-luna',
    name: 'Luna',
    type: 'Cat',
    breed: 'British Shorthair',
    age: '3 years',
    gender: 'Female',
    weight: '4.4 kg',
    avatarIndex: 3,
    healthSummary:
      'Indoor cat with calm temperament and steady weight. Hydration intake looks great with water fountain.',
    dietaryNotes:
      'Grain-free indoor wet food morning and evening, plus measured dry kibble puzzle feeder.',
    vaccinations: [
      {
        id: 'vac-4',
        name: 'FVRCP Core Vaccine',
        status: 'Up to Date',
        lastDate: '10 May 2026',
        nextDue: '10 May 2027',
      },
      {
        id: 'vac-5',
        name: 'Rabies',
        status: 'Up to Date',
        lastDate: '10 May 2026',
        nextDue: '10 May 2027',
      },
    ],
    medicalHistory: [
      {
        id: 'med-h-3',
        title: 'Dental Tartar Check',
        date: '11 Sep 2026',
        clinic: 'Paws & Claws Veterinary Clinic (Sample)',
        notes: 'Healthy gums; continue enzymatic brushing twice a week.',
      },
    ],
    medications: [
      {
        id: 'med-3',
        name: 'Revolution Plus Topical',
        dosage: '1 pipette',
        schedule: 'Monthly on the 15th',
        nextDue: '15 Jan 2027',
      },
    ],
    isSample: true,
  },
];
