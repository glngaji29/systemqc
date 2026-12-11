# PANDUAN PENGGUNAAN SISTEM LAPORAN HARIAN QUALITY CONTROL (QC)

Sistem Aplikasi Web Quality Control (QC) ini dirancang khusus untuk operasional manufaktur terpadu pada lingkungan **Laragon (PHP 8.3 + SQLite)**. Sistem ini **berdiri sendiri (standalone)** tanpa ketergantungan pada Google Apps Script (AppSheet), cepat, aman, dan dapat diakses melalui browser di komputer maupun smartphone internal.

---

## 1. CARA MENJALANKAN APLIKASI DI LARAGON

Aplikasi telah terpasang di direktori:
`C:\laragon\www\systemqc\`

### Langkah Membuka Aplikasi:
1. Buka aplikasi **Laragon** di komputer Anda.
2. Klik tombol **"Start All"** pada Laragon (Apache & MySQL).
3. Buka browser (Chrome, Edge, Firefox), lalu buka salah satu alamat berikut:
   - **`http://localhost/systemqc`**
   - Atau **`http://systemqc.test`**
4. Alternatif tanpa Apache (menggunakan PHP Built-in Server):
   - Buka PowerShell / Terminal di folder `C:\laragon\www\systemqc`
   - Jalankan: `php -S localhost:8000`
   - Buka browser di: `http://localhost:8000`

---

## 2. DAFTAR AKUN & HAK AKSES ROLE

Sistem dilengkapi dengan 11 akun bawaan dengan hak akses yang telah disesuaikan:

| Role | Username | Password | Wewenang & Hak Akses |
|---|---|---|---|
| **Admin** | `admin` | `admin123` | **Super Administrator**: Akses penuh ke seluruh menu, tambah/edit/hapus user, reset password, memantau semua tanggal. |
| **Leader QC** | `leader` | `leader123` | **Leader QC**: Edit, input, memantau, mencari, dan filter semua laporan & database. |
| **QA** | `qa` | `qa123` | **Quality Assurance**: Audit mutu, validasi, edit & verifikasi seluruh data laporan. |
| **QT** | `qt` | `qt123` | **Quality Technical**: Analisis teknis, evaluasi problem, edit & filter seluruh data. |
| **Kabag (Manager)** | `kabag` | `kabag123` | **Manager View Only**: Memantau dashboard, filter data, review riwayat semua mesin & tanggal, tanpa izin mengubah/menghapus data. |
| **Incoming QC** | `incoming` | `qc123` | Laporan Incoming, Database Incoming, Supplier, Jenis NG, Problem Supplier. |
| **IPQC** | `ipqc` | `qc123` | Laporan IPQC Proses (MC 01 - 08) & IPQC Assy (Meja Assy 01 - 04). Mode operator: hanya data hari ini. |
| **OQC** | `oqc` | `qc123` | Laporan Outgoing Reguler & Daftar Reject. |
| **OQC Aji** | `oqc_aji` | `qc123` | Laporan Outgoing Aji & Daftar Reject. |
| **OQC Inoac** | `oqc_inoac` | `qc123` | Laporan Outgoing Inoac & Daftar Reject. |
| **OQC Export** | `oqc_export` | `qc123` | Laporan Outgoing Export & Database Part Export. |

> **Catatan Login Cepat:** Pada halaman login terdapat tombol **"Akses Cepat Akun Demo (1-Klik)"** untuk memudahkan pergantian role saat demo atau pengujian.

---

## 3. NAVIGASI MENU & STRUKTUR PENGELOMPOKKAN

Menu sidebar berada di samping kiri, dapat dibuka-tutup (*collapse / expand*), dan telah dikelompokkan:
1. **Utama**:
   - `Dashboard QC`: Indikator KPI real-time, status mesin injection, status meja assy, Pareto chart defect, dan grafik trend reject 7 hari.
