# Security Specification — MiniGame Consol By DEE

## 1. Data Invariants
1. **Default-Deny Catch-All**: Semua path yang tidak dideklarasikan secara eksplisit ditolak (`allow read, write: if false`).
2. **Verified Admin Gate**: Akses tulis/baca ke `tenants`, `invoices`, `events`, dan `admins` hanya diizinkan untuk pengguna yang login dengan email terverifikasi (`email_verified == true`) dan terdaftar sebagai admin (email bootstrap `dee.electronic01@gmail.com` atau dokumen di `/admins/{uid}`).
3. **Partner Onboarding Isolation**: Calon mitra terverifikasi (`email_verified == true`) hanya boleh membuat pengajuan dengan `status == 'Menunggu Review'`, `submittedByUid == request.auth.uid`, serta hanya boleh membaca pengajuan miliknya sendiri (`resource.data.submittedByUid == request.auth.uid`). Perubahan status menjadi `Disetujui` atau `Ditolak` beserta penerbitan `issuedAppId` / `issuedEmbedKey` hanya diizinkan bagi admin.
4. **Terminal State Locking**: Pengajuan mitra yang sudah berstatus `Disetujui` atau `Ditolak` dan invoice yang sudah `Lunas` tidak dapat diubah oleh non-admin.
5. **Relational Invoice Integrity**: Pembuatan dokumen di `/invoices/{invoiceId}` mensyaratkan dokumen tenant rujukan (`/tenants/$(tenantId)`) sudah ada atau dibuat dalam batch atomik yang sama (`existsAfter`).
6. **Strict Bounds & Temporal Integrity**: Setiap string memiliki batas panjang maksimum, array `allowedGames` dan `selectedGames` dibatasi maksimal 16 item dan tipe elemen pertama divalidasi, serta timestamp server (`createdAt` / `updatedAt`) wajib sama dengan `request.time`.

## 2. "Dirty Dozen" Payloads (Harus Ditolak dengan PERMISSION_DENIED)
1. **Unauthenticated Tenant Read**: Anonim mencoba membaca `/tenants/ten_1`.
2. **Email Spoofing Admin**: Token membawa email admin dengan `email_verified: false` mencoba menulis `/tenants/ten_bad`.
3. **Shadow Field Injection (Ghost Key)**: Pengaju mitra menyertakan field ilegal `isAdmin: true` atau `issuedAppId: 'hack'` saat `create` di `/partner_applications/app_1`.
4. **Status Shortcutting on Create**: Calon mitra membuat `/partner_applications/app_2` langsung dengan `status: 'Disetujui'`.
5. **Identity Spoofing on Onboarding**: User A membuat `/partner_applications/app_3` dengan `submittedByUid: 'user_B'`.
6. **PII Blanket List**: Non-admin menjalankan `list` pada `/partner_applications` tanpa filter `submittedByUid == request.auth.uid`.
7. **PII Get Leak**: User B mencoba `get` dokumen `/partner_applications/app_user_A`.
8. **ID Poisoning**: Penyerang mengirim document ID sepanjang 500 karakter atau mengandung `/` / spasi ke `/tenants/{id}`.
9. **Array Overflow / Type Poisoning**: Payload mengirim `selectedGames` berisi 25 item atau `[123]` (bukan string).
10. **Orphaned Invoice**: Membuat `/invoices/inv_orphan` dengan `tenantId: 'tidak_ada'`.
11. **Timestamp Forgery**: Payload mengirim `createdAt` mundur 1 tahun dari `request.time`.
12. **Self-Assigned Admin Escalation**: Non-admin mencoba menulis `/admins/{uid}` untuk mengangkat dirinya sendiri sebagai admin.
