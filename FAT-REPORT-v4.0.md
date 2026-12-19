# TakeHome Website v4.0 — Laporan Final Acceptance Testing (FAT)

**Tanggal FAT:** 19 Desember 2026  
**Sumber:** TakeHome-Website-v4.0-RC1.zip  
**Status Rilis:** **Siap Rilis Publik sebagai alat estimasi edukatif** dengan catatan pengujian lintas-browser/perangkat fisik dan pengecekan silang konsultan pajak belum dilakukan di lingkungan build ini (bukan produk payroll/pajak tersertifikasi).

## 1. Perbaikan yang Diterapkan dari RC1 ke v4.0

1. **Bug Perhitungan Biaya Jabatan PPh 21 (`js/engine/simulate.js`):**
   - Di RC1, biaya jabatan dihitung per bulan (`min(5% × bruto bulan, Rp500.000)`), sehingga pegawai bergaji di bawah Rp10 juta yang menerima THR/bonus mengalami kekurangan pengurang biaya jabatan. Contoh: gaji Rp8.000.000/bulan + THR 1× Maret (TK/0, JKP aktif, Risiko 1, UMK Rp5.000.000, bruto kena pajak setahun Rp108.128.000) menghasilkan biaya jabatan **Rp5.089.200** (kurang **Rp317.200**).
   - Di v4.0, biaya jabatan tahunan dihitung sesuai **PMK 168/2023 Pasal 10 ayat (2)**: `min(round(5% × bruto kena pajak setahun), activeMonths × Rp500.000)` → menghasilkan **Rp5.406.400** (dan untuk masa kerja mulai tengah tahun 3 bulan pada Rp15.500.000/bulan dibatasi **Rp1.500.000**).
2. **Overflow Horizontal Mobile 375px (`css/components.css`):**
   - Aturan `.negotiate { grid-template-columns: 1fr .8fr }` di `components.css` menimpa media query `@media (max-width: 720px)` di `layout.css`, menyebabkan overflow horizontal (`scrollWidth: 392` pada viewport `375px`). Diperbaiki sehingga `overflow: false` pada seluruh ukuran layar (`375px`, `768px`, `1024px`, `1440px`).
3. **Tumpang Tindih Stempel `ESTIMASI` & Tampilan Tablet 768px (`css/components.css`, `css/layout.css`):**
   - Stempel `ESTIMASI` pada `.hero-ticket` sebelumnya menimpa tulisan `"Belum final"` (1440px) dan catatan kaki (768px). Dipindahkan ke kanan atas kartu dengan `pointer-events: none`.
   - Hero ditumpuk 1 kolom pada `<= 980px` dan `.ticket-amount` / `.ticket-row b` diberi `white-space: nowrap` agar angka tidak terpotong ke 2 baris pada 768px.
   - Tautan navigasi mobile (`375px`) diberi `white-space: nowrap; flex: 0 0 auto;` agar tidak membungkus ke 2 baris.
4. **Notifikasi Skenario Inline & Pemberitahuan Rekonsiliasi Dinamis (`index.html`, `js/main.js`):**
   - Mengganti `alert()` pemblokir browser saat batas 5 skenario / input tidak valid dengan notifikasi inline `#scenarioNotice` (`role="status"`, `aria-live="polite"`).
   - Judul/isi pemberitahuan rekonsiliasi pajak kini diperbarui dinamis saat rekonsiliasi Pasal 17 selesai dihitung.
   - Penomoran bagian (eyebrow) diperbaiki berurutan `01` hingga `10`.
   - Versi pada `package.json` dan footer diperbarui menjadi `4.0.0` / `VERSI 4.0`.

## 2. Pengujian yang Benar-Benar Berhasil

- **Unit & Regression Test (`npm test`):** **49/49 lulus** (termasuk 2 uji regresi baru untuk biaya jabatan tahunan PMK 168/2023 dan batas masa kerja tengah tahun).
- **Real Browser FAT (Chromium headless via Selenium, `file://`):**
  - Pemuatan halaman, judul, token CSS (`--accent: #c8f169`), background tema gelap (`rgb(12, 14, 11)`) dan tema terang (`rgb(244, 240, 232)`).
  - Responsivitas **0 overflow horizontal** di **375×812**, **768×1024**, **1024×768**, dan **1440×900** (terverifikasi dari tangkapan layar dan pengukuran DOM `scrollWidth`).
  - Tidak ada tautan navigasi yang membungkus baris (`wrappedNavLinks: []`) pada seluruh viewport.
  - Kasus payroll lengkap 12 bulan (Rp8.000.000 + THR 1×, TK/0, JKP ya, Risiko 1, UMK Rp5.000.000) menampilkan ringkasan biaya jabatan tepat **Rp5.406.400** dan notifikasi rekonsiliasi dinamis.
  - Kasus validasi `activeMonths = 15` memblokir kalkulasi dan menampilkan status `"Input perlu diperbaiki"`.
  - Multi-skenario: simpan 5 skenario, tolak skenario ke-6 dengan notifikasi inline non-blokir, hapus skenario mengurangi jumlah baris menjadi 4.
  - Ketahanan `localStorage`: JSON rusak (`{BAD JSON!!!`) diabaikan saat reload dan kalkulator tetap boot normal.
  - Audit XSS: payload `<img src=x onerror=window.__xss=1>Alpha` pada nama skenario di-escape (`window.__xss === false`).
  - Cetak PDF nyata: emulasi `@media print` menyembunyikan header/hero/simulator/select dan menampilkan `#payslip` berlatar putih; `Page.printToPDF` menghasilkan berkas PDF valid (`%PDF-1.4`, 43.963 byte).
  - Audit tautan internal: 0 anchor `#` yang rusak.
