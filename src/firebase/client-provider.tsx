
"use client";

import {
  FirebaseProvider,
  initializeFirebase,
} from ".";
import { getAuth, type Auth } from "firebase/auth";
import type { FirebaseApp } from "firebase/app";
import { getFirestore, type Firestore } from "firebase/firestore";
import { useMemo } from "react";

interface IFirebaseClientProvider {
  children: React.ReactNode;
}

export function FirebaseClientProvider({ children }: IFirebaseClientProvider) {
  const { app, auth, firestore } = useMemo(() => {
    // This ensures that Firebase is initialized only once on the client.
    const app = initializeFirebase();
    const auth = getAuth(app);
    const firestore = getFirestore(app);
    return { app, auth, firestore };
  }, []);


  return (
    <FirebaseProvider app={app} auth={auth} firestore={firestore}>
      {children}
    </FirebaseProvider>
  );
}
