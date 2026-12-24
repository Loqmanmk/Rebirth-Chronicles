import type { FirebaseApp } from 'firebase/app';
import type { Auth, User } from 'firebase/auth';
import type { Firestore } from 'firebase/firestore';
import {
  isValidSave,
  onSaveWritten,
  putSave,
  readGuestSave,
  readSave,
  useSaveSlot,
  type SaveData,
} from '../systems/save';

/**
 * Player accounts.
 *
 * - Guest: no sign-in, the save stays in this browser.
 * - Google: sign in with a Gmail account (Firebase). The save is also kept
 *   online, so it follows the player to any computer or phone.
 *
 * Firebase is only downloaded when it is set up (see .env.example), so the
 * game still starts fast and works as guest-only without it.
 */

export type AccountKind = 'none' | 'guest' | 'google';

export interface AccountInfo {
  kind: AccountKind;
  /** display name from Google, or "Guest" */
  name: string;
  email?: string;
  uid?: string;
}

const CHOICE_KEY = 'rc-account';
/** online saves are sent at most this often (plus when leaving the page) */
const UPLOAD_EVERY = 15_000;

const env = import.meta.env;
const config = {
  apiKey: env.VITE_FIREBASE_API_KEY as string | undefined,
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN as string | undefined,
  projectId: env.VITE_FIREBASE_PROJECT_ID as string | undefined,
  appId: env.VITE_FIREBASE_APP_ID as string | undefined,
};

/** True when the Firebase settings were added, so Google sign-in can work. */
export const onlineAvailable = !!(config.apiKey && config.authDomain && config.projectId && config.appId);

let current: AccountInfo = { kind: 'none', name: '' };
let fb: Promise<{ app: FirebaseApp; auth: Auth; db: Firestore }> | null = null;
let pending: SaveData | null | undefined; // undefined = nothing to send
let uploadTimer: number | undefined;
let lastUpload = 0;
let emulated = false;

export function account(): AccountInfo {
  return current;
}

function firebase() {
  fb ??= Promise.all([import('firebase/app'), import('firebase/auth'), import('firebase/firestore')]).then(
    ([{ initializeApp }, { getAuth }, { getFirestore }]) => {
      const app = initializeApp(config as Required<typeof config>);
      return { app, auth: getAuth(app), db: getFirestore(app) };
    },
  );
  // a pretend Firebase on this computer, to test co-op without touching the real one (see ONLINE_SETUP.md)
  if (import.meta.env.DEV && env.VITE_FIREBASE_EMULATOR && !emulated) {
    emulated = true;
    fb = fb.then(async (f) => {
      const [{ connectAuthEmulator }, { connectFirestoreEmulator }] = await Promise.all([import('firebase/auth'), import('firebase/firestore')]);
      connectAuthEmulator(f.auth, 'http://127.0.0.1:9099', { disableWarnings: true });
      connectFirestoreEmulator(f.db, '127.0.0.1', 8080);
      return f;
    });
  }
  return fb;
}

/** Someone who may open or join a co-op room: the Google account, or a guest with an anonymous sign-in. */
export async function onlinePlayer(): Promise<{ db: Firestore; uid: string }> {
  const { auth, db } = await firebase();
  await auth.authStateReady();
  if (!auth.currentUser) {
    const { signInAnonymously } = await import('firebase/auth');
    await signInAnonymously(auth);
  }
  return { db, uid: auth.currentUser!.uid };
}

function remember(kind: AccountKind): void {
  try {
    if (kind === 'none') localStorage.removeItem(CHOICE_KEY);
    else localStorage.setItem(CHOICE_KEY, kind);
  } catch {
    // storage blocked
  }
}

function asGuest(): AccountInfo {
  useSaveSlot(null);
  onSaveWritten(null);
  current = { kind: 'guest', name: 'Guest' };
  return current;
}

/** At start-up: find out who was playing last time. */
export async function initAccount(): Promise<AccountInfo> {
  let choice: string | null = null;
  try {
    choice = localStorage.getItem(CHOICE_KEY);
  } catch {
    // storage blocked
  }
  // load Firebase now, so the Google window opens straight away on click
  // (browsers block pop-ups that come too long after the click)
  if (onlineAvailable) void firebase().catch(() => undefined);
  if (choice === 'guest') return asGuest();
  if (choice === 'google' && onlineAvailable) {
    try {
      const { auth } = await firebase();
      await auth.authStateReady();
      if (auth.currentUser && !auth.currentUser.isAnonymous) return await enterGoogle(auth.currentUser);
    } catch (err) {
      console.warn('Could not restore the Google sign-in', err);
    }
  }
  remember('none');
  current = { kind: 'none', name: '' };
  return current;
}