2. **Database QC**:
   - `Database Manpower QC`: Nama MP, Role, Stamp, Checklist MC 01-35, Checklist Meja Assy 01-13, Password custom, dan Checklist Hak Akses 20 Modul.
   - `Database Manpower Produksi`: Nama MP, Kode Operator, Role (Injection / Assy).
   - `Database Customer`: Nama Pelanggan.
   - `Database Supplier`: Nama Supplier dan Kategori (Material, Subpart, Part).
   - `Database Incoming`: Kode Item otomatis (`Nama | Nomor | Supplier`), Kategori, Supplier.
   - `Database IRD Item`: Standar mutu pemeriksaan FORM-QC-01 REV.03 (Incoming, Process, Final Inspection), gambar ilustrasi kemasan/label, dan poin pemeriksaan sampel.
   - `Database Part Reguler`: Kode Part otomatis (`Nama | Kode Mold | Type`), Nomor Part, Customer.
   - `Database Part Export`: Kode Part otomatis (`Nama | Nomor | Type | Kategori`).
   - `Database Jenis NG`: Standar nama-nama defect (Short mold, Sink mark, Silver, Flashing, dll).
3. **Laporan QC**:
   - `Laporan IPQC Proses`: Grid Mesin Injection (MC 01 - 35), validasi proses, sketch tanda tangan, 3 periode check.
   - `Laporan IPQC Assy`: Grid Meja Assembly (Meja Assy 01 - 13), 3 periode check.
   - `Laporan Outgoing Reguler`: Pemeriksaan pengiriman part reguler.
   - `Laporan Outgoing Aji`: Pemeriksaan pengiriman ke PT Aji.
   - `Laporan Outgoing Inoac`: Pemeriksaan pengiriman ke PT Inoac.
   - `Laporan Outgoing Export`: Pemeriksaan pengiriman export.
4. **Problem & Tindakan**:
   - `Daftar Reject Harian`: Catatan part reject harian, penyebab, disposisi, dan PIC.
   - `Daftar Problem Supplier`: Kasus defect supplier, upload foto ilustrasi, frekuensi 1 tahun, Corrective Action & IMS.
   - `Daftar Keluhan Pelanggan`: Rekap komplain pelanggan & penanganan sementara.
   - `Corrective Action`: Analisis akar masalah (5 Why) & tindakan perbaikan (CAPA).
   - `Preventive Action`: Tindakan pencegahan sistematis agar problem tidak terulang.

---

## 4. ALUR & ATURAN KHUSUS TIAP MODUL

### A. Laporan Harian Incoming & Integrasi Problem Supplier
1. Tanggal dan waktu inspeksi otomatis terisi waktu saat ini.
2. Pilih **Kode Item** dari dropdown pencarian:
   - Nomor Item, Kategori, dan Supplier akan **otomatis terisi**.
3. **Aturan Dokumen Pendukung Otomatis**:
   - Jika Kategori **Material** &rarr; Pilihan dokumen otomatis terkunci hanya **CoA**.
   - Jika Kategori **Part** &rarr; Pilihan dokumen otomatis terkunci hanya **IRD**.
   - Jika Kategori **Subpart** &rarr; Bisa memilih **CoA**, **IRD**, atau **CoA & IRD**.
4. Bagian **Problem & Defect** bersifat fleksibel (bisa menambah beberapa baris jenis NG dan kuantitas defect).
5. **Otomatisasi Masalah ke Problem Supplier**:
   - Jika laporan incoming memiliki temuan defect (Qty NG > 0), sistem **secara otomatis langsung mencatat ke Daftar Problem Supplier**.
   - Muncul notifikasi pop-up memandu operator untuk langsung mengunggah **Foto Ilustrasi Masalah**.

