import {
  firestoreDb,
  doc,
  getDoc
} from './firebase_config.js';

const DEFAULT_ROOT_FOLDER_ID = '15WHhxVUmQY919-aMt2MMcLfyXdIKmqoZ';
const DEFAULT_UPLOAD_WEB_APP_URL = 'https://script.google.com/macros/s/AKfycbxJ3FMcpGNdRQm4XPyDhZID7dw99IJFUL7zMfaKF726ZTtrAUoCcVn2zbABATmNOwfyWQ/exec';
const DEFAULT_UPLOAD_TOKEN = 'SSB_MOJANG_DRIVE_2026_9f7c2a15WH';
const OLD_UPLOAD_WEB_APP_IDS = [
  'AKfycbyEEdYEVUCdHTh_pMWPeldfV0g1_LY5O66cRGvTmI6Chy9Nc-3YFYqsryYkhu_eF-Hgzg'
];

const CATEGORY_FOLDER_NAMES = {
  player_photo: 'foto_atlet',
  coach_photo: 'foto_pelatih',
  spp_proof: 'laporan_spp',
  qris: 'qris',
  activity_photo: 'foto_kegiatan',
  document: 'dokumen_lain'
};

let cachedSettings = null;

function cleanText(value, fallback = '') {
  const text = String(value || '').trim();
  return text || fallback;
}

function cleanFilename(value) {
  return cleanText(value, 'file')
    .replace(/[\\/:*?"<>|#%{}[\]^~`]+/g, '_')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 120);
}

function resolveUploadEndpoint(value) {
  const endpoint = cleanText(value, DEFAULT_UPLOAD_WEB_APP_URL);
  const isOldEndpoint = OLD_UPLOAD_WEB_APP_IDS.some((id) => endpoint.includes(id));
  return isOldEndpoint ? DEFAULT_UPLOAD_WEB_APP_URL : endpoint;
}

function extensionFromFile(file) {
  const name = String(file?.name || '');
  const ext = name.includes('.') ? name.split('.').pop().toLowerCase() : '';
  if (ext) return ext;
  const map = {
    'image/jpeg': 'jpg',
    'image/jpg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp',
    'application/pdf': 'pdf'
  };
  return map[file?.type] || 'bin';
}

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Gagal membaca file untuk upload Drive.'));
    reader.readAsDataURL(file);
  });
}

function canvasToBlob(canvas, type, quality) {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Gagal mengompres gambar sebelum upload Drive.'));
    }, type, quality);
  });
}

async function compressImageForAppsScript(file, options = {}) {
  if (!String(file?.type || '').startsWith('image/')) return file;

  const maxSizeBytes = Number(options.maxSizeBytes || 1800 * 1024);
  const maxDimension = Number(options.maxDimension || 1800);

  if (file.size <= maxSizeBytes) return file;

  const objectUrl = URL.createObjectURL(file);

  try {
    const img = await new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error('Foto tidak bisa dibaca untuk kompres upload Drive.'));
      image.src = objectUrl;
    });

    let width = img.naturalWidth || img.width;
    let height = img.naturalHeight || img.height;

    if (width > height && width > maxDimension) {
      height = Math.round((height * maxDimension) / width);
      width = maxDimension;
    } else if (height > maxDimension) {
      width = Math.round((width * maxDimension) / height);
      height = maxDimension;
    }

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, 0, 0, width, height);

    const qualities = [0.82, 0.72, 0.62, 0.52];
    let output = null;

    for (const quality of qualities) {
      output = await canvasToBlob(canvas, 'image/jpeg', quality);
      if (output.size <= maxSizeBytes) break;
    }

    const filename = cleanFilename(String(file.name || 'upload.jpg').replace(/\.[^.]+$/, '')) + '.jpg';
    return new File([output], filename, {
      type: 'image/jpeg',
      lastModified: Date.now()
    });
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export async function loadDriveSettings(force = false) {
  if (cachedSettings && !force) return cachedSettings;

  const snap = await getDoc(doc(firestoreDb, 'system_settings', 'app'));
  cachedSettings = snap.exists() ? snap.data() : {};
  return cachedSettings;
}

export async function uploadFileToDrive(file, options = {}) {
  if (!file) throw new Error('File upload belum dipilih.');

  const settings = options.settings || await loadDriveSettings();
  const endpoint = resolveUploadEndpoint(settings.drive_upload_web_app_url || settings.driveUploadWebAppUrl);
  const token = cleanText(settings.drive_upload_token || settings.driveUploadToken, DEFAULT_UPLOAD_TOKEN);

  if (!endpoint) {
    throw new Error('Endpoint Google Drive belum disetel di system_settings/app.drive_upload_web_app_url.');
  }

  const category = cleanText(options.category, 'document');
  const folderName = cleanText(options.folderName || CATEGORY_FOLDER_NAMES[category], CATEGORY_FOLDER_NAMES.document);
  const uploadFile = await compressImageForAppsScript(file, options);
  const ext = extensionFromFile(uploadFile);
  const prefix = cleanText(options.prefix);
  const baseName = cleanFilename(options.filename || uploadFile.name || `${category}.${ext}`);
  const filename = cleanFilename(prefix ? `${prefix}_${baseName}` : baseName);
  const dataUrl = await readFileAsDataUrl(uploadFile);

  const response = await fetch(endpoint, {
    method: 'POST',
    body: JSON.stringify({
      token,
      rootFolderId: cleanText(settings.drive_root_folder_id || settings.driveRootFolderId, DEFAULT_ROOT_FOLDER_ID),
      category,
      folderName,
      ownerId: cleanText(options.ownerId),
      ownerName: cleanText(options.ownerName),
      year: cleanText(options.year),
      month: cleanText(options.month),
      filename,
      mimeType: uploadFile.type || 'application/octet-stream',
      dataUrl,
      makePublic: settings.drive_make_public !== 'off'
    })
  });

  const text = await response.text();
  let result = {};

  try {
    result = JSON.parse(text);
  } catch (error) {
    throw new Error('Respons upload Drive tidak valid.');
  }

  const success = result.ok === true || result.status === 'success';

  if (!response.ok || !success) {
    throw new Error(result.error || result.message || 'Upload ke Google Drive gagal.');
  }

  return result.file;
}

export function driveImageUrl(file) {
  if (!file) return '';
  if (file.id) return `https://drive.google.com/thumbnail?id=${encodeURIComponent(file.id)}&sz=w1200`;
  if (file.thumbnailUrl) return file.thumbnailUrl;
  return file.viewUrl || file.downloadUrl || file.webViewLink || '';
}
