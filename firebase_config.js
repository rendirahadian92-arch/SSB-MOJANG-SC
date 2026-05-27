// firebase_config.js
// Konfigurasi utama Firebase untuk Authentication, Firestore, dan Realtime Database.
// Storage tidak dipakai agar tetap gratis.
// Versi ini memakai Firebase CDN v10.12.5 dan dibuat kompatibel untuk file-file lama aplikasi.

import {
  initializeApp,
  getApps,
  getApp
} from "https://www.gstatic.com/firebasejs/10.12.5/firebase-app.js";

import {
  getAuth,
  setPersistence,
  browserLocalPersistence,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  sendPasswordResetEmail,
  updateProfile,
  deleteUser
} from "https://www.gstatic.com/firebasejs/10.12.5/firebase-auth.js";

import {
  getFirestore,
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  serverTimestamp,
  query,
  where,
  orderBy,
  limit,
  writeBatch,
  increment,
  Timestamp,
  arrayUnion,
  arrayRemove
} from "https://www.gstatic.com/firebasejs/10.12.5/firebase-firestore.js";

import {
  getDatabase,
  ref,
  get,
  child,
  onValue,
  off,
  set,
  update,
  remove,
  push
} from "https://www.gstatic.com/firebasejs/10.12.5/firebase-database.js";

const firebaseConfig = {
  apiKey: "AIzaSyDmg3RlxkYdYDHc0juKfbaZZ6uXNHlsI0Q",
  authDomain: "sdn-rbt-03-rendi-rahadian.firebaseapp.com",
  databaseURL: "https://sdn-rbt-03-rendi-rahadian-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "sdn-rbt-03-rendi-rahadian",
  storageBucket: "sdn-rbt-03-rendi-rahadian.firebasestorage.app",
  messagingSenderId: "290304092172",
  appId: "1:290304092172:web:4ad0938710b5b41713a629"
};

function isPlaceholder(value) {
  const text = String(value || "").trim();

  return (
    !text ||
    text.includes("GANTI_DENGAN") ||
    text.includes("ISI_") ||
    text.includes("YOUR_") ||
    text.includes("PASTE_")
  );
}

function showConfigError(invalidFields) {
  const message = [
    "Firebase config belum diisi dengan benar.",
    "Field bermasalah:",
    invalidFields.join(", ")
  ].join("\n");

  console.error(message);

  const renderError = () => {
    if (!document.body) return;

    const oldError = document.getElementById("firebaseConfigErrorOverlay");
    if (oldError) oldError.remove();

    const errorBox = document.createElement("div");
    errorBox.id = "firebaseConfigErrorOverlay";
    errorBox.style.cssText = `
      position: fixed;
      inset: 0;
      z-index: 999999;
      background: linear-gradient(135deg, #07130d, #00351d);
      color: white;
      display: grid;
      place-items: center;
      padding: 24px;
      font-family: Arial, sans-serif;
    `;

    errorBox.innerHTML = `
      <div style="
        max-width: 720px;
        background: rgba(255,255,255,.1);
        border: 1px solid rgba(255,255,255,.25);
        border-radius: 24px;
        padding: 28px;
        box-shadow: 0 24px 70px rgba(0,0,0,.35);
      ">
        <h1 style="margin:0 0 12px; color:#ffd166;">Firebase Config Belum Benar</h1>
        <p style="line-height:1.6; margin:0 0 16px;">
          Login gagal karena config Firebase masih kosong atau placeholder.
        </p>
        <div style="
          background: rgba(0,0,0,.25);
          border-radius: 16px;
          padding: 16px;
          line-height:1.7;
          font-size:14px;
        ">
          <b>Field bermasalah:</b><br>
          ${invalidFields.map((field) => `- ${field}`).join("<br>")}
        </div>
      </div>
    `;

    document.body.appendChild(errorBox);
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", renderError);
  } else {
    renderError();
  }

  throw new Error(message);
}

function validateFirebaseConfig(config) {
  const requiredFields = [
    "apiKey",
    "authDomain",
    "projectId",
    "appId",
    "messagingSenderId"
  ];

  const invalidFields = requiredFields.filter((field) => {
    return isPlaceholder(config[field]);
  });

  if (invalidFields.length > 0) {
    showConfigError(invalidFields);
  }
}

validateFirebaseConfig(firebaseConfig);

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);

const auth = getAuth(app);
const firestoreDb = getFirestore(app);
const realtimeDb = getDatabase(app);

// Alias agar file lama dan file baru sama-sama aman.
const db = realtimeDb;
const database = realtimeDb;
const firestore = firestoreDb;

// Auth persistence agar login tidak mudah keluar sendiri.
setPersistence(auth, browserLocalPersistence).catch((error) => {
  console.warn("Auth persistence gagal:", error);
});

// Dummy Storage agar file lama yang masih import storage tidak membuat aplikasi crash.
// Aplikasi tetap tidak memakai Firebase Storage.
const storage = null;

function storageRef() {
  throw new Error("Firebase Storage tidak dipakai. Gunakan base64 atau Firestore.");
}

async function uploadBytes() {
  throw new Error("Firebase Storage tidak dipakai. Upload file dimatikan.");
}

async function getDownloadURL() {
  throw new Error("Firebase Storage tidak dipakai. Download URL dimatikan.");
}

async function deleteObject() {
  throw new Error("Firebase Storage tidak dipakai. Delete file dimatikan.");
}

export {
  app,

  // Auth utama
  auth,
  setPersistence,
  browserLocalPersistence,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  sendPasswordResetEmail,
  updateProfile,
  deleteUser,

  // Firestore utama
  firestoreDb,
  firestore,
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  serverTimestamp,
  query,
  where,
  orderBy,
  limit,
  writeBatch,
  increment,
  Timestamp,
  arrayUnion,
  arrayRemove,

  // Realtime Database utama
  realtimeDb,
  db,
  database,
  ref,
  get,
  child,
  onValue,
  off,
  set,
  update,
  remove,
  push,

  // Dummy Storage compatibility
  storage,
  storageRef,
  uploadBytes,
  getDownloadURL,
  deleteObject
};
