# Patch Rules Firestore yang Disarankan

Rules sekarang sudah bisa berjalan, tetapi bagian `payment_requests` masih terlalu longgar karena siswa pemilik dokumen bisa `update` dokumen request setelah dibuat. Untuk pemakaian jangka panjang, sebaiknya siswa hanya boleh membuat/mengubah request saat status masih `pending`, dan tidak boleh mengubah field admin seperti `approved_by`, `approved_at`, `rejected_by`, `admin_note`.

Ganti bagian:

```js
match /payment_requests/{yearId} {
  ...
}
```

dengan versi yang lebih ketat ini:

```js
match /payment_requests/{yearId} {
  allow read: if isStaff();
  allow create: if signedIn();
  allow update: if isStaff();
  allow delete: if isAdmin();

  match /months/{monthId} {
    allow read: if isStaff();
    allow create: if signedIn();
    allow update: if isStaff();
    allow delete: if isAdmin();

    match /records/{uid} {
      allow read: if isOwner(uid) || isStaff();

      allow create: if isOwner(uid) && request.resource.data.status == "pending";

      allow update: if isStaff() || (
        isOwner(uid) &&
        resource.data.status in ["pending", "rejected"] &&
        request.resource.data.status == "pending" &&
        !request.resource.data.diff(resource.data).affectedKeys().hasAny([
          "approved_by",
          "approved_at",
          "rejected_by",
          "rejected_at",
          "admin_note"
        ])
      );

      allow delete: if isAdmin();
    }
  }
}
```

Catatan: setelah paste rules ini di Firebase Console, publish rules lalu coba lagi alur upload bukti SPP siswa dan ACC admin.
