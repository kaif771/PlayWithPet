import {
  GoogleSignin,
  isCancelledResponse,
  isErrorWithCode,
  isSuccessResponse,
  statusCodes,
} from '@react-native-google-signin/google-signin';
import {
  deleteUser,
  GoogleAuthProvider,
  onAuthStateChanged,
  reauthenticateWithCredential,
  reauthenticateWithPopup,
  signInWithCredential,
  signInWithPopup,
  signOut,
  User,
} from 'firebase/auth';
import { Platform } from 'react-native';

import {
  getFirebaseAuth,
  getMissingFirebaseConfigKeys,
  GOOGLE_IOS_CLIENT_ID,
  GOOGLE_WEB_CLIENT_ID,
  isFirebaseConfigured,
} from '@/config/firebase';

export type GoogleSignInOutcome =
  | { status: 'success'; user: User }
  | { status: 'cancelled' }
  | { status: 'error'; message: string };

let googleConfigured = false;

export function configureGoogleSignIn(): boolean {
  if (Platform.OS === 'web') return false;
  if (!GOOGLE_WEB_CLIENT_ID) return false;
  if (googleConfigured) return true;

  GoogleSignin.configure({
    webClientId: GOOGLE_WEB_CLIENT_ID,
    ...(GOOGLE_IOS_CLIENT_ID ? { iosClientId: GOOGLE_IOS_CLIENT_ID } : {}),
    offlineAccess: false,
  });
  googleConfigured = true;
  return true;
}

function mapSignInErrorToMessage(error: unknown): {
  cancelled: boolean;
  message: string;
} {
  if (isErrorWithCode(error)) {
    switch (error.code) {
      case statusCodes.SIGN_IN_CANCELLED:
        return { cancelled: true, message: '' };
      case statusCodes.IN_PROGRESS:
        return {
          cancelled: false,
          message: 'Google Sign-In is already in progress. Please wait.',
        };
      case statusCodes.PLAY_SERVICES_NOT_AVAILABLE:
        return {
          cancelled: false,
          message:
            'Google Play Services is unavailable or needs an update on this device.',
        };
      case '7':
      case 'NETWORK_ERROR':
        return {
          cancelled: false,
          message:
            'Network error while connecting to Google. Check your internet connection and try again.',
        };
      case '10':
      case 'DEVELOPER_ERROR':
        return {
          cancelled: false,
          message:
            'Google Sign-In configuration error. Verify your Android SHA-1 certificate fingerprint in Firebase Console and EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID.',
        };
      default:
        break;
    }
  }

  if (error instanceof Error) {
    if (error.message.includes('TurboModuleRegistry')) {
      return {
        cancelled: false,
        message:
          'Native Google Sign-In module is not available in Expo Go. Run this app in an Android or iOS development build.',
      };
    }
    if (error.message.includes('auth/popup-closed-by-user') || error.message.includes('auth/cancelled-popup-request')) {
      return { cancelled: true, message: '' };
    }
    if (error.message.includes('auth/popup-blocked')) {
      return {
        cancelled: false,
        message:
          'Google sign-in pop-up was blocked by your browser. Allow pop-ups for this site and try again.',
      };
    }
    if (error.message.includes('auth/unauthorized-domain')) {
      return {
        cancelled: false,
        message:
          'This web domain is not authorized yet. Add localhost under Firebase Console -> Authentication -> Settings -> Authorized domains.',
      };
    }
    if (error.message.includes('auth/network-request-failed')) {
      return {
        cancelled: false,
        message:
          'Network error during Firebase authentication. Please check your connection.',
      };
    }
    if (error.message.includes('auth/invalid-credential')) {
      return {
        cancelled: false,
        message:
          'Google credential was rejected by Firebase. Verify your Web OAuth client ID in Firebase Authentication.',
      };
    }
    return {
      cancelled: false,
      message: error.message || 'Unable to sign in with Google right now.',
    };
  }

  return {
    cancelled: false,
    message: 'Unable to sign in with Google right now.',
  };
}

