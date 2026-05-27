var DEFAULT_ROOT_FOLDER_ID = '15WHhxVUmQY919-aMt2MMcLfyXdIKmqoZ';
var UPLOAD_TOKEN = 'SSB_MOJANG_DRIVE_2026_9f7c2a15WH';

function doGet() {
  return jsonResponse({
    ok: true,
    status: 'success',
    service: 'SSB Google Drive Upload API',
    rootFolderId: DEFAULT_ROOT_FOLDER_ID
  });
}

function doPost(event) {
  try {
    var payload = JSON.parse(event.postData && event.postData.contents || '{}');

    if (UPLOAD_TOKEN && payload.token !== UPLOAD_TOKEN) {
      throw new Error('Token upload tidak valid.');
    }

    validateUploadPayload(payload);

    var root = DriveApp.getFolderById(DEFAULT_ROOT_FOLDER_ID);
    var categoryFolder = getOrCreateFolder(root, cleanText(payload.folderName, 'dokumen_lain'));
    var targetFolder = resolveTargetFolder(categoryFolder, payload);
    var parsedData = parseDataUrl(payload.dataUrl);
    var bytes = Utilities.base64Decode(parsedData.base64);
    var filename = cleanFilename(payload.filename || 'upload');
    var mimeType = cleanText(payload.mimeType || parsedData.mimeType, 'application/octet-stream');
    var blob = Utilities.newBlob(bytes);
    blob.setName(filename);
    blob.setContentType(mimeType);
    var file = targetFolder.createFile(blob);

    file.setDescription([
      'Uploaded from SSB web app',
      'Category: ' + cleanText(payload.category, '-'),
      'Owner: ' + cleanText(payload.ownerName, '-'),
      'Owner ID: ' + cleanText(payload.ownerId, '-')
    ].join('\n'));

    if (payload.makePublic !== false) {
      file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
    }

    return jsonResponse({
      ok: true,
      status: 'success',
      file: {
        id: file.getId(),
        name: file.getName(),
        mimeType: file.getMimeType(),
        size: file.getSize(),
        webViewLink: file.getUrl(),
        viewUrl: 'https://drive.google.com/uc?export=view&id=' + file.getId(),
        thumbnailUrl: 'https://drive.google.com/thumbnail?id=' + file.getId() + '&sz=w1200',
        downloadUrl: 'https://drive.google.com/uc?export=download&id=' + file.getId(),
        folderId: targetFolder.getId(),
        folderName: targetFolder.getName()
      }
    });
  } catch (error) {
    return jsonResponse({
      ok: false,
      status: 'error',
      message: error.message || String(error),
      error: error.message || String(error)
    });
  }
}

function validateUploadPayload(payload) {
  var allowedMimeTypes = {
    'image/jpeg': true,
    'image/jpg': true,
    'image/png': true,
    'image/webp': true,
    'text/plain': true,
    'application/pdf': true
  };
  var mimeType = cleanText(payload.mimeType);
  if (!allowedMimeTypes[mimeType]) {
    throw new Error('Tipe file tidak diizinkan: ' + mimeType);
  }

  var dataUrl = cleanText(payload.dataUrl);
  if (dataUrl.length > 3000000) {
    throw new Error('File terlalu besar untuk endpoint Apps Script. Kompres foto lebih kecil.');
  }
}

function resolveTargetFolder(categoryFolder, payload) {
  var year = cleanText(payload.year);
  var month = cleanText(payload.month);
  var owner = cleanText(payload.ownerName || payload.ownerId);

  var folder = categoryFolder;
  if (year) folder = getOrCreateFolder(folder, year);
  if (month) folder = getOrCreateFolder(folder, month);
  if (owner) folder = getOrCreateFolder(folder, cleanFilename(owner));
  return folder;
}

function parseDataUrl(dataUrl) {
  var text = cleanText(dataUrl);
  var match = text.match(/^data:([^;]+);base64,(.+)$/);
  if (!match) throw new Error('Format data file tidak valid.');
  return {
    mimeType: match[1],
    base64: match[2]
  };
}

function getOrCreateFolder(parent, name) {
  var safeName = cleanFilename(name || 'dokumen_lain');
  var existing = parent.getFoldersByName(safeName);
  if (existing.hasNext()) return existing.next();
  return parent.createFolder(safeName);
}

function cleanText(value, fallback) {
  var text = String(value || '').trim();
  return text || String(fallback || '').trim();
}

function cleanFilename(value) {
  return cleanText(value, 'file')
    .replace(/[\\/:*?"<>|#%{}[\]^~`]+/g, '_')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 120);
}

function jsonResponse(data) {
  return ContentService
    .createTextOutput(JSON.stringify(data))
    .setMimeType(ContentService.MimeType.JSON);
}