### B. Daftar Problem Supplier
1. Dapat dibuat otomatis dari Laporan Incoming atau ditambahkan manual.
2. **Frekuensi Problem (1 Tahun)**: Dihitung otomatis oleh sistem berdasarkan riwayat supplier, item, dan jenis NG yang sama selama 365 hari terakhir.
3. **Tanggal Problem Terakhir**: Sistem otomatis melacak tanggal kejadian sebelumnya dengan kombinasi supplier + item + NG yang sama.
4. **Ilustrasi Foto**: Foto diunggah langsung dari galeri HP atau kamera/komputer, dengan pratinjau instan (*preview*) dan fitur zoom foto.
5. **Corrective Action**:
   - Jika memilih **Return**: Form menampilkan Qty Return dan Status Return.
   - Jika memilih **Sortir**: Form menampilkan Qty Total, Qty OK, Qty NG, dan Status Sortir.
   - Jika memilih **Repair**: Form menampilkan Qty Total, Qty OK, Qty NG, dan Status Repair.
   - Jika memilih **Lainnya**: Input teks deskripsi tindakan korektif manual.
6. **Informasi Masalah Supplier (IMS)**:
   - Start Date, End Date, Jawaban IMS 1, dan Verifikasi (OK / NG).
   - **Aturan Verifikasi**: Jika Verifikasi **OK**, kolom Jawaban IMS 2 otomatis disembunyikan. Kolom Jawaban IMS 2 hanya muncul jika Verifikasi dinilai **NG**.

### C. Laporan IPQC Proses (Mesin MC 01 - 35)
1. **Tampilan Kotak Mesin (MC)**:
   - Secara default menampilkan mesin MC sesuai penugasan operator yang login (atau MC 01 - 35 untuk Admin/Leader/QA/QT/Kabag).
   - **Warna Putih**: Belum diperiksa sama sekali (0 part jalan).
   - **Warna Kuning**: Sedang berlangsung (sudah ada part yang dicek, namun belum semua periode awal-tengah-akhir terisi atau status masih Open).
   - **Warna Hijau**: Selesai / Close (seluruh periode awal, tengah, akhir telah lengkap terisi atau status telah ditutup).
2. **Multi-Part per MC**: 1 mesin dapat menjalankan beberapa part sekaligus dengan menekan tombol **"+ Part"**.
3. **Validasi Proses (Y/N)**:
   - Default tidak aktif. Jika diceklis:
     - Nomor validasi format **`001/MC/Bulan/Tahun`** otomatis terisi dan berurutan secara terpusat menyambung antar operator.
     - Nama Setter mesin.
     - Kondisi start: After Set up, After Break &ge; 1 jam, atau Stop Proses karena problem.
     - Checklist visual produk (20 kriteria cacat spesifikasi).
     - Check part weight: berat standar, berat aktual, dan % kestabilan proses otomatis.
     - **Tanda Tangan Digital (Sketch Canvas)**: Operator QC dan Leader Produksi dapat langsung menandatangani di layar sentuh HP/tablet atau mouse komputer, lengkap dengan tombol reset/hapus jika salah gores.
     - Fitur **"Reset Validasi"** tersedia jika operator tidak sengaja mencentang validasi.
4. **3 Periode Check (Awal, Tengah, Akhir)**:
   - Stamp waktu akan **otomatis tercatat seketika saat operator mengisi No. Box atau Qty Check**.
5. **Perubahan Planning**:
   - Jika mesin mengalami pergantian rencana mold/part, operator dapat menekan tombol **"Ganti Plan"** &rarr; status mesin langsung Close dengan menyertakan alasan.
6. **Keamanan Akses Data**:
   - Operator QC biasa **hanya dapat melihat data hari ini**.
   - Admin, Leader, QA, QT, dan Kabag dapat memfilter tanggal berapa pun di masa lalu dan memantau riwayat part yang pernah berjalan pada mesin tersebut.

