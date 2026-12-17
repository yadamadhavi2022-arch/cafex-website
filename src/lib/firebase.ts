import { initializeApp, type FirebaseApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  type Auth,
  type User,
} from 'firebase/auth';
import {
  doc,
  getDocFromServer,
  getFirestore,
  type Firestore,
} from 'firebase/firestore';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY as string | undefined,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN as string | undefined,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID as string | undefined,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET as
    | string
    | undefined,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID as
    | string
    | undefined,
  appId: import.meta.env.VITE_FIREBASE_APP_ID as string | undefined,
};

export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey &&
    firebaseConfig.authDomain &&
    firebaseConfig.projectId &&
    firebaseConfig.appId,
);

let app: FirebaseApp | null = null;
let auth: Auth | null = null;
let db: Firestore | null = null;
let googleProvider: GoogleAuthProvider | null = null;

if (isFirebaseConfigured) {
  app = initializeApp(firebaseConfig);
  auth = getAuth(app);
  db = getFirestore(app);
  googleProvider = new GoogleAuthProvider();
  googleProvider.setCustomParameters({ prompt: 'select_account' });
}

export { app, auth, db, googleProvider };

export type FirestoreOperationType =
  | 'get'
  | 'list'
  | 'create'
  | 'update'
  | 'delete'
  | 'write';

export interface StructuredFirestoreError {
  error: string;
  operationType: FirestoreOperationType;
  path: string;
  authInfo: {
    userId: string | null;
    email: string | null;
    emailVerified: boolean;
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: FirestoreOperationType,
  path: string,
): Error {
  const currentUser = auth?.currentUser ?? null;
  const payload: StructuredFirestoreError = {
    error: error instanceof Error ? error.message : String(error),
    operationType,
    path,
    authInfo: {
      userId: currentUser?.uid ?? null,
      email: currentUser?.email ?? null,
      emailVerified: currentUser?.emailVerified ?? false,
    },
  };
  const serialized = JSON.stringify(payload);
  console.error('[Firestore Error]', serialized);
  return new Error(serialized);
}

export async function testConnection(): Promise<{
  connected: boolean;
  mode: 'firebase' | 'local_demo';
  message: string;
}> {
  if (!isFirebaseConfigured || !db) {
    return {
      connected: true,
      mode: 'local_demo',
      message:
        'Firebase env vars not set; running in Local Salon Demo mode with localStorage persistence.',
    };
  }

  try {
    await getDocFromServer(doc(db, 'cafeConfig', 'main'));
    return {
      connected: true,
      mode: 'firebase',
      message: 'Connected to Cloud Firestore.',
    };
  } catch (err) {
    const wrapped = handleFirestoreError(err, 'get', 'cafeConfig/main');
    return {
      connected: false,
      mode: 'firebase',
      message: wrapped.message,
    };
  }
}

export async function signInWithGoogle(): Promise<User> {
  if (!auth || !googleProvider) {
    throw new Error('Firebase Auth is not configured in environment.');
  }
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

export async function signOutUser(): Promise<void> {
  if (auth) {
    await signOut(auth);
  }
}
