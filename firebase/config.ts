import { initializeApp, getApps, getApp } from 'firebase/app';
import { getFirestore } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: "AIzaSyA3KkHBSuVKfFJ6MCassWKQxCDtijNG5oo",
  authDomain: "smd-proj-a6c06.firebaseapp.com",
  projectId: "smd-proj-a6c06",
  storageBucket: "smd-proj-a6c06.firebasestorage.app",
  messagingSenderId: "904239189819",
  appId: "1:904239189819:web:2b221644df42188061711e",
};

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);

export const db = getFirestore(app);