import { createContext, useContext, useState, useEffect } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { auth, googleProvider, db } from '../firebase';

const AuthContext = createContext();

export function useAuth() {
  return useContext(AuthContext);
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState('');

  // Check admin status: first try Firestore 'admins' collection (supports multiple admins),
  // then fallback to custom claim (for backward compatibility with set-admin.cjs)
  const checkAdminStatus = async (currentUser) => {
    try {
      // Method 1: Check Firestore admins collection (email-based, manageable from dashboard)
      const adminDocRef = doc(db, 'admins', currentUser.email);
      const adminDoc = await getDoc(adminDocRef);
      if (adminDoc.exists() && adminDoc.data().active === true) {
        return true;
      }

      // Method 2: Fallback to custom claim (set via set-admin.cjs)
      const tokenResult = await currentUser.getIdTokenResult();
      if (tokenResult.claims.admin === true) {
        return true;
      }

      return false;
    } catch (err) {
      console.error('Admin check error:', err);
      // If Firestore check fails (rules not set up yet), fallback to custom claim only
      try {
        const tokenResult = await currentUser.getIdTokenResult();
        return tokenResult.claims.admin === true;
      } catch {
        return false;
      }
    }
  };

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      if (currentUser) {
        const adminStatus = await checkAdminStatus(currentUser);
        if (adminStatus) {
          setUser(currentUser);
          setIsAdmin(true);
          setAuthError('');
        } else {
          setAuthError('Akses ditolak. Akun Anda belum memiliki hak Admin. Hubungi administrator.');
          await signOut(auth);
          setUser(null);
          setIsAdmin(false);
        }
      } else {
        setUser(null);
        setIsAdmin(false);
      }
      setLoading(false);
    });
    return unsubscribe;
  }, []);

  const loginWithGoogle = async () => {
    setAuthError('');
    try {
      const result = await signInWithPopup(auth, googleProvider);
      const adminStatus = await checkAdminStatus(result.user);
      if (!adminStatus) {
        setAuthError('Akses ditolak. Akun Anda belum memiliki hak Admin. Hubungi administrator.');
        await signOut(auth);
        return null;
      }
      return result.user;
    } catch (error) {
      console.error('Login error:', error);
      throw error;
    }
  };

  const logout = async () => {
    try {
      await signOut(auth);
      setAuthError('');
    } catch (error) {
      console.error('Logout error:', error);
      throw error;
    }
  };

  const value = {
    user,
    isAdmin,
    loading,
    authError,
    loginWithGoogle,
    logout,
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}
