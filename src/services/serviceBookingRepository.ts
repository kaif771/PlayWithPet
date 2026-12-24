import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';

import { getCurrentUser } from '@/services/authService';
import { requireFirestore } from '@/services/firestoreService';
import { mapFirestoreErrorToMessage } from '@/services/migrationCore';
import {
  cancelScheduledNotification,
  scheduleReminderNotification,
} from '@/services/notificationService';
import {
  canTransitionBookingStatus,
  parseServiceBookingDocument,
  validateBookingSubmission,
} from '@/services/serviceDiscoveryCore';
import type { Pet } from '@/types/pet';
import type { ServiceBookingRequest, ServiceProvider } from '@/types/service';
import { combineDateAndTime } from '@/utils/dateUtils';

export const SERVICE_BOOKINGS_COLLECTION = 'serviceBookings';
const BOOKING_NOTIF_MAP_KEY = '@playwithpet_booking_notifs_v1';

let submissionInFlight = false;

async function getBookingNotificationMap(): Promise<Record<string, string>> {
  try {
    const raw = await AsyncStorage.getItem(BOOKING_NOTIF_MAP_KEY);
    return raw ? (JSON.parse(raw) as Record<string, string>) : {};
  } catch {
    return {};
  }
}

async function saveBookingNotificationId(
  bookingId: string,
  notificationId: string | null
): Promise<void> {
  try {
    const map = await getBookingNotificationMap();
    if (notificationId) {
      map[bookingId] = notificationId;
    } else {
      delete map[bookingId];
    }
    await AsyncStorage.setItem(BOOKING_NOTIF_MAP_KEY, JSON.stringify(map));
  } catch {
    // Non-blocking
  }
}

export async function listMyServiceBookings(): Promise<ServiceBookingRequest[]> {
  const user = getCurrentUser();
  if (!user?.uid) return [];

  const db = requireFirestore();
  try {
    const q = query(
      collection(db, SERVICE_BOOKINGS_COLLECTION),
      where('ownerUid', '==', user.uid),
      limit(100)
    );
    const snapshot = await getDocs(q);
    const bookings: ServiceBookingRequest[] = [];
    snapshot.forEach((docSnap) => {
      const parsed = parseServiceBookingDocument(
        docSnap.id,
        docSnap.data() as Record<string, unknown>
      );
      if (parsed) {
        bookings.push(parsed);
      }
    });
    return bookings;
  } catch (error) {
    throw new Error(mapFirestoreErrorToMessage(error));
  }
}

export async function getServiceBookingById(
  bookingId: string
): Promise<ServiceBookingRequest | null> {
  const cleanId = bookingId.trim();
  if (!cleanId) return null;

  const db = requireFirestore();
  try {
    const snap = await getDoc(doc(db, SERVICE_BOOKINGS_COLLECTION, cleanId));
    if (!snap.exists()) return null;
    return parseServiceBookingDocument(
      snap.id,
      snap.data() as Record<string, unknown>
    );
  } catch (error) {
    throw new Error(mapFirestoreErrorToMessage(error));
  }
}

export async function createServiceBookingRequest(input: {
  provider: ServiceProvider;
  pet: Pet;
  serviceName: string;
  requestedDate: string;
  requestedTime: string;
  notes?: string;
}): Promise<{
  booking: ServiceBookingRequest;
  reminderScheduled: boolean;
}> {
  if (submissionInFlight) {
    throw new Error('A booking request is already being submitted.');
  }

  const user = getCurrentUser();
  if (!user?.uid) {
    throw new Error('Please sign in with Google before requesting a booking.');
  }

  submissionInFlight = true;
  try {
    const existingBookings = await listMyServiceBookings();
    const check = validateBookingSubmission({
      provider: input.provider,
      petId: input.pet.id,
      petName: input.pet.name,
      serviceName: input.serviceName,
      requestedDate: input.requestedDate,
      requestedTime: input.requestedTime,
      existingBookings,
    });
    if (!check.valid) {
      throw new Error(check.message);
    }

    const bookingId = `bk-${Date.now()}-${Math.random()
      .toString(36)
      .slice(2, 8)}`;
    const db = requireFirestore();
    const ref = doc(db, SERVICE_BOOKINGS_COLLECTION, bookingId);

    // Explicitly share only minimal pet summary — never SQLite health records
    const petSummary = {
      petId: input.pet.id,
      petName: input.pet.name,
      species: input.pet.species,
      breed: input.pet.breed,
    };

    await setDoc(ref, {
      id: bookingId,
      ownerUid: user.uid,
      providerId: input.provider.id,
      providerName: input.provider.name,
      providerCategoryLabel: input.provider.categoryLabel,
      petSummary,
      serviceName: input.serviceName.trim(),
      requestedDate: input.requestedDate.trim(),
      requestedTime: input.requestedTime.trim(),
      notes: input.notes?.trim() || null,
      status: 'PENDING',
      rejectionReason: null,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    // Schedule an on-device local reminder notification for the appointment window
    let reminderScheduled = false;
    const appointmentDateObj = combineDateAndTime(
      input.requestedDate.trim(),
      input.requestedTime.trim()
    );
    if (appointmentDateObj) {
      const twoHoursBefore = new Date(
        appointmentDateObj.getTime() - 2 * 60 * 60 * 1000
      );
      const triggerDate =
        twoHoursBefore.getTime() > Date.now() + 10000
          ? twoHoursBefore
          : appointmentDateObj;

      const res = await scheduleReminderNotification({
        title: `${input.pet.name} • ${input.serviceName.trim()}`,
        body: `Requested with ${input.provider.name} at ${input.requestedTime.trim()} (${input.requestedDate.trim()}).`,
        triggerDate,
        data: { bookingId, providerId: input.provider.id, kind: 'booking' },
      });
      if (res.status === 'scheduled') {
        reminderScheduled = true;
        await saveBookingNotificationId(bookingId, res.notificationId);
      }
    }

    const nowIso = new Date().toISOString();
    return {
      booking: {
        id: bookingId,
        providerId: input.provider.id,
        providerName: input.provider.name,
        providerCategoryLabel: input.provider.categoryLabel,
        ownerUid: user.uid,
        petSummary,
        serviceName: input.serviceName.trim(),
        requestedDate: input.requestedDate.trim(),
        requestedTime: input.requestedTime.trim(),
        notes: input.notes?.trim() || null,
        status: 'PENDING',
        rejectionReason: null,
        createdAt: nowIso,
        updatedAt: nowIso,
      },
      reminderScheduled,
    };
  } catch (error) {
    throw new Error(mapFirestoreErrorToMessage(error));
  } finally {
    submissionInFlight = false;
  }
}

export async function cancelServiceBookingRequest(
  booking: ServiceBookingRequest
): Promise<void> {
  const user = getCurrentUser();
  if (!user?.uid || booking.ownerUid !== user.uid) {
    throw new Error('You are not authorized to cancel this booking.');
  }

  if (!canTransitionBookingStatus(booking.status, 'CANCELLED', 'owner')) {
    throw new Error(
      `Bookings in ${booking.status} status cannot be cancelled.`
    );
  }

  const db = requireFirestore();
  try {
    await updateDoc(doc(db, SERVICE_BOOKINGS_COLLECTION, booking.id), {
      status: 'CANCELLED',
      updatedAt: serverTimestamp(),
    });

    const notifMap = await getBookingNotificationMap();
    const notifId = notifMap[booking.id];
    if (notifId) {
      await cancelScheduledNotification(notifId);
      await saveBookingNotificationId(booking.id, null);
    }
  } catch (error) {
    throw new Error(mapFirestoreErrorToMessage(error));
  }
}
