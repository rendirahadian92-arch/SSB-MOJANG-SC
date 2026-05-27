// auth.js
// Sistem login/register/reset password untuk Firebase Authentication + Firestore.
// File ini otomatis membuat dokumen users/{uid} dan players/{uid} bila akun lama belum punya profil Firestore.

import {
  auth,
  firestoreDb,
  doc,
  getDoc,
  setDoc,
  serverTimestamp,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  updateProfile,
  onAuthStateChanged
} from "./firebase_config.js";

const APP_NAME = "SSB TRFL MOJANG TANGSEL SC";

function $(id) {
  return document.getElementById(id);
}

function safeText(value, fallback = "") {
  const text = String(value ?? "").trim();
  return text || fallback;
}

function normalizeRole(value) {
  const role = String(value || "").toLowerCase();

  if (["admin", "superadmin", "owner"].includes(role)) return "admin";
  if (["coach", "pelatih"].includes(role)) return "coach";
  if (["player", "siswa", "pemain"].includes(role)) return "player";

  return "player";
}

function normalizeStatus(value) {
  const status = String(value || "aktif").toLowerCase();

  if (["aktif", "active"].includes(status)) return "aktif";
  if (status === "pending") return "pending";
  if (["nonaktif", "inactive", "blocked"].includes(status)) return "nonaktif";

  return "aktif";
}

