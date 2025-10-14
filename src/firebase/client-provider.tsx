"use client";

import {
  FirebaseProvider,
  initializeFirebase,
} from ".";
import { Auth, getAuth } from "firebase/auth";
import { FirebaseApp } from "firebase/app";
import { Firestore, getFirestore } from "firebase/firestore";
import { useMemo } from "react";

interface IFirebaseClientProvider {
  children: React.ReactNode;
}

export function FirebaseClientProvider({ children }: IFirebaseClientProvider) {
  const { app, auth, firestore } = useMemo(() => {
    const firebase = initializeFirebase();
    const app = firebase.app;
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
