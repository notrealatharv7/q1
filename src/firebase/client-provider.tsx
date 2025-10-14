"use client";

import {
  FirebaseProvider,
  initializeFirebase,
} from ".";
import { Auth, getAuth } from "firebase/auth";
import { FirebaseApp } from "firebase/app";
import { Firestore, getFirestore } from "firebase/firestore";

interface IFirebaseClientProvider {
  children: React.ReactNode;
}

let app: FirebaseApp;
let auth: Auth;
let firestore: Firestore;

export function FirebaseClientProvider({ children }: IFirebaseClientProvider) {
  // Initialize Firebase on the client only once.
  if (!app) {
    const firebase = initializeFirebase();
    app = firebase.app;
    auth = getAuth(app);
    firestore = getFirestore(app);
  }

  return (
    <FirebaseProvider app={app} auth={auth} firestore={firestore}>
      {children}
    </FirebaseProvider>
  );
}
