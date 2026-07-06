import { initializeApp } from "firebase/app";
import { getAnalytics } from "firebase/analytics";
const firebaseConfig = {
  apiKey: "AIzaSyA7yFebyu6wVG7Nc9HXLEleTCN3uE4iELU",
  authDomain: "foodsave-e584e.firebaseapp.com",
  projectId: "foodsave-e584e",
  storageBucket: "foodsave-e584e.firebasestorage.app",
  messagingSenderId: "177436606713",
  appId: "1:177436606713:web:91be4574d17077d63f2228",
  measurementId: "G-D4GHJVNW7Z"
};

const app = initializeApp(firebaseConfig);
const analytics = getAnalytics(app);