function nameFromEmail(email) {
  const base = String(email || "pemain").split("@")[0];
  return base
    .replace(/[._-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

function showMessage(message, type = "info") {
  const box = $("messageBox");

  if (!box) {
    alert(message);
    return;
  }

  box.textContent = message;
  box.className = `message-box active ${type}`;

  clearTimeout(showMessage.timer);
  showMessage.timer = setTimeout(() => {
    box.className = "message-box";
  }, 4800);
}

function setButtonLoading(button, loadingText = "Memproses...") {
  if (!button) return () => {};

  const oldHTML = button.innerHTML;
  button.disabled = true;
  button.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> ${loadingText}`;

  return () => {
    button.disabled = false;
    button.innerHTML = oldHTML;
  };
}

async function getUserDoc(uid) {
  const snap = await getDoc(doc(firestoreDb, "users", uid));
  return snap.exists() ? { id: snap.id, ...snap.data() } : null;
}

async function getPlayerDoc(uid) {
  const snap = await getDoc(doc(firestoreDb, "players", uid));
  return snap.exists() ? { id: snap.id, ...snap.data() } : null;
}

async function getCoachDoc(uid) {
  const snap = await getDoc(doc(firestoreDb, "coaches", uid));
  return snap.exists() ? { id: snap.id, ...snap.data() } : null;
}

async function ensureUserProfile(user, fallbackRole = "player", fallbackName = "") {
  const uid = user.uid;
  const email = String(user.email || "").trim().toLowerCase();

  let userDoc = await getUserDoc(uid);

  if (userDoc) {
    return userDoc;
  }

  const playerDoc = await getPlayerDoc(uid);

  if (playerDoc) {
    const payload = {
      uid,
      email: playerDoc.email || email,
      nama: playerDoc.nama || playerDoc.name || fallbackName || nameFromEmail(email),
      name: playerDoc.name || playerDoc.nama || fallbackName || nameFromEmail(email),
      role: "player",
      status: playerDoc.status || "aktif",
      created_at: playerDoc.created_at || serverTimestamp(),
      updated_at: serverTimestamp()
    };

    await setDoc(doc(firestoreDb, "users", uid), payload, { merge: true });
    return { id: uid, ...payload };
  }

  const coachDoc = await getCoachDoc(uid);

  if (coachDoc) {
    const payload = {
      uid,
      email: coachDoc.email || email,
      nama: coachDoc.nama || coachDoc.name || fallbackName || nameFromEmail(email),
      name: coachDoc.name || coachDoc.nama || fallbackName || nameFromEmail(email),
      role: "coach",
      status: coachDoc.status || "aktif",
      created_at: coachDoc.created_at || serverTimestamp(),
      updated_at: serverTimestamp()
    };

    await setDoc(doc(firestoreDb, "users", uid), payload, { merge: true });
    return { id: uid, ...payload };
  }

  const role = normalizeRole(fallbackRole);
  const name = safeText(fallbackName, nameFromEmail(email));

  const payload = {
    uid,
    email,
    nama: name,
    name,
    role,
    status: role === "admin" ? "pending" : "aktif",
    created_at: serverTimestamp(),
    updated_at: serverTimestamp()
  };

  await setDoc(doc(firestoreDb, "users", uid), payload, { merge: true });

  if (role === "player") {
    await setDoc(doc(firestoreDb, "players", uid), {
      uid,
      email,
      nama: name,
      name,
      role: "player",
      status: "aktif",
      status_spp: "pending",
      posisi: "Pemain",
      kelas: "-",
      nomor_punggung: "-",
      created_at: serverTimestamp(),
      updated_at: serverTimestamp()
    }, { merge: true });
  }

  if (role === "coach") {
    await setDoc(doc(firestoreDb, "coaches", uid), {
      uid,
      email,
      nama: name,
      name,
      role: "coach",
      status: "aktif",
      jabatan: "Pelatih",
      posisi: "Pelatih",
      created_at: serverTimestamp(),
      updated_at: serverTimestamp()
    }, { merge: true });
  }

  return { id: uid, ...payload };
}

function saveSession(user, profile) {
  const role = normalizeRole(profile.role);
  const sessionData = {
    uid: user.uid,
    email: user.email || profile.email || "",
    role,
    status: profile.status || "aktif",
    nama: profile.nama || profile.name || nameFromEmail(user.email),
    ...profile
  };

  localStorage.setItem("uid", user.uid);
  localStorage.setItem("userEmail", user.email || "");
  localStorage.setItem("role", role);
  localStorage.setItem("userRole", role);
  localStorage.setItem("userData", JSON.stringify(sessionData));
}

function redirectAfterLogin(profile) {
  const role = normalizeRole(profile.role);

  if (role === "admin") {
    window.location.href = "dashboard.html";
    return;
  }

  if (role === "coach") {
    window.location.href = "dashboard.html";
    return;
  }

  window.location.href = "dashboard.html";
}

async function handleLogin(event) {
  event.preventDefault();

  const emailInput = $("loginEmail");
  const passwordInput = $("loginPassword");
  const submitBtn = $("loginBtn");

  const email = safeText(emailInput?.value).toLowerCase();
  const password = safeText(passwordInput?.value);

  if (!email || !password) {
    showMessage("Email dan password wajib diisi.", "error");
    return;
  }

  const stopLoading = setButtonLoading(submitBtn, "Login...");

  try {
    const result = await signInWithEmailAndPassword(auth, email, password);
    const profile = await ensureUserProfile(result.user, "player");

    const status = normalizeStatus(profile.status);

    if (status === "nonaktif") {
      showMessage("Akun ini nonaktif. Hubungi admin.", "error");
      stopLoading();
      return;
    }

    saveSession(result.user, profile);
    showMessage("Login berhasil. Mengalihkan ke dashboard...", "success");

    setTimeout(() => {
      redirectAfterLogin(profile);
    }, 700);
  } catch (error) {
    console.error(error);

    let message = "Login gagal. Periksa email dan password.";

    if (error.code === "auth/user-not-found") {
      message = "Akun tidak ditemukan.";
    }

    if (error.code === "auth/wrong-password" || error.code === "auth/invalid-credential") {
      message = "Email atau password salah.";
    }

    if (error.code === "auth/too-many-requests") {
      message = "Terlalu banyak percobaan login. Coba lagi nanti.";
    }

    showMessage(message, "error");
  } finally {
    stopLoading();
  }
}

async function handleRegister(event) {
  event.preventDefault();

  const nameInput = $("registerName");
  const emailInput = $("registerEmail");
  const passwordInput = $("registerPassword");
  const submitBtn = $("registerBtn");

  const name = safeText(nameInput?.value);
  const email = safeText(emailInput?.value).toLowerCase();
  const password = safeText(passwordInput?.value);
  const role = "player";

  if (!name || !email || !password) {
    showMessage("Nama, email, dan password wajib diisi.", "error");
    return;
  }

  if (password.length < 6) {
    showMessage("Password minimal 6 karakter.", "error");
    return;
  }

  const stopLoading = setButtonLoading(submitBtn, "Mendaftar...");

  try {
    const result = await createUserWithEmailAndPassword(auth, email, password);

    try {
      await updateProfile(result.user, {
        displayName: name
      });
    } catch (profileError) {
      console.warn("Update displayName gagal:", profileError);
    }

    const profile = await ensureUserProfile(result.user, role, name);

    saveSession(result.user, profile);
    showMessage("Akun berhasil dibuat. Mengalihkan ke dashboard...", "success");

    setTimeout(() => {
      redirectAfterLogin(profile);
    }, 700);
  } catch (error) {
    console.error(error);

    let message = "Pendaftaran gagal.";

    if (error.code === "auth/email-already-in-use") {
      message = "Email sudah terdaftar. Silakan login.";
    }

    if (error.code === "auth/invalid-email") {
      message = "Format email tidak valid.";
    }

    if (error.code === "auth/weak-password") {
      message = "Password terlalu lemah. Minimal 6 karakter.";
    }

    showMessage(message, "error");
  } finally {
    stopLoading();
  }
}

async function handleForgotPassword(event) {
  event.preventDefault();

  const emailInput = $("forgotEmail");
  const submitBtn = $("forgotBtn");
  const email = safeText(emailInput?.value).toLowerCase();

  if (!email) {
    showMessage("Masukkan email terlebih dahulu.", "error");
    return;
  }

  const stopLoading = setButtonLoading(submitBtn, "Mengirim...");

  try {
    await sendPasswordResetEmail(auth, email);
    showMessage("Link reset password sudah dikirim ke email.", "success");
  } catch (error) {
    console.error(error);
    showMessage("Gagal mengirim reset password. Pastikan email benar.", "error");
  } finally {
    stopLoading();
  }
}

function bindTabs() {
  const tabLogin = $("tabLogin");
  const tabRegister = $("tabRegister");
  const tabForgot = $("tabForgot");

  const loginPanel = $("loginPanel");
  const registerPanel = $("registerPanel");
  const forgotPanel = $("forgotPanel");

  function showPanel(panelName) {
    [tabLogin, tabRegister, tabForgot].forEach((tab) => {
      if (tab) tab.classList.remove("active");
    });

    [loginPanel, registerPanel, forgotPanel].forEach((panel) => {
      if (panel) panel.classList.remove("active");
    });

    if (panelName === "login") {
      tabLogin?.classList.add("active");
      loginPanel?.classList.add("active");
    }

    if (panelName === "register") {
      tabRegister?.classList.add("active");
      registerPanel?.classList.add("active");
    }

    if (panelName === "forgot") {
      tabForgot?.classList.add("active");
      forgotPanel?.classList.add("active");
    }
  }

  tabLogin?.addEventListener("click", () => showPanel("login"));
  tabRegister?.addEventListener("click", () => showPanel("register"));
  tabForgot?.addEventListener("click", () => showPanel("forgot"));

  showPanel("login");
}

function bindForms() {
  $("loginForm")?.addEventListener("submit", handleLogin);
  $("registerForm")?.addEventListener("submit", handleRegister);
  $("forgotForm")?.addEventListener("submit", handleForgotPassword);
}

function checkExistingLogin() {
  const path = window.location.pathname.toLowerCase();

  if (!path.endsWith("index.html") && !path.endsWith("/") && !path.endsWith("/index")) {
    return;
  }

  onAuthStateChanged(auth, async (user) => {
    if (!user) return;

    try {
      const profile = await ensureUserProfile(user, "player");

      if (normalizeStatus(profile.status) === "nonaktif") {
        return;
      }

      saveSession(user, profile);
    } catch (error) {
      console.warn("Cek login lama gagal:", error);
    }
  });
}

document.addEventListener("DOMContentLoaded", () => {
  document.title = document.title || `${APP_NAME} Login`;
  bindTabs();
  bindForms();
  checkExistingLogin();
});
