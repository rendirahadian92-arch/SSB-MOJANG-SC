// firestore_service.js
// Helper Firestore agar halaman aplikasi tidak lagi memakai Realtime Database secara langsung.

import {
  firestoreDb,
  collection,
  doc,
  setDoc,
  getDoc,
  getDocs,
  updateDoc,
  deleteDoc,
  onSnapshot,
  query,
  where,
  orderBy,
  serverTimestamp
} from './firebase_config.js';

export const COLLECTIONS = {
  USERS: 'users',
  ADMIN_USERS: 'admin_users',
  COACHES: 'coaches',
  PLAYERS: 'players',
  ATTENDANCE: 'attendance',
  SPP_PAYMENTS: 'spp_payments',
  REPORTS: 'reports',
  PROGRAMS: 'programs',
  SCHEDULES: 'schedules',
  QR_CARDS: 'qr_cards',
  SETTINGS: 'system_settings',
  LOGS: 'system_logs'
};

export function cleanId(value) {
  return String(value || '').trim().replace(/[\/#[\]?]/g, '_');
}

export function nowServer() {
  return serverTimestamp();
}

export function normalizeMonth(value) {
  const raw = String(value || '').trim().toLowerCase();
  const map = {
    januari: 'januari', january: 'januari', jan: 'januari',
    februari: 'februari', february: 'februari', feb: 'februari',
    maret: 'maret', march: 'maret', mar: 'maret',
    april: 'april', apr: 'april',
    mei: 'mei', may: 'mei',
    juni: 'juni', june: 'juni', jun: 'juni',
    juli: 'juli', july: 'juli', jul: 'juli',
    agustus: 'agustus', august: 'agustus', aug: 'agustus',
    september: 'september', sep: 'september',
    oktober: 'oktober', october: 'oktober', oct: 'oktober',
    november: 'november', nov: 'november',
    desember: 'desember', december: 'desember', dec: 'desember'
  };
  return map[raw] || raw || 'unknown';
}

export function snapToArray(snapshot) {
  const rows = [];
  snapshot.forEach((item) => rows.push({ id: item.id, ...item.data() }));
  return rows;
}

export async function getDocument(collectionName, id) {
  const snap = await getDoc(doc(firestoreDb, collectionName, cleanId(id)));
  return snap.exists() ? { id: snap.id, ...snap.data() } : null;
}

export async function setDocument(collectionName, id, data, merge = true) {
  const payload = {
    ...data,
    updated_at: nowServer()
  };
  await setDoc(doc(firestoreDb, collectionName, cleanId(id)), payload, { merge });
  return { id: cleanId(id), ...payload };
}

export async function updateDocument(collectionName, id, data) {
  const payload = {
    ...data,
    updated_at: nowServer()
  };
  await updateDoc(doc(firestoreDb, collectionName, cleanId(id)), payload);
  return { id: cleanId(id), ...payload };
}

export async function deleteDocument(collectionName, id) {
  await deleteDoc(doc(firestoreDb, collectionName, cleanId(id)));
}

export async function listCollection(collectionName, options = {}) {
  const constraints = [];
  if (Array.isArray(options.where)) {
    options.where.forEach((rule) => constraints.push(where(rule[0], rule[1], rule[2])));
  }
  if (options.orderBy) {
    constraints.push(orderBy(options.orderBy.field, options.orderBy.direction || 'asc'));
  }
  const q = constraints.length ? query(collection(firestoreDb, collectionName), ...constraints) : collection(firestoreDb, collectionName);
  const snap = await getDocs(q);
  return snapToArray(snap);
}

export function listenCollection(collectionName, callback, options = {}) {
  const constraints = [];
  if (Array.isArray(options.where)) {
    options.where.forEach((rule) => constraints.push(where(rule[0], rule[1], rule[2])));
  }
  if (options.orderBy) {
    constraints.push(orderBy(options.orderBy.field, options.orderBy.direction || 'asc'));
  }
  const q = constraints.length ? query(collection(firestoreDb, collectionName), ...constraints) : collection(firestoreDb, collectionName);
  return onSnapshot(q, (snap) => callback(snapToArray(snap)));
}

export async function getUser(uid) {
  return getDocument(COLLECTIONS.USERS, uid);
}

export async function saveUser(uid, data) {
  return setDocument(COLLECTIONS.USERS, uid, {
    uid,
    ...data,
    created_at: data.created_at || nowServer()
  });
}

export async function getPlayers() {
  return listCollection(COLLECTIONS.PLAYERS, { orderBy: { field: 'nama', direction: 'asc' } });
}

export function listenPlayers(callback) {
  return listenCollection(COLLECTIONS.PLAYERS, callback, { orderBy: { field: 'nama', direction: 'asc' } });
}

export async function savePlayer(uid, data) {
  return setDocument(COLLECTIONS.PLAYERS, uid, {
    uid,
    ...data,
    created_at: data.created_at || nowServer()
  });
}

export async function getCoaches() {
  return listCollection(COLLECTIONS.COACHES, { orderBy: { field: 'nama', direction: 'asc' } });
}

export function listenCoaches(callback) {
  return listenCollection(COLLECTIONS.COACHES, callback, { orderBy: { field: 'nama', direction: 'asc' } });
}

export async function saveCoach(uid, data) {
  return setDocument(COLLECTIONS.COACHES, uid, {
    uid,
    ...data,
    created_at: data.created_at || nowServer()
  });
}

export function attendanceRecordRef(dateId, uid) {
  return doc(firestoreDb, COLLECTIONS.ATTENDANCE, cleanId(dateId), 'records', cleanId(uid));
}

export async function setAttendance(dateId, uid, data) {
  await setDoc(attendanceRecordRef(dateId, uid), {
    uid,
    tanggal: dateId,
    ...data,
    updated_at: nowServer()
  }, { merge: true });
}

export async function getAttendanceByDate(dateId) {
  const snap = await getDocs(collection(firestoreDb, COLLECTIONS.ATTENDANCE, cleanId(dateId), 'records'));
  return snapToArray(snap);
}

export function listenAttendanceByDate(dateId, callback) {
  return onSnapshot(collection(firestoreDb, COLLECTIONS.ATTENDANCE, cleanId(dateId), 'records'), (snap) => callback(snapToArray(snap)));
}

export function sppRecordRef(year, month, uid) {
  return doc(
    firestoreDb,
    COLLECTIONS.SPP_PAYMENTS,
    cleanId(year),
    'months',
    normalizeMonth(month),
    'records',
    cleanId(uid)
  );
}

export async function setSppPayment(year, month, uid, data) {
  await setDoc(sppRecordRef(year, month, uid), {
    uid,
    tahun: Number(year) || String(year),
    bulan: normalizeMonth(month),
    ...data,
    updated_at: nowServer()
  }, { merge: true });
}

export async function deleteSppPayment(year, month, uid) {
  await deleteDoc(sppRecordRef(year, month, uid));
}

export async function getSppPayment(year, month, uid) {
  const snap = await getDoc(sppRecordRef(year, month, uid));
  return snap.exists() ? { id: snap.id, ...snap.data() } : null;
}

export async function getSppMonth(year, month) {
  const snap = await getDocs(collection(firestoreDb, COLLECTIONS.SPP_PAYMENTS, cleanId(year), 'months', normalizeMonth(month), 'records'));
  return snapToArray(snap);
}

export async function saveReport(uid, data) {
  return setDocument(COLLECTIONS.REPORTS, uid, {
    uid,
    ...data,
    created_at: data.created_at || nowServer()
  });
}

export async function getReport(uid) {
  return getDocument(COLLECTIONS.REPORTS, uid);
}

export async function getSettings() {
  return getDocument(COLLECTIONS.SETTINGS, 'app') || {};
}

export async function saveSettings(data) {
  return setDocument(COLLECTIONS.SETTINGS, 'app', data);
}

export async function addSystemLog(data) {
  const id = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  return setDocument(COLLECTIONS.LOGS, id, {
    ...data,
    created_at: nowServer()
  });
}