# TakeHome 4.0.0-rc.1 — Release Candidate

Simulator edukatif untuk estimasi penghasilan pegawai tetap orang pribadi dalam negeri pada pemberi kerja swasta di Indonesia. Aplikasi berjalan di browser tanpa backend.

> **Status:** Release Candidate, belum dinyatakan sebagai payroll engine publik yang tersertifikasi. Hasil bukan slip gaji resmi, bukti potong, atau nasihat pajak.

## Menjalankan

Jalankan dari server statis (disarankan karena JavaScript menggunakan ES modules):

```bash
python -m http.server 8000
```

Buka `http://localhost:8000` dari folder proyek.

## Regulasi yang dikonfirmasi untuk parameter 2026

### PPh Pasal 21

- **TER A/B/C:** PP 58/2023, berlaku sejak 1 Januari 2024. Kategori mengikuti status PTKP. Pemotongan pegawai tetap pada masa selain masa pajak terakhir menggunakan TER sesuai PMK 168/2023.
- **Bruto kena pajak:** mencakup gaji/tunjangan, THR/bonus, serta iuran JKK, JKM, dan BPJS Kesehatan yang dibayar perusahaan. Iuran JHT/JP yang dibayar perusahaan tidak dimasukkan ke bruto pajak sesuai PMK 168/2023 Pasal 7.
- **Masa pajak terakhir:** rekonsiliasi menggunakan tarif progresif Pasal 17 UU 7/2021. Biaya jabatan dihitung otomatis 5% bruto dengan batas Rp500.000 per bulan; iuran JHT/JP pekerja dihitung otomatis dari simulasi. Pengurang tambahan seperti zakat wajib/iuran pensiun lain dapat dimasukkan oleh pengguna jika memenuhi syarat dan dibayar melalui pemberi kerja. Semua input harus dicocokkan dengan payroll aktual.
- **PTKP:** nilai TK/0 sampai K/3 mengikuti ketentuan PTKP yang berlaku.
- **Tidak dicakup:** PPh 21 DTP sektoral/insentif khusus 2026 (termasuk PMK 105/2025), pegawai tidak tetap, pesangon, penghasilan natura dengan perlakuan khusus, status K/I, penghasilan dari pemberi kerja lain, dan skema instansi pemerintah.

### BPJS Ketenagakerjaan

- **JHT:** 2% pekerja dan 3,7% pemberi kerja.
- **JP:** 1% pekerja dan 2% pemberi kerja. Batas upah 2026 adalah Rp10.547.400 per bulan untuk Januari–Februari 2026 dan Rp11.086.300 per bulan mulai Maret 2026, sesuai pemberitahuan resmi BPJS Ketenagakerjaan B/1226/022026.
- **JKK/JKM:** PP 49/2023 merekomposisi sebagian iuran untuk membiayai JKP. Untuk PPU yang terdaftar JKP, tarif JKK menjadi 0,10%, 0,40%, 0,75%, 1,13%, atau 1,60% menurut risiko dan JKM 0,20%. Jika tidak terdaftar JKP, tarif dasar JKK 0,24%, 0,54%, 0,89%, 1,27%, atau 1,74% dan JKM 0,30%. Karena status kepesertaan perusahaan tidak dapat diketahui otomatis, pengguna harus memilih status JKP; jika belum diketahui, biaya perusahaan ditampilkan parsial.
- **Keringanan padat karya:** PP 7/2025 memberikan keringanan JKK 50% bagi perusahaan industri padat karya tertentu yang memenuhi syarat, dan PP 36/2025 memperpanjang masa penyesuaian sampai iuran JKK Januari 2026. Untuk Januari 2026 aplikasi meminta status kelayakan perusahaan; formula keringanan dan rekomposisi JKP diterapkan sesuai pilihan. Setelah Januari 2026 tarif normal berlaku. Override manual tetap tersedia untuk mencocokkan tagihan BPJS perusahaan.
- **JKP:** pendanaannya melalui rekomposisi iuran JKK/JKM dan dukungan pemerintah; aplikasi tidak menambahkan JKP sebagai potongan baru pekerja atau biaya iuran tambahan perusahaan.

### BPJS Kesehatan

- Iuran PPU: 1% pekerja dan 4% pemberi kerja; batas atas dasar upah Rp12.000.000 per bulan.
- Batas bawah dasar upah menggunakan UMK atau UMP sesuai ketentuan Perpres 82/2018 sebagaimana diubah, termasuk Perpres 59/2024. Karena UMK/UMP berbeda menurut wilayah dan tahun, pengguna harus mengisi UMK/UMP resmi 2026 jika upah tetap di bawah Rp12 juta. Tanpa data itu, komponen BPJS Kesehatan tidak dihitung dan total potongan tidak diklaim lengkap.
- Pengecualian dan ketentuan khusus usaha mikro/kecil belum dimodelkan.

