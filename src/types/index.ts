export type PetType = 'Dog' | 'Cat' | 'Bird' | 'Rabbit' | 'Other';
export type PetGender = 'Male' | 'Female';

export interface VaccinationRecord {
  id: string;
  name: string;
  status: 'Up to Date' | 'Due Soon' | 'Scheduled';
  lastDate: string;
  nextDue: string;
}

export interface MedicalRecord {
  id: string;
  title: string;
  date: string;
  clinic: string;
  notes: string;
}

export interface MedicationReminder {
  id: string;
  name: string;
  dosage: string;
  schedule: string;
  nextDue: string;
}

export interface Pet {
  id: string;
  name: string;
  type: PetType;
  breed: string;
  age: string;
  gender: PetGender;
  weight: string;
  avatarIndex: number;
  healthSummary: string;
  dietaryNotes: string;
  vaccinations: VaccinationRecord[];
  medicalHistory: MedicalRecord[];
  medications: MedicationReminder[];
  isSample?: boolean;
}

export type ReminderKind = 'vaccination' | 'appointment' | 'medication';

export interface Reminder {
  id: string;
  petId: string;
  petName: string;
  kind: ReminderKind;
  title: string;
  subtitle: string;
  dueLabel: string;
  completed: boolean;
}

export type ServiceCategory =
  | 'All'
  | 'Veterinarians'
  | 'Grooming'
  | 'Pet Stores'
  | 'Parks';

export interface ServiceItem {
  id: string;
  name: string;
  category: Exclude<ServiceCategory, 'All'>;
  rating: number;
  reviewCount: number;
  areaLabel: string;
  hoursLabel: string;
  phone: string;
  address: string;
  description: string;
  highlights: string[];
  isSample: true;
}

export type PostCategory =
  | 'All'
  | 'Moments'
  | 'Playdates'
  | 'Health Tips'
  | 'Adoption';

export interface PostComment {
  id: string;
  author: string;
  text: string;
  timeAgo: string;
}

export interface CommunityPost {
  id: string;
  authorName: string;
  petName: string;
  petBreed: string;
  petType: PetType;
  category: Exclude<PostCategory, 'All'>;
  timeAgo: string;
  content: string;
  photoLabel: string;
  photoAccentIndex: number;
  likes: number;
  likedByMe: boolean;
  commentCount: number;
  comments: PostComment[];
}

export interface UserProfile {
  id: string;
  fullName: string;
  email: string;
  cityLabel: string;
  isDemoSession: boolean;
}
