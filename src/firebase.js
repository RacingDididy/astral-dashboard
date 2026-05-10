import { initializeApp } from 'firebase/app';
import { getFirestore } from 'firebase/firestore';
import { getAnalytics } from "firebase/analytics";
import { getAuth, GoogleAuthProvider } from 'firebase/auth';

const firebaseConfig = {
  apiKey: "AIzaSyAFtysuVT9JL70uPqhTsofX9TBfMf-PbmM",
  authDomain: "astral-merch.firebaseapp.com",
  projectId: "astral-merch",
  storageBucket: "astral-merch.firebasestorage.app",
  messagingSenderId: "936685326202",
  appId: "1:936685326202:web:c98a8535d1bbfbbdd2d0c3",
  measurementId: "G-HS8Y6WJMMS"
};

const app = initializeApp(firebaseConfig);
const analytics = getAnalytics(app);
export const db = getFirestore(app);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
export default app;