## Asumsi kalkulator

- Dasar upah BPJS yang digunakan: gaji pokok + tunjangan tetap.
- Tunjangan tidak tetap, THR, dan bonus masuk ke bruto kena pajak sesuai input simulasi; THR dimodelkan sebagai kelipatan gaji pokok + tunjangan tetap. Nilai THR aktual tetap harus ditentukan berdasarkan masa kerja dan aturan THR; simulator tidak menghitung hak THR/pro-rata.
- Masa kerja dapat dimulai pada bulan pilihan dan berjalan sejumlah bulan aktif secara berurutan hingga Desember.
- `annualDeductible` merupakan total input pengguna untuk pengurang tahunan yang memenuhi syarat; jangan mengisi tanpa catatan payroll yang valid. Aplikasi tidak otomatis memverifikasi bukti pengurang.
- NPWP/NIK toggle bersifat informatif dan belum mengubah kalkulasi pajak.

## Privasi dan keamanan

- Tidak ada backend, akun, atau endpoint aplikasi untuk mengirim nilai gaji. Input dan skenario disimpan di `localStorage` browser.
- `localStorage` tidak terenkripsi; pada perangkat bersama, tekan Reset dan hapus data situs setelah penggunaan.
- Google Fonts dimuat dari layanan eksternal; browser mengirim permintaan font ke penyedia font, bukan data penghasilan.
- Nama skenario di-escape sebelum ditampilkan. Data storage rusak/non-object diabaikan.
- Untuk deployment publik, konfigurasi server disarankan menambahkan HTTPS, Content-Security-Policy yang mengizinkan asset lokal dan Google Fonts, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, serta `Permissions-Policy` minimal.

## Pengujian

```bash
npm test
```

Test suite mencakup TER A/B/C, batas bracket, tarif progresif, contoh resmi PMK 168/2023 untuk masa pajak terakhir dan annualisasi, bruto kena pajak dari iuran perusahaan, rekonsiliasi kurang/lebih bayar, JP 2026 per bulan, JHT/JKK/JKM/BPJS Kesehatan, status JKP, keringanan JKK Januari 2026, batas bawah UMK/UMP, input tidak valid, masa kerja mulai di tengah tahun, UI smoke interactions, skenario, CSV, slip, dan print stylesheet assertions. Saat build ini, 47/47 tes lulus.

## Batasan rilis

Build ini adalah **Release Candidate**, bukan kalkulator payroll produksi tersertifikasi. Pengujian otomatis dan DOM smoke test berjalan di Node. Pengujian browser nyata/visual, print preview lintas browser, dan uji perangkat fisik belum dapat diselesaikan di lingkungan build ini. Untuk rilis publik sebagai alat estimasi, lakukan uji manual pada Chrome/Firefox/Safari, validasi silang dengan payroll/tenaga pajak, dan pastikan UMK/UMP daerah serta perlakuan khusus perusahaan telah benar.

## Sumber regulasi utama

- PP 58/2023: https://peraturan.bpk.go.id/Details/274247/pp-no-58-tahun-2023-tarif-pemotongan-pajak-penghasilan-pasal-21-atas-penghasilan
- PMK 101/2016 (PTKP): https://peraturan.bpk.go.id/Details/116459/pmk-no-101pmk0102016
- PMK 168/2023: https://peraturan.bpk.go.id/Download/346093/2023pmkeuangan168.pdf
- UU 7/2021 (Pasal 17): https://peraturan.bpk.go.id/Download/178620/UU%20Nomor%207%20Tahun%202021.pdf
- BPJS Ketenagakerjaan — Penerima Upah: https://www.bpjsketenagakerjaan.go.id/penerima-upah.html
- Pemberitahuan BPJS JP 2026 B/1226/022026: https://494075.fs1.hubspotusercontent-na1.net/hubfs/494075/compliance-portal/notification-number-b1226022026.pdf
- PP 44/2015 jo. PP 49/2023: https://peraturan.bpk.go.id/Details/266186/pp-no-49-tahun-2023
- PP 7/2025 (keringanan JKK): https://peraturan.bpk.go.id/Details/314624/pp-no-7-tahun-2025
- PP 36/2025 (perpanjangan keringanan sampai iuran Januari 2026): https://peraturan.bpk.go.id/Details/327872/pp-no-36-tahun-2025
- PP 45/2015: https://peraturan.bpk.go.id/Details/5613/pp-no-45-tahun-2015
- Perpres 82/2018 jo. Perpres 64/2020 jo. Perpres 59/2024: https://peraturan.bpk.go.id/Details/285181/perpres-no-59-tahun-2024
- PMK 105/2025 (PPh 21 DTP 2026, tidak dimodelkan): https://jdih.kemenkeu.go.id/dok/pmk-105-tahun-2025
