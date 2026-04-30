import {
  auth, db,
  createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut,
  doc, getDoc, setDoc, serverTimestamp,
} from './firebase';

// ── DEV BYPASS — REMOVE BEFORE PRODUCTION ──────────────────────
const DEV_EMAIL    = 'denny@gmail.com';
const DEV_PASSWORD = '1234';
const DEV_USER = {
  id: 'dev_denny', uid: 'dev_denny',
  studentId: 'DEV001', email: DEV_EMAIL,
  name: 'Denny (Dev)', username: 'denny',
  avatar: null, bio: 'Developer test account.',
  location: 'NUST Campus', interests: [],
  isAdmin: true, onboardingComplete: true,
};
// ────────────────────────────────────────────────────────────────

export async function signUp({ email, password, studentId, name, username }) {
  try {
    if (!email || !password || !studentId || !name || !username)
      return { success: false, error: 'All fields are required.' };
    if (password.length < 6)
      return { success: false, error: 'Password must be at least 6 characters.' };

    const clean = username.toLowerCase().trim();
    if (!/^[a-z0-9._]{3,20}$/.test(clean))
      return { success: false, error: 'Username: 3–20 chars (letters, numbers, . or _).' };

    const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
    const uid  = cred.user.uid;

    await setDoc(doc(db, 'users', uid), {
      uid,
      studentId: studentId.toUpperCase().trim(),
      email:     email.trim().toLowerCase(),
      name:      name.trim(),
      username:  clean,
      bio: '', avatar: null, location: '', interests: [],
      isAdmin: false, onboardingComplete: false,
      createdAt: serverTimestamp(),
    });

    return { success: true };
  } catch (err) {
    console.error('[Auth] Signup:', err);
    if (err.code === 'auth/email-already-in-use') return { success: false, error: 'Email already registered.' };
    if (err.code === 'auth/invalid-email')         return { success: false, error: 'Invalid email address.' };
    if (err.code === 'auth/weak-password')         return { success: false, error: 'Password is too weak.' };
    return { success: false, error: 'Sign-up failed. Please try again.' };
  }
}

export async function login(email, password) {
  // DEV BYPASS — REMOVE BEFORE PRODUCTION
  if (email.trim().toLowerCase() === DEV_EMAIL && password === DEV_PASSWORD) {
    return { success: true, user: DEV_USER, isBypass: true };
  }
  // ──────────────────────────────────────
  try {
    await signInWithEmailAndPassword(auth, email.trim(), password);
    return { success: true };
  } catch (err) {
    console.error('[Auth] Login:', err);
    if (['auth/user-not-found','auth/wrong-password','auth/invalid-credential'].includes(err.code))
      return { success: false, error: 'Invalid email or password.' };
    if (err.code === 'auth/too-many-requests')
      return { success: false, error: 'Too many attempts. Try again later.' };
    return { success: false, error: 'Login failed. Please try again.' };
  }
}

export async function logout() {
  try { await signOut(auth); } catch (err) { console.error('[Auth] Logout:', err); }
}

export async function getUserProfile(uid) {
  const snap = await getDoc(doc(db, 'users', uid));
  if (!snap.exists()) return null;
  return { id: snap.id, uid: snap.id, ...snap.data() };
}
