import AsyncStorage from '@react-native-async-storage/async-storage';
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';

import { MOCK_PETS } from '@/data/mockPets';
import { MOCK_POSTS } from '@/data/mockPosts';
import { MOCK_REMINDERS } from '@/data/mockReminders';
import {
  CommunityPost,
  Pet,
  PetGender,
  PetType,
  PostCategory,
  Reminder,
  UserProfile,
} from '@/types';

const STORAGE_KEYS = {
  ONBOARDING: '@petpal_connect_onboarding_v1',
  SESSION: '@petpal_connect_demo_session_v1',
} as const;

export interface AddPetInput {
  name: string;
  type: PetType;
  breed: string;
  age: string;
  gender: PetGender;
  weight: string;
  dietaryNotes?: string;
  healthSummary?: string;
}

export interface UpdatePetInput {
  name: string;
  type: PetType;
  breed: string;
  age: string;
  gender: PetGender;
  weight: string;
  dietaryNotes: string;
  healthSummary: string;
}

export interface CreatePostInput {
  content: string;
  category: Exclude<PostCategory, 'All'>;
  petName: string;
  petBreed: string;
  petType: PetType;
}

interface AppContextValue {
  isHydrated: boolean;
  hasCompletedOnboarding: boolean;
  user: UserProfile | null;
  pets: Pet[];
  posts: CommunityPost[];
  reminders: Reminder[];
  notificationsEnabled: boolean;
  completeOnboarding: () => Promise<void>;
  resetOnboarding: () => Promise<void>;
  loginDemo: (email: string) => Promise<void>;
  registerDemo: (fullName: string, email: string) => Promise<void>;
  logoutDemo: () => Promise<void>;
  addPet: (input: AddPetInput) => Pet;
  updatePet: (petId: string, updates: UpdatePetInput) => void;
  deletePet: (petId: string) => void;
  toggleLikePost: (postId: string) => void;
  createPost: (input: CreatePostInput) => void;
  addComment: (postId: string, text: string) => void;
  toggleReminderCompleted: (reminderId: string) => void;
  toggleNotifications: () => void;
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

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [isHydrated, setIsHydrated] = useState(false);
  const [hasCompletedOnboarding, setHasCompletedOnboarding] = useState(false);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [pets, setPets] = useState<Pet[]>(MOCK_PETS);
  const [posts, setPosts] = useState<CommunityPost[]>(MOCK_POSTS);
  const [reminders, setReminders] = useState<Reminder[]>(MOCK_REMINDERS);
  const [notificationsEnabled, setNotificationsEnabled] = useState(true);

  useEffect(() => {
    let active = true;
    async function hydrate() {
      try {
        const [onboardingValue, sessionValue] = await Promise.all([
          AsyncStorage.getItem(STORAGE_KEYS.ONBOARDING),
          AsyncStorage.getItem(STORAGE_KEYS.SESSION),
        ]);
        if (!active) return;

        setHasCompletedOnboarding(onboardingValue === 'true');
        if (sessionValue) {
          const parsed = JSON.parse(sessionValue) as UserProfile;
          if (parsed && parsed.email) {
            setUser(parsed);
          }
        }
      } catch {
        // Fallback cleanly to default initial state if storage fails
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
  }, []);

  const completeOnboarding = useCallback(async () => {
    setHasCompletedOnboarding(true);
    try {
      await AsyncStorage.setItem(STORAGE_KEYS.ONBOARDING, 'true');
    } catch {
      // Non-blocking in demo mode
    }
  }, []);

  const resetOnboarding = useCallback(async () => {
    setHasCompletedOnboarding(false);
    try {
      await AsyncStorage.removeItem(STORAGE_KEYS.ONBOARDING);
    } catch {
      // Non-blocking in demo mode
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

  const addPet = useCallback((input: AddPetInput): Pet => {
    const newPet: Pet = {
      id: `pet-${Date.now()}`,
      name: input.name.trim(),
      type: input.type,
      breed: input.breed.trim(),
      age: input.age.trim(),
      gender: input.gender,
      weight: input.weight.trim() || 'Not recorded',
      avatarIndex: Math.floor(Math.random() * 5),
      healthSummary:
        input.healthSummary?.trim() ||
        'Sample profile created locally. Add wellness visits and checkup notes here.',
      dietaryNotes:
        input.dietaryNotes?.trim() ||
        'Standard balanced diet based on age and activity level.',
      vaccinations: [
        {
          id: `vac-${Date.now()}`,
          name: 'Initial Wellness Check',
          status: 'Scheduled',
          lastDate: 'Pending',
          nextDue: 'Next Month',
        },
      ],
      medicalHistory: [],
      medications: [],
      isSample: true,
    };
    setPets((prev) => [newPet, ...prev]);
    return newPet;
  }, []);

  const updatePet = useCallback((petId: string, updates: UpdatePetInput) => {
    setPets((prev) =>
      prev.map((pet) =>
        pet.id === petId
          ? {
              ...pet,
              name: updates.name.trim(),
              type: updates.type,
              breed: updates.breed.trim(),
              age: updates.age.trim(),
              gender: updates.gender,
              weight: updates.weight.trim(),
              dietaryNotes: updates.dietaryNotes.trim(),
              healthSummary: updates.healthSummary.trim(),
            }
          : pet
      )
    );
  }, []);

  const deletePet = useCallback((petId: string) => {
    setPets((prev) => prev.filter((pet) => pet.id !== petId));
  }, []);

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
    setReminders((prev) =>
      prev.map((item) =>
        item.id === reminderId ? { ...item, completed: !item.completed } : item
      )
    );
  }, []);

  const toggleNotifications = useCallback(() => {
    setNotificationsEnabled((prev) => !prev);
  }, []);

  const value = useMemo<AppContextValue>(
    () => ({
      isHydrated,
      hasCompletedOnboarding,
      user,
      pets,
      posts,
      reminders,
      notificationsEnabled,
      completeOnboarding,
      resetOnboarding,
      loginDemo,
      registerDemo,
      logoutDemo,
      addPet,
      updatePet,
      deletePet,
      toggleLikePost,
      createPost,
      addComment,
      toggleReminderCompleted,
      toggleNotifications,
    }),
    [
      isHydrated,
      hasCompletedOnboarding,
      user,
      pets,
      posts,
      reminders,
      notificationsEnabled,
      completeOnboarding,
      resetOnboarding,
      loginDemo,
      registerDemo,
      logoutDemo,
      addPet,
      updatePet,
      deletePet,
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
