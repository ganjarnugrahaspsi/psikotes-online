# Panduan Setup Google Sheets + Apps Script + Vercel

Panduan ini menjelaskan langkah konfigurasi agar aplikasi **Psikotes Online (DISC, PAPI Kostick, CFIT)** menggunakan **Google Sheets** sebagai database terpusat melalui **Google Apps Script Web App** dan **Vercel API Routes (`/api/...`)**.

---

## 1. Buat Google Sheet & Pasang `Code.gs`

1. Buka [https://sheets.new](https://sheets.new) untuk membuat Google Sheet baru (beri nama mis. `Database Psikotes HRD`).
2. Di menu atas Google Sheet, klik **Extensions → Apps Script**.
3. Hapus seluruh isi default di `Code.gs`, lalu salin & tempel seluruh isi file [`apps-script/Code.gs`](../apps-script/Code.gs).
4. Klik **Save** (Ctrl+S).

---

## 2. Konfigurasi Script Properties & Jalankan `setup()`

1. Di editor Apps Script, klik ikon **Project Settings (⚙️)** di panel kiri.
2. Gulir ke bagian **Script Properties**, lalu klik **Add script property** untuk menambahkan:
   - `APP_SECRET` → Buat string acak panjang (minimal 32 karakter hex, **simpan nilainya** karena harus sama persis dengan `APPS_SCRIPT_SECRET` di Vercel).
   - `BOOTSTRAP_HRD_PIN` → PIN awal HRD pilihan Anda (minimal 6 karakter, mis. bukan `123456`).
   - *(Opsional)* `SPREADSHEET_ID` → Kosongkan jika Apps Script dibuka langsung dari Google Sheet di atas. Isi hanya jika Apps Script dibuat terpisah.
3. Kembali ke tab **Editor (`<>`)**, pilih fungsi **`setup`** pada dropdown fungsi di toolbar atas, lalu klik **Run**.
4. Saat pertama kali dijalankan, klik **Review Permissions → pilih akun Google Anda → Advanced → Go to ... (unsafe) → Allow**.
5. Pastikan di Google Sheet otomatis terbentuk **6 sheet dengan header beku**:
   - `Invitations`
   - `Candidates`
   - `Results`
   - `Evaluations`
   - `Settings` *(berisi `hrPinHash` + `hrPinSalt`, bukan PIN plaintext)*
   - `AuditLog`
6. Periksa kembali **Script Properties**: `BOOTSTRAP_HRD_PIN` otomatis terhapus oleh fungsi `setup()`.

---

## 3. Deploy Google Apps Script sebagai Web App

1. Di editor Apps Script, klik **Deploy → New deployment**.
2. Klik ikon ⚙️ di sebelah *Select type* → pilih **Web app**.
3. Atur:
   - **Description**: `Psikotes Online Backend v1`
   - **Execute as**: **Me** (akun Google Anda)
   - **Who has access**: **Anyone** *(wajib agar server Vercel bisa memanggil; seluruh akses tetap ditolak jika tanpa `APP_SECRET` valid)*
4. Klik **Deploy** dan **salin Web App URL** (berakhiran `/exec`).

> **Catatan update:** Jika nanti Anda mengedit `Code.gs`, deploy ulang lewat **Deploy → Manage deployments → Edit (ikon pensil) → Version: New version → Deploy** agar URL `/exec` tetap sama.

---

## 4. Environment Variable di Vercel

Tambahkan variabel berikut di **Vercel Dashboard → Project `psikotes-online-hrd` → Settings → Environment Variables** (pilih tipe **Secret** untuk semua secret, centang **Production**):

| Nama Variable | Tipe | Wajib | Keterangan |
|---|---|---|---|
| `APPS_SCRIPT_URL` | Secret / Config | Ya | URL Web App Google Apps Script (berakhiran `/exec`) |
| `APPS_SCRIPT_SECRET` | Secret | Ya | Harus **sama persis** dengan `APP_SECRET` di Script Properties |
| `SESSION_SIGNING_SECRET` | Secret | Ya | String acak panjang (≥ 32 karakter) untuk tanda tangan cookie sesi HRD |
| `HRD_PIN_PEPPER` | Secret | Opsional | String acak tambahan untuk memperkuat hash PIN HRD |
| `INITIAL_HRD_PIN` | Secret | Opsional | Hanya dipakai jika `BOOTSTRAP_HRD_PIN` belum diset saat `setup()`. Hapus segera setelah login pertama |

Atau tambahkan lewat CLI PowerShell (di folder proyek):
```powershell
cd "C:\Users\HRGA\.gemini\antigravity\scratch\psikotes-disc"
vercel env add APPS_SCRIPT_URL production
vercel env add APPS_SCRIPT_SECRET production
vercel env add SESSION_SIGNING_SECRET production
vercel env add HRD_PIN_PEPPER production
```

Untuk membuat secret acak aman di PowerShell dengan Node.js:
```powershell
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Setelah seluruh Environment Variable terisi, deploy ulang ke produksi:
```powershell
vercel deploy --prod --yes
```

---

## 5. Migrasi Data Lama ke Google Sheets

Jika sebelumnya Anda sudah memiliki data di browser (`localStorage`) atau file backup `.json`:
1. Buka aplikasi live di Vercel → masuk **Dashboard HRD** menggunakan PIN yang Anda atur.
2. Buka tab **Pengaturan** → bagian **Cadangkan & Migrasi Data Lama ke Google Sheets**:
   - Klik **Migrasi Data Lama (`localStorage`) ke Google Sheets** (untuk data di browser tersebut), **atau**
   - Pilih file backup lama di **Atau Migrasi dari File Backup Lama (`.json`)**.
3. Sistem memigrasikan secara *idempotent* (data duplikat otomatis dilewati) dan mencatat aksi `MIGRATION` di sheet `AuditLog`.

---

## 6. Checklist Pengujian Wajib

### A. Keamanan & Autentikasi
- [ ] Buka URL Web App Apps Script langsung di browser (`GET`): harus ditolak (`ok: false`, `403`).
- [ ] Panggil `POST` ke URL Apps Script tanpa `secret` atau dengan `secret` salah: harus mengembalikan `401 Unauthorized`.
- [ ] Panggil `GET /api/hrd/bootstrap` tanpa cookie sesi HRD: harus mengembalikan `401`.
- [ ] Cek `index.html` dan tampilan login HRD: tidak ada teks PIN bawaan `123456`.
- [ ] Uji login salah **5 kali berturut-turut**: percobaan ke-5 harus terkunci sementara (`429`) selama 15 menit dan tercatat `LOGIN_FAIL` di `AuditLog`.
- [ ] Uji **Ganti PIN** di tab Pengaturan: setelah diganti, sesi lama di browser lain harus otomatis ditolak saat melakukan aksi.

### B. Fungsionalitas Lintas Perangkat (CRUD)
- [ ] Buat undangan baru di tab **Undangan & Link Tes** → pastikan baris baru muncul di sheet `Invitations`, dan URL link **hanya berisi `?invite=<KODE_ACAK>`** (tanpa nama/email/posisi).
- [ ] Buka link undangan di HP / jendela Incognito → nama, posisi, jenis tes, dan durasi otomatis terambil dari server.
- [ ] Klik **Ubah** pada undangan → ubah posisi/durasi/status → simpan → pastikan berubah di Google Sheet dan muncul sama saat halaman di-refresh di perangkat lain.
- [ ] Buka modal Ubah Undangan di **2 tab berbeda**, simpan di Tab 1, lalu simpan di Tab 2 → Tab 2 harus ditolak `409 Conflict` karena `updatedAt` usang.
- [ ] Submit tes dari kandidat dengan kode undangan → otomatis masuk ke sheet `Results`, `Candidates`, dan `Evaluations`, serta status undangan berubah menjadi `Selesai`.
- [ ] Buka ulang link undangan yang sama (untuk tes tunggal) → harus ditolak *"Kode undangan ini sudah pernah digunakan."*
- [ ] Ubah **Status Seleksi** dan **Catatan HRD** → refresh di browser lain → pastikan tetap sama.
- [ ] Ubah **Pengaturan** (`Nama Perusahaan`, durasi default, tampilkan hasil) → refresh Portal di Incognito → pastikan berubah.
- [ ] Hapus undangan & hasil tes uji → pastikan baris terhapus di Google Sheets dan tercatat di `AuditLog`.

### C. Formula Injection & Idempotensi
- [ ] Masukkan nama kandidat atau catatan HRD diawali `=1+1`, `+SUM(1,2)`, `-1+1`, atau `@cmd` → pastikan di sel Google Sheet tersimpan sebagai teks (berawalan `'`), **tidak** dieksekusi sebagai rumus.
- [ ] Kirim ulang payload `/api/results/submit` dengan `submissionId` yang sama → respons mengembalikan `duplicate: true` dan jumlah baris di sheet `Results` **tidak bertambah**.

### D. Retry Offline
- [ ] Saat di akhir tes, matikan koneksi internet (DevTools → Offline) lalu klik **Kirim Jawaban & Selesaikan Tes** → muncul banner *"Ada Hasil Tes Belum Terkirim ke Server"*.
- [ ] Nyalakan kembali internet lalu klik **Kirim Ulang Sekarang** → hasil terkirim ke Google Sheets tanpa duplikat.

### E. Simulasi Dua Kandidat Submit Bersamaan (`LockService`)
Jalankan perintah PowerShell berikut untuk mengirim 2 submit berbeda **secara paralel**:
```powershell
$url = "https://psikotes-online-hrd.vercel.app/api/results/submit"
$j1 = @{
  submissionId = "race_test_1_" + [DateTimeOffset]::UtcNow.ToUnixTimeSeconds()
  testType = "DISC"
  candidateName = "Uji Paralel A"
  position = "QA"
  durationSeconds = 120
  tabSwitches = 0
  answers = @(@{most=0;least=1}) * 24
  scoreData = @{ patterns = @{ change = @{ displayCode = "D" } }; profile = @{ title = "Test" } }
} | ConvertTo-Json -Depth 6
$j2 = @{
  submissionId = "race_test_2_" + [DateTimeOffset]::UtcNow.ToUnixTimeSeconds()
  testType = "DISC"
  candidateName = "Uji Paralel B"
  position = "QA"
  durationSeconds = 125
  tabSwitches = 0
  answers = @(@{most=2;least=3}) * 24
  scoreData = @{ patterns = @{ change = @{ displayCode = "S" } }; profile = @{ title = "Test" } }
} | ConvertTo-Json -Depth 6

$job1 = Start-Job -ScriptBlock { param($u,$b) Invoke-RestMethod -Uri $u -Method Post -ContentType "application/json" -Body $b } -ArgumentList $url,$j1
$job2 = Start-Job -ScriptBlock { param($u,$b) Invoke-RestMethod -Uri $u -Method Post -ContentType "application/json" -Body $b } -ArgumentList $url,$j2
Receive-Job -Job $job1,$job2 -Wait | ConvertTo-Json -Depth 4
Remove-Job $job1,$job2
```
- [ ] Kedua job mengembalikan `ok: true` dan `duplicate: false`.
- [ ] Buka sheet `Results` → **keduanya** (`Uji Paralel A` dan `Uji Paralel B`) tercatat sebagai 2 baris terpisah tanpa saling menimpa.
