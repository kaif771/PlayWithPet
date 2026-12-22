import AsyncStorage from '@react-native-async-storage/async-storage';
import { FirebaseApp, getApp, getApps, initializeApp } from 'firebase/app';
import * as FirebaseAuthModule from 'firebase/auth';
import {
  Auth,
  getAuth,
  initializeAuth,
  Persistence,
} from 'firebase/auth';
import { Firestore, getFirestore } from 'firebase/firestore';
import { Platform } from 'react-native';

export interface FirebaseEnvConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  messagingSenderId: string;
  appId: string;
}

/**
 * Free-tier Firebase Spark configuration (Firebase Authentication + Cloud Firestore only).
 * Firebase Storage is intentionally omitted so no billing account or Blaze plan is required.
 */
const firebaseConfig: FirebaseEnvConfig = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY?.trim() ?? '',
  authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN?.trim() ?? '',
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID?.trim() ?? '',
  messagingSenderId:
    process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID?.trim() ?? '',
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID?.trim() ?? '',
};

export const GOOGLE_WEB_CLIENT_ID =
  process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID?.trim() ?? '';
export const GOOGLE_IOS_CLIENT_ID =
  process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID?.trim() ?? '';

export function getMissingFirebaseConfigKeys(): string[] {
  const missing: string[] = [];
  if (!firebaseConfig.apiKey) missing.push('EXPO_PUBLIC_FIREBASE_API_KEY');
  if (!firebaseConfig.authDomain) {
    missing.push('EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN');
  }
  if (!firebaseConfig.projectId) {
    missing.push('EXPO_PUBLIC_FIREBASE_PROJECT_ID');
  }
  if (!firebaseConfig.messagingSenderId) {
    missing.push('EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID');
  }
  if (!firebaseConfig.appId) missing.push('EXPO_PUBLIC_FIREBASE_APP_ID');
  return missing;
}

export function isFirebaseConfigured(): boolean {
  return getMissingFirebaseConfigKeys().length === 0;
}

export function isGoogleAuthConfigured(): boolean {
  return isFirebaseConfigured() && Boolean(GOOGLE_WEB_CLIENT_ID);
}

type ReactNativePersistenceFactory = (
  storage: typeof AsyncStorage
) => Persistence;

function resolveReactNativePersistence(): Persistence | undefined {
  if (Platform.OS === 'web') return undefined;
  const authModule = FirebaseAuthModule as unknown as {
    getReactNativePersistence?: ReactNativePersistenceFactory;
  };
  if (typeof authModule.getReactNativePersistence === 'function') {
    return authModule.getReactNativePersistence(AsyncStorage);
  }
  return undefined;
}

let cachedApp: FirebaseApp | null = null;
let cachedAuth: Auth | null = null;
let cachedFirestore: Firestore | null = null;

export function getFirebaseApp(): FirebaseApp | null {
  if (!isFirebaseConfigured()) {
    return null;
  }
  if (cachedApp) {
    return cachedApp;
  }
  cachedApp =
    getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
  return cachedApp;
}

export function getFirebaseAuth(): Auth | null {
  const app = getFirebaseApp();
  if (!app) return null;
  if (cachedAuth) return cachedAuth;

  try {
    const persistence = resolveReactNativePersistence();
    cachedAuth = persistence
      ? initializeAuth(app, { persistence })
      : getAuth(app);
  } catch {
    // Auth was already initialized for this FirebaseApp instance
    cachedAuth = getAuth(app);
  }

  return cachedAuth;
}

export function getFirebaseFirestore(): Firestore | null {
  const app = getFirebaseApp();
  if (!app) return null;
  if (!cachedFirestore) {
    cachedFirestore = getFirestore(app);
  }
  return cachedFirestore;
}
