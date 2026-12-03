import { doc, onSnapshot, runTransaction, serverTimestamp, type Unsubscribe } from 'firebase/firestore';
import { db } from '../../lib/firebase';

export type PulseGlobalPreferences = {
  theme: 'pulse' | 'dark' | 'light' | 'system';
  accent: string;
  locale: 'en' | 'sw';
  fontScale: number;
  fontFamily: 'inter' | 'system' | 'arial' | 'georgia';
  highContrast: boolean;
  reducedMotion: boolean;
  autoplayMedia: boolean;
  dataSaver: boolean;
  chatEnterToSend: boolean;
};

export const DEFAULT_GLOBAL_PREFERENCES: PulseGlobalPreferences = {
  theme: 'pulse',
  accent: '#3B82F6',
  locale: 'en',
  fontScale: 1,
  fontFamily: 'inter',
  highContrast: false,
  reducedMotion: false,
  autoplayMedia: true,
  dataSaver: false,
  chatEnterToSend: true,
};

function preferencesRef(uid: string) {
  if (!db) throw new Error('PULSE settings are unavailable because Firebase is not configured.');
  return doc(db, 'users', uid, 'settings', 'preferences');
}

export function watchGlobalPreferences(
  uid: string,
  onValue: (value: PulseGlobalPreferences) => void,
  onError?: (error: Error) => void,
): Unsubscribe {
  return onSnapshot(
    preferencesRef(uid),
    snapshot => {
      const data = snapshot.data();
      if (!data) {
        onValue(DEFAULT_GLOBAL_PREFERENCES);
        return;
      }
      onValue({
        theme: data.theme === 'dark' || data.theme === 'light' || data.theme === 'system' ? data.theme : 'pulse',
        accent: typeof data.accent === 'string' ? data.accent : DEFAULT_GLOBAL_PREFERENCES.accent,
        locale: data.locale === 'sw' ? 'sw' : 'en',
        fontScale: typeof data.fontScale === 'number' ? Math.min(1.5, Math.max(0.85, data.fontScale)) : 1,
        fontFamily: data.fontFamily === 'system' || data.fontFamily === 'arial' || data.fontFamily === 'georgia' ? data.fontFamily : 'inter',
        highContrast: data.highContrast === true,
        reducedMotion: data.reducedMotion === true,
        autoplayMedia: data.autoplayMedia !== false,
        dataSaver: data.dataSaver === true,
        chatEnterToSend: data.chatEnterToSend !== false,
      });
    },
    error => onError?.(error),
  );
}

export async function saveGlobalPreferences(
  uid: string,
  patch: Partial<PulseGlobalPreferences>,
): Promise<void> {
  const ref = preferencesRef(uid);
  await runTransaction(db!, async transaction => {
    const snapshot = await transaction.get(ref);
    const current = snapshot.exists() ? snapshot.data() : {};
    transaction.set(ref, {
      ...DEFAULT_GLOBAL_PREFERENCES,
      ...current,
      ...patch,
      updatedAt: serverTimestamp(),
    });
  });
}