export async function signInWithGoogle(): Promise<GoogleSignInOutcome> {
  if (!isFirebaseConfigured()) {
    const missing = getMissingFirebaseConfigKeys();
    return {
      status: 'error',
      message: `Firebase configuration is incomplete. Set ${missing.join(
        ', '
      )} in your .env file.`,
    };
  }

  if (Platform.OS !== 'web' && !GOOGLE_WEB_CLIENT_ID) {
    return {
      status: 'error',
      message:
        'Missing EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID in .env. Add the Web client ID from Firebase Console -> Authentication -> Google.',
    };
  }

  const auth = getFirebaseAuth();
  if (!auth) {
    return {
      status: 'error',
      message: 'Firebase Authentication is not initialized.',
    };
  }

  if (Platform.OS === 'web') {
    try {
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      const userCredential = await signInWithPopup(auth, provider);
      return { status: 'success', user: userCredential.user };
    } catch (error) {
      const mapped = mapSignInErrorToMessage(error);
      if (mapped.cancelled) {
        return { status: 'cancelled' };
      }
      return { status: 'error', message: mapped.message };
    }
  }

  try {
    configureGoogleSignIn();

    if (Platform.OS === 'android') {
      await GoogleSignin.hasPlayServices({
        showPlayServicesUpdateDialog: true,
      });
    }

    const response = await GoogleSignin.signIn();

    if (isCancelledResponse(response)) {
      return { status: 'cancelled' };
    }

    if (!isSuccessResponse(response)) {
      return {
        status: 'error',
        message: 'Google Sign-In did not return account details.',
      };
    }

    const idToken = response.data.idToken;
    if (!idToken) {
      return {
        status: 'error',
        message:
          'Google Sign-In succeeded without an ID token. Confirm EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID is the Web OAuth client ID.',
      };
    }

    const credential = GoogleAuthProvider.credential(idToken);
    const userCredential = await signInWithCredential(auth, credential);
    return { status: 'success', user: userCredential.user };
  } catch (error) {
    const mapped = mapSignInErrorToMessage(error);
    if (mapped.cancelled) {
      return { status: 'cancelled' };
    }
    return { status: 'error', message: mapped.message };
  }
}

export async function signOutUser(): Promise<void> {
  if (Platform.OS !== 'web' && googleConfigured) {
    try {
      await GoogleSignin.signOut();
    } catch {
      // Ignore if native Google session was already cleared
    }
  }

  const auth = getFirebaseAuth();
  if (auth) {
    await signOut(auth);
  }
}

export function getCurrentUser(): User | null {
  return getFirebaseAuth()?.currentUser ?? null;
}

export type ReauthOutcome =
  | { status: 'success'; user: User }
  | { status: 'cancelled' }
  | { status: 'error'; message: string };

/**
 * Prompts the user to re-verify their Google identity before sensitive actions
 * such as permanent account deletion.
 */
export async function reauthenticateCurrentUserWithGoogle(): Promise<ReauthOutcome> {
  const auth = getFirebaseAuth();
  const user = auth?.currentUser ?? null;
  if (!auth || !user) {
    return {
      status: 'error',
      message: 'No active signed-in session was found.',
    };
  }

  if (Platform.OS === 'web') {
    try {
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      const credential = await reauthenticateWithPopup(user, provider);
      return { status: 'success', user: credential.user };
    } catch (error) {
      const mapped = mapSignInErrorToMessage(error);
      if (mapped.cancelled) {
        return { status: 'cancelled' };
      }
      return { status: 'error', message: mapped.message };
    }
  }

  if (!GOOGLE_WEB_CLIENT_ID) {
    return {
      status: 'error',
      message:
        'Missing EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID in .env for Google reauthentication.',
    };
  }

  try {
    configureGoogleSignIn();
    if (Platform.OS === 'android') {
      await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
    }
    const response = await GoogleSignin.signIn();
    if (isCancelledResponse(response)) {
      return { status: 'cancelled' };
    }
    if (!isSuccessResponse(response) || !response.data.idToken) {
      return {
        status: 'error',
        message: 'Google verification did not return a valid ID token.',
      };
    }

    const credential = GoogleAuthProvider.credential(response.data.idToken);
    const result = await reauthenticateWithCredential(user, credential);
    return { status: 'success', user: result.user };
  } catch (error) {
    const mapped = mapSignInErrorToMessage(error);
    if (mapped.cancelled) {
      return { status: 'cancelled' };
    }
    return { status: 'error', message: mapped.message };
  }
}

/**
 * Deletes the currently signed-in Firebase Authentication user, reauthenticating
 * once via Google if Firebase requires a recent login.
 */
export async function deleteFirebaseAuthUser(user: User): Promise<void> {
  try {
    await deleteUser(user);
  } catch (error) {
    const code =
      typeof error === 'object' && error !== null && 'code' in error
        ? String((error as { code?: unknown }).code)
        : '';

    if (code === 'auth/requires-recent-login') {
      const reauth = await reauthenticateCurrentUserWithGoogle();
      if (reauth.status === 'cancelled') {
        throw new Error(
          'Reauthentication was cancelled. Please verify your Google account to finish deleting your account.'
        );
      }
      if (reauth.status === 'error') {
        throw new Error(reauth.message);
      }
      await deleteUser(reauth.user);
      return;
    }

    throw error;
  }

  if (Platform.OS !== 'web' && googleConfigured) {
    try {
      await GoogleSignin.revokeAccess().catch(() => undefined);
      await GoogleSignin.signOut();
    } catch {
      // Non-fatal after Firebase Authentication deletion succeeds
    }
  }
}

export function subscribeToAuthChanges(
  callback: (user: User | null) => void
): () => void {
  const auth = getFirebaseAuth();
  if (!auth) {
    const timer = setTimeout(() => callback(null), 0);
    return () => clearTimeout(timer);
  }
  return onAuthStateChanged(auth, callback);
}
