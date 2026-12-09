import { Capacitor } from "@capacitor/core";
import { initializeApp } from "firebase/app";
import {
  getAuth,
  indexedDBLocalPersistence,
  initializeAuth
} from "firebase/auth";

const firebaseConfig = {
  apiKey: "AIzaSyC8o3QYbZqnwu3Im8zWXKEcvcm8QRipJJU",
  authDomain: "mirror-x-4d22b.firebaseapp.com",
  projectId: "mirror-x-4d22b",
  storageBucket: "mirror-x-4d22b.firebasestorage.app",
  messagingSenderId: "354874031226",
  appId: "1:354874031226:web:53eb3cd587a1fab1fa8fc3"
};

const app = initializeApp(firebaseConfig);

// Capacitor WebViews use IndexedDB persistence. This avoids relying on
// sessionStorage, which can be partitioned or cleared during OAuth redirects.
export const auth = Capacitor.isNativePlatform()
  ? initializeAuth(app, { persistence: indexedDBLocalPersistence })
  : getAuth(app);
