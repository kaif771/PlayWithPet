export * from './appointment';
export * from './firestore';
export * from './healthRecord';
export * from './media';
export * from './medication';
export * from './pet';
export * from './vaccination';

import type { PetType } from './pet';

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
  routeTarget?: 'vaccinations' | 'appointments' | 'medications';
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
  uid: string;
  fullName: string;
  displayName: string | null;
  email: string;
  photoURL: string | null;
  provider: string;
  accountStatus: 'active' | 'suspended' | 'pending_review';
}