export function playAsGuest(): AccountInfo {
  remember('guest');
  return asGuest();
}

/** Opens the Google window. Throws a readable message when it fails. */
export async function signInWithGoogle(): Promise<AccountInfo> {
  if (!onlineAvailable) throw new Error('Google sign-in is not set up yet.');
  const { auth } = await firebase();
  const { GoogleAuthProvider, signInWithPopup } = await import('firebase/auth');
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  try {
    const result = await signInWithPopup(auth, provider);
    remember('google');
    return await enterGoogle(result.user, true);
  } catch (err) {
    throw new Error(friendlyError(err));
  }
}

export async function signOutAccount(): Promise<void> {
  await flushUpload();
  if (fb) {
    const [{ auth }, { signOut }] = await Promise.all([fb, import('firebase/auth')]);
    await signOut(auth).catch(() => undefined);
  }
  remember('none');
  useSaveSlot(null);
  onSaveWritten(null);
  current = { kind: 'none', name: '' };
}

/**
 * Signed in: switch to the account's save slot and bring the online save
 * and the local one together (the newest wins). A guest who signs in for
 * the first time takes their guest adventure with them.
 */
async function enterGoogle(user: User, justSignedIn = false): Promise<AccountInfo> {
  useSaveSlot(user.uid);
  current = {
    kind: 'google',
    name: user.displayName || user.email?.split('@')[0] || 'Player',
    email: user.email ?? undefined,
    uid: user.uid,
  };

  let local = readSave();
  let online: SaveData | null = null;
  try {
    online = await download(user.uid);
  } catch (err) {
    console.warn('Could not read the online save, playing with the local one', err);
  }

  if (!local && !online && justSignedIn) {
    // first time with this account: keep the guest's progress
    local = readGuestSave();
    if (local) putSave(local);
  }

  if (online && (!local || online.savedAt > local.savedAt)) {
    putSave(online);
  } else if (local && (!online || local.savedAt > online.savedAt)) {
    pending = local;
    void flushUpload();
  }

  onSaveWritten((data) => queueUpload(data));
  return current;
}

async function download(uid: string): Promise<SaveData | null> {
  const { db } = await firebase();
  const { doc, getDoc } = await import('firebase/firestore');
  const snap = await getDoc(doc(db, 'saves', uid));
  if (!snap.exists()) return null;
  const raw = snap.data().save;
  if (typeof raw !== 'string') return null;
  const data = JSON.parse(raw);
  return isValidSave(data) ? data : null;
}

function queueUpload(data: SaveData | null): void {
  pending = data;
  const wait = Math.max(0, lastUpload + UPLOAD_EVERY - Date.now());
  if (uploadTimer === undefined) uploadTimer = window.setTimeout(() => void flushUpload(), wait);
}

/** Sends the latest save online now (also called when the page closes). */
export async function flushUpload(): Promise<void> {
  if (uploadTimer !== undefined) {
    window.clearTimeout(uploadTimer);
    uploadTimer = undefined;
  }
  if (pending === undefined || current.kind !== 'google' || !current.uid) return;
  const data = pending;
  pending = undefined;
  lastUpload = Date.now();
  try {
    const { db } = await firebase();
    const { doc, setDoc, deleteDoc, serverTimestamp } = await import('firebase/firestore');
    const ref = doc(db, 'saves', current.uid);
    if (data) {
      // stored as text: the save has nested lists Firestore does not like
      await setDoc(ref, { save: JSON.stringify(data), savedAt: data.savedAt, updated: serverTimestamp() });
    } else {
      await deleteDoc(ref);
    }
  } catch (err) {
    console.warn('Online save failed, will try again with the next save', err);
    if (pending === undefined) pending = data;
  }
}

function friendlyError(err: unknown): string {
  const code = (err as { code?: string }).code ?? '';
  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') return 'Sign-in was cancelled.';
  if (code === 'auth/popup-blocked') return 'The browser blocked the Google window. Allow pop-ups and try again.';
  if (code === 'auth/network-request-failed') return 'No internet connection.';
  if (code === 'auth/unauthorized-domain') return 'This website is not allowed yet in the Firebase settings.';
  if (code === 'auth/operation-not-allowed' || code === 'auth/configuration-not-found')
    return 'Google sign-in is not turned on in the Firebase project.';
  return 'Could not sign in. Please try again.';
}

// send the last save before the tab closes or the phone hides the page
if (typeof window !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') void flushUpload();
  });
}
