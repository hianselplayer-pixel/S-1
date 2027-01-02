/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { initializeApp, getApps, FirebaseApp } from 'firebase/app';
import {
  getAuth,
  Auth,
  User,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut as fbSignOut,
  onAuthStateChanged,
} from 'firebase/auth';
import {
  initializeFirestore,
  getFirestore,
  Firestore,
  doc,
  getDoc,
  setDoc,
  persistentLocalCache,
  persistentMultipleTabManager,
} from 'firebase/firestore';
import { SaveDataBundle, normalizeBundle } from './saveSystem';
import { GlobalNeuralSnapshot } from '../game/neuralNet';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY as string | undefined,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN as string | undefined,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID as string | undefined,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET as string | undefined,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID as string | undefined,
  appId: import.meta.env.VITE_FIREBASE_APP_ID as string | undefined,
};

export function isCloudConfigured(): boolean {
  return Boolean(firebaseConfig.apiKey && firebaseConfig.projectId && firebaseConfig.appId);
}

let appInstance: FirebaseApp | null = null;
let authInstance: Auth | null = null;
let dbInstance: Firestore | null = null;

function ensureFirebase(): { app: FirebaseApp; auth: Auth; db: Firestore } | null {
  if (!isCloudConfigured()) return null;
  if (!appInstance) {
    appInstance = getApps().length > 0 ? getApps()[0] : initializeApp(firebaseConfig);
  }
  if (!authInstance) {
    authInstance = getAuth(appInstance);
  }
  if (!dbInstance) {
    try {
      dbInstance = initializeFirestore(appInstance, {
        localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
      });
    } catch {
      dbInstance = getFirestore(appInstance);
    }
  }
  return { app: appInstance, auth: authInstance, db: dbInstance };
}

export interface CloudUser {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
}

function toCloudUser(u: User | null): CloudUser | null {
  if (!u) return null;
  return {
    uid: u.uid,
    email: u.email,
    displayName: u.displayName,
    photoURL: u.photoURL,
  };
}

export function subscribeAuth(cb: (user: CloudUser | null) => void): () => void {
  const fb = ensureFirebase();
  if (!fb) {
    cb(null);
    return () => {};
  }
  return onAuthStateChanged(fb.auth, (user) => cb(toCloudUser(user)));
}

export async function signInWithGoogle(): Promise<CloudUser> {
  const fb = ensureFirebase();
  if (!fb) throw new Error('尚未設定 Firebase 雲端專案');
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const cred = await signInWithPopup(fb.auth, provider);
  return toCloudUser(cred.user)!;
}

export async function signInEmail(email: string, password: string): Promise<CloudUser> {
  const fb = ensureFirebase();
  if (!fb) throw new Error('尚未設定 Firebase 雲端專案');
  const cred = await signInWithEmailAndPassword(fb.auth, email.trim(), password);
  return toCloudUser(cred.user)!;
}

export async function signUpEmail(email: string, password: string): Promise<CloudUser> {
  const fb = ensureFirebase();
  if (!fb) throw new Error('尚未設定 Firebase 雲端專案');
  const cred = await createUserWithEmailAndPassword(fb.auth, email.trim(), password);
  return toCloudUser(cred.user)!;
}

export async function signOutCloud(): Promise<void> {
  const fb = ensureFirebase();
  if (!fb) return;
  await fbSignOut(fb.auth);
}

export async function uploadCloudSave(uid: string, bundle: SaveDataBundle): Promise<void> {
  const fb = ensureFirebase();
  if (!fb) return;
  const ref = doc(fb.db, 'users', uid, 'saves', 'primary');
  await setDoc(
    ref,
    {
      version: 2,
      savedAt: bundle.savedAt || new Date().toISOString(),
      bundleJson: JSON.stringify(bundle),
      updatedAtMs: Date.now(),
    },
    { merge: true }
  );
}

export async function downloadCloudSave(uid: string): Promise<SaveDataBundle | null> {
  const fb = ensureFirebase();
  if (!fb) return null;
  const ref = doc(fb.db, 'users', uid, 'saves', 'primary');
  const snap = await getDoc(ref);
  if (!snap.exists()) return null;
  const data = snap.data();
  if (typeof data?.bundleJson !== 'string') return null;
  try {
    const parsed = JSON.parse(data.bundleJson) as Partial<SaveDataBundle>;
    return normalizeBundle(parsed);
  } catch {
    return null;
  }
}

/**
 * Pick the richer/newer save when reconciling local vs cloud on login.
 */
export function pickBetterSave(local: SaveDataBundle, cloud: SaveDataBundle | null): {
  chosen: SaveDataBundle;
  source: 'cloud' | 'local';
} {
  if (!cloud) return { chosen: local, source: 'local' };
  const localTime = Date.parse(local.savedAt || '') || 0;
  const cloudTime = Date.parse(cloud.savedAt || '') || 0;
  const localScore =
    (local.gachaInventory?.ownedTalismans?.length || 0) * 50 +
    (local.careerStats?.totalKills || 0) +
    (local.unlockedStage || 1) * 100;
  const cloudScore =
    (cloud.gachaInventory?.ownedTalismans?.length || 0) * 50 +
    (cloud.careerStats?.totalKills || 0) +
    (cloud.unlockedStage || 1) * 100;

  // If local is a brand-new empty save and cloud has progress, always take cloud!
  if (localScore <= 200 && cloudScore > localScore) {
    return { chosen: cloud, source: 'cloud' };
  }
  if (cloudTime > localTime) {
    return { chosen: cloud, source: 'cloud' };
  }
  return { chosen: local, source: 'local' };
}

export async function downloadGlobalNeuralNet(): Promise<GlobalNeuralSnapshot | null> {
  const fb = ensureFirebase();
  if (!fb) return null;
  const ref = doc(fb.db, 'global_neural_net', 'serpent_v1');
  const snap = await getDoc(ref);
  if (!snap.exists()) return null;
  const d = snap.data();
  if (!Array.isArray(d?.weights)) return null;
  return {
    generation: Number(d.generation) || 1,
    bestFitness: Number(d.bestFitness) || 0,
    totalEpisodes: Number(d.totalEpisodes) || 0,
    contributors: Number(d.contributors) || 1,
    weights: d.weights.map((n: unknown) => Number(n) || 0),
    updatedAt: typeof d.updatedAt === 'string' ? d.updatedAt : new Date().toISOString(),
  };
}

export async function uploadGlobalNeuralNet(snapshot: GlobalNeuralSnapshot): Promise<void> {
  const fb = ensureFirebase();
  if (!fb) return;
  const ref = doc(fb.db, 'global_neural_net', 'serpent_v1');
  await setDoc(ref, {
    generation: Math.max(0, Math.round(snapshot.generation)),
    bestFitness: Math.max(0, Number(snapshot.bestFitness) || 0),
    totalEpisodes: Math.max(0, Math.round(snapshot.totalEpisodes)),
    contributors: Math.max(1, Math.round(snapshot.contributors)),
    weights: snapshot.weights.slice(0, 600),
    updatedAt: (snapshot.updatedAt || new Date().toISOString()).slice(0, 40),
  });
}