### D. Laporan IPQC Assy (Meja Assy 01 - 13)
- Memiliki sistem warna kotak (Putih, Kuning, Hijau), multi-part per meja, 3 periode check otomatis, dan penutupan perubahan planning yang sama dengan IPQC Proses.

### E. Database IRD Item (Inspection Result Data) & Integrasi Laporan Incoming
1. **Format Standar Industri FORM-QC-01 REV.03**:
   - Sistem mengadopsi standar resmi lembar inspeksi IRD yang memuat identitas Supplier/Subcont, Product Name, Product No, Lot No, Received Date, Qty Received, tanda tangan pemeriksa (*Inspected*) & penyetuju (*Approved*), foto ilustrasi, tabel 5 sampel, nomor instrumen, catatan, riwayat revisi, serta cap keputusan akhir (*Judgement OK / NG*).
2. **Kategori Modul IRD**:
   - **IRD Incoming (Aktif)**: Standar inspeksi mutu untuk material & part yang baru tiba dari supplier.
   - **IRD Process (IPQC)**: Siap dikonfigurasi untuk inspeksi proses injection / assembly.
   - **IRD Final Inspection (OQC)**: Siap dikonfigurasi untuk inspeksi outgoing part sebelum kirim.
3. **Penyimpanan Gambar Ilustrasi & Poin Pemeriksaan**:
   - Setiap master IRD dapat dilampirkan banyak foto ilustrasi (seperti foto kantong kemasan resin *TOYOLAC THERMOPLASTIC RESIN* dan foto close-up label *TYPE FRTP RESIN 450G-20S*).
   - Dilengkapi tabel dinamis untuk menentukan: *Item Checked*, *Methode* (Visual, Ukur, Lab), *Standard Spesifikasi*, dan jumlah sampel.
4. **Otomatisasi Saat Input Laporan Harian Incoming**:
   - Saat operator memilih Item Incoming pada formulir laporan harian, sistem otomatis melacak dan menampilkan panel **"Standar Pemeriksaan IRD"**.
   - Menampilkan galeri foto ilustrasi standar sehingga operator incoming dapat langsung mencocokkan kemasan/label fisik barang.
   - Menampilkan tabel pengecekan 5 sampel interaktif:
     - Tersedia tombol cepat **"Set Semua Sample OK"** (1-klik untuk seluruh sampel).
     - Tombol sampel dapat diklik secara individual untuk beralih antara status **OK** (hijau) atau **NG** (merah).
     - Kolom *Judgment* otomatis menjadi **O** jika seluruh sampel OK, dan menjadi **X** jika ada sampel NG.
     - Status dokumen pendukung IRD otomatis tercentang **Y - Ada**.
5. **Cetak Lembar IRD Resmi FORM-QC-01**:
   - Pada tabel Laporan Harian Incoming, baris yang telah diperiksa memiliki tombol **"Sheet IRD"**.
   - Membuka formulir asli persis sesuai format acuan perusahaan, lengkap dengan QR code tanda tangan, foto ilustrasi, cap OK/NG, dan tombol cetak A4 instan.

---

## 5. FITUR PERLINDUNGAN ANTI-DOUBLE SUBMISSION

Untuk memastikan data tidak terkirim dua kali (*double submit*) akibat klik ganda yang tidak disengaja atau koneksi lambat:
1. Setiap tombol simpan langsung terkunci (*disabled*) seketika saat diklik pertama kali.
2. Label tombol berubah menjadi animasi putar **"Menyimpan..."**.
3. Sistem menyertakan **Token Idempotency Unik** pada setiap pengiriman formulir; backend server akan menolak request duplikat dengan token yang sama.

---

## 6. BACKUP DATABASE

Database sistem berupa file SQLite yang berada di:
`C:\laragon\www\systemqc\data\systemqc.sqlite`

Untuk melakukan pencadangan (*backup*), cukup salin (*copy*) file `systemqc.sqlite` tersebut ke media penyimpanan eksternal atau Google Drive secara berkala.

