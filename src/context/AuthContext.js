import React, { createContext, useContext, useState, useEffect } from 'react';
import { Alert } from 'react-native';
import { auth, onAuthStateChanged } from '../services/firebase';
import { login as fbLogin, signUp as fbSignUp, logout as fbLogout, getUserProfile } from '../services/auth';

const AuthContext = createContext(null);

let _bypassUser = null;

export function AuthProvider({ children }) {
  const [user, setUser]       = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (firebaseUser) => {
      if (_bypassUser) { setUser(_bypassUser); setLoading(false); return; }
      if (firebaseUser) {
        const profile = await getUserProfile(firebaseUser.uid);
        // Check suspended
        if (profile?.suspended) {
          await fbLogout();
          Alert.alert('Account Suspended', 'Your account has been suspended for violating community guidelines. Contact admin to appeal.');
          setUser(null);
          setLoading(false);
          return;
        }
        setUser(profile ?? { uid: firebaseUser.uid, email: firebaseUser.email, onboardingComplete: false });
      } else { setUser(null); }
      setLoading(false);
    });
    return unsub;
  }, []);

  const handleLogin = async (email, password) => {
    const res = await fbLogin(email, password);
    if (res.success && res.isBypass) { _bypassUser = res.user; setUser(res.user); }
    return res;
  };

  const handleSignUp = async (data) => fbSignUp(data);

  const handleLogout = async () => { _bypassUser = null; await fbLogout(); setUser(null); };

  const handleUpdateUser = (updates) => setUser((prev) => ({ ...prev, ...updates }));

  return (
    <AuthContext.Provider value={{
      user, loading,
      isAdmin:    user?.isAdmin === true,
      login:      handleLogin,
      signUp:     handleSignUp,
      logout:     handleLogout,
      updateUser: handleUpdateUser,
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