- **Validasi Audit CSV & Toggle Perusahaan:** lulus pada uji smoke DOM Node (`takehome-proyeksi.csv`, toggle `companyPays` menyembunyikan `.cost-panel`).

## 3. Pengujian yang Gagal

- Tidak ada kegagalan pada suite unit test (49/49) maupun pengujian fungsional/visual yang berhasil dijalankan di Chromium headless setelah perbaikan.
- Catatan konsol browser pada lingkungan offline: `net::ERR_INTERNET_DISCONNECTED` untuk Google Fonts eksternal (wajar karena sandbox tidak memiliki akses internet; font jatuh kembali ke system sans/mono).

## 4. Pengujian yang Tidak Dapat Dilakukan

1. Pengujian di **Firefox, Safari, Edge**, serta perangkat fisik **Android/iOS**.
2. Pengujian koneksi jaringan lokal via `http://127.0.0.1` di Chromium sandbox (karena isolasi jaringan container memblokir loopback browser, sehingga FAT dijalankan via `file://` dengan `--allow-file-access-from-files`).
3. Uji klik unduh CSV langsung ke disk dari Chromium cloud/headless dan verifikasi visual isi file CSV hasil unduhan browser (pengujian unduh CSV dilakukan melalui DOM smoke test di Node).
4. Uji **lintas-sistem dengan payroll export resmi** perusahaan nyata dan tinjauan konsultan pajak bersertifikat.
5. Pengujian pemuatan **Google Fonts online** serta verifikasi header keamanan produksi (HTTPS, CSP, `X-Content-Type-Options`, `Referrer-Policy`).

## 5. Regulasi 2026 yang Sudah Terverifikasi

- **Batas Upah Jaminan Pensiun (JP) 2026:** Rp10.547.400/bulan (Jan–Feb 2026) dan **Rp11.086.300/bulan mulai 1 Maret 2026** (Surat BPJS Ketenagakerjaan `B/1226/022026`, 25 Februari 2026, berdasarkan PP 45/2015).
- **BPJS Kesehatan PPU 2026:** total 5% (4% perusahaan, 1% pekerja), batas atas **Rp12.000.000/bulan**, batas bawah UMK/UMP (Perpres 82/2018 jo. Perpres 64/2020 jo. Perpres 59/2024; tidak ada perubahan tarif KRIS per 2026).
- **JKK/JKM & Rekomposisi JKP (PP 44/2015 jo. PP 49/2023 jo. PP 6/2025):**
  - Peserta JKP: JKK 0,10% / 0,40% / 0,75% / 1,13% / 1,60% dan JKM 0,20%.
  - Non-JKP: JKK 0,24% / 0,54% / 0,89% / 1,27% / 1,74% dan JKM 0,30%.
- **PTKP 2026:** tetap mengacu pada **PMK 101/PMK.010/2016** (TK/0 Rp54.000.000; +Rp4.500.000 kawin; +Rp4.500.000/tanggungan maks. 3).
- **Tarif Progresif Pasal 17 (UU 7/2021 / HPP):** 5% (s.d. Rp60 jt), 15% (>60–250 jt), 25% (>250–500 jt), 30% (>500 jt–5 M), 35% (>5 M).
- **Biaya Jabatan & Skema TER (PP 58/2023 & PMK 168/2023):** 5% dari bruto setahun maks. Rp6.000.000/tahun atau Rp500.000/bulan aktif; bruto pajak mencakup JKK, JKM, dan BPJS Kesehatan perusahaan (tidak mencakup JHT/JP perusahaan).

## 6. Regulasi atau Kondisi yang Masih Membutuhkan Verifikasi

- **Keringanan JKK Padat Karya Januari 2026 (PP 7/2025 jo. PP 36/2025):** aplikasi menerapkan formula `reliefRate - jkpReallocation` (yang menghasilkan 0% pada risiko 1 peserta JKP); pengguna wajib mencocokkan tagihan aktual BPJS Ketenagakerjaan perusahaan untuk bulan iuran Januari 2026.
- **Status K/I, Pegawai Tidak Tetap, Pesangon, Multi-Pemberi Kerja, Natura, dan Pengecualian Usaha Mikro/Kecil BPJS Kesehatan:** berada di luar ruang lingkup simulator.
- **PPh 21 DTP / Insentif Sektoral 2026 (PMK 105/2025):** tidak dimodelkan; pengguna harus mengonfirmasi sendiri apakah berhak atas insentif.
- **Penyesuaian Tarif NPWP/NIK 120%:** toggle NPWP bersifat informatif dan tidak mengubah kalkulasi.
- **UMK/UMP 2026 per Kabupaten/Kota:** wajib dimasukkan manual oleh pengguna sesuai daerah kerja resmi.
