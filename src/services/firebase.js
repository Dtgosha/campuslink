// Firebase configuration for CampusLink NUST
import { Platform } from 'react-native';
import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getFirestore,
  collection, doc, getDoc, getDocs,
  addDoc, setDoc, updateDoc, deleteDoc,
  onSnapshot, query, orderBy, where,
  limit, startAfter, serverTimestamp, increment,
  arrayUnion, arrayRemove,
} from 'firebase/firestore';
import {
  initializeAuth, getAuth, getReactNativePersistence,
  createUserWithEmailAndPassword, signInWithEmailAndPassword,
  signOut, onAuthStateChanged,
} from 'firebase/auth';
import AsyncStorage from '@react-native-async-storage/async-storage';

const firebaseConfig = {
  apiKey:            'AIzaSyB5gHcG03guWvuZIsH_vm0Lj1tYHHCWeQw',
  authDomain:        'campuslink-f11fc.firebaseapp.com',
  projectId:         'campuslink-f11fc',
  storageBucket:     'campuslink-f11fc.firebasestorage.app',
  messagingSenderId: '814630388873',
  appId:             '1:814630388873:web:8cf67e0896827de876f258',
};

const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();
const db  = getFirestore(app);

// Platform-aware auth initialization
let auth;
if (Platform.OS === 'web') {
  auth = getAuth(app);
} else {
  try {
    auth = initializeAuth(app, {
      persistence: getReactNativePersistence(AsyncStorage),
    });
  } catch {
    auth = getAuth(app);
  }
}

export {
  db, auth,
  // Firestore
  collection, doc, getDoc, getDocs,
  addDoc, setDoc, updateDoc, deleteDoc,
  onSnapshot, query, orderBy, where,
  limit, startAfter, serverTimestamp, increment,
  arrayUnion, arrayRemove,
  // Auth
  createUserWithEmailAndPassword, signInWithEmailAndPassword,
  signOut, onAuthStateChanged,
};

// ── Helpers ─────────────────────────────────────────────────────
export function getInitial(name) {
  return name ? name.charAt(0).toUpperCase() : '?';
}

export function timeAgo(date) {
  if (!date) return '';
  const val  = date?.toMillis ? date.toMillis() : (typeof date === 'number' ? date : new Date(date).getTime());
  const diff = Date.now() - val;
  const mins = Math.floor(diff / 60000);
  if (mins < 1)  return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24)  return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7)  return `${days}d ago`;
  return `${Math.floor(days / 7)}w ago`;
}

export function formatPrice(price, currency) {
  return currency === 'USD'
    ? `$${parseFloat(price).toFixed(2)}`
    : `ZWG ${parseFloat(price).toFixed(0)}`;
}

export function getCatEmoji(cat) {
  return {
    Accommodation: '🏠', Stationery: '📚', Food: '🍔',
    Clothes: '👕', Electronics: '📱', General: '📦', Services: '🛠️',
  }[cat] || '🏷️';
}
