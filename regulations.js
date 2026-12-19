// Parameter regulasi pekerja penerima upah (PU), diperiksa 19 Desember 2026.
// Nilai yang belum dapat dipastikan untuk tahun berjalan sengaja tetap null.
const terBrackets = rows => {
  let min = 0;
  return rows.map(([max, rate]) => {
    const row = { min, max, rate };
    min = max;
    return row;
  });
};
export const REGULATIONS = {
  year: 2026,
  reviewedAt: "2026-12-19",
  pph21: {
    ter: {
      verified: true,
      effectiveFrom: "2024-01-01",
      sourceRef: "PP 58/2023 Lampiran A, B, C; penerapan pegawai tetap dijelaskan dalam PMK 168/2023",
      lastReviewedAt: "2026-12-19",
      categories: {
        A: terBrackets([
          [5400000, 0], [5650000, 0.0025], [5950000, 0.005], [6300000, 0.0075], [6750000, 0.01], [7500000, 0.0125],
          [8550000, 0.015], [9650000, 0.0175], [10050000, 0.02], [10350000, 0.0225], [10700000, 0.025], [11050000, 0.03],
          [11600000, 0.035], [12500000, 0.04], [13750000, 0.05], [15100000, 0.06], [16950000, 0.07], [19750000, 0.08],
          [24150000, 0.09], [26450000, 0.10], [28000000, 0.11], [30050000, 0.12], [32400000, 0.13], [35400000, 0.14],
          [39100000, 0.15], [43850000, 0.16], [47800000, 0.17], [51400000, 0.18], [56300000, 0.19], [62200000, 0.20],
          [68600000, 0.21], [77500000, 0.22], [89000000, 0.23], [103000000, 0.24], [125000000, 0.25], [157000000, 0.26],
          [206000000, 0.27], [337000000, 0.28], [454000000, 0.29], [550000000, 0.30], [695000000, 0.31], [910000000, 0.32],
          [1400000000, 0.33], [null, 0.34]
        ]),
        B: terBrackets([
          [6200000, 0], [6500000, 0.0025], [6850000, 0.005], [7300000, 0.0075], [9200000, 0.01], [10750000, 0.015],
          [11250000, 0.02], [11600000, 0.025], [12600000, 0.03], [13600000, 0.04], [14950000, 0.05], [16400000, 0.06],
          [18450000, 0.07], [21850000, 0.08], [26000000, 0.09], [27700000, 0.10], [29350000, 0.11], [31450000, 0.12],
          [33950000, 0.13], [37100000, 0.14], [41100000, 0.15], [45800000, 0.16], [49500000, 0.17], [53800000, 0.18],
          [58500000, 0.19], [64000000, 0.20], [71000000, 0.21], [80000000, 0.22], [93000000, 0.23], [109000000, 0.24],
          [129000000, 0.25], [163000000, 0.26], [211000000, 0.27], [374000000, 0.28], [459000000, 0.29], [555000000, 0.30],
          [709000000, 0.31], [965000000, 0.32], [1419000000, 0.33], [null, 0.34]
        ]),
        C: terBrackets([
          [6600000, 0], [6950000, 0.0025], [7350000, 0.005], [7800000, 0.0075], [8850000, 0.01], [9800000, 0.0125],
          [10950000, 0.015], [11200000, 0.0175], [12050000, 0.02], [12950000, 0.03], [14150000, 0.04], [15550000, 0.05],
          [17050000, 0.06], [19500000, 0.07], [22700000, 0.08], [26600000, 0.09], [28100000, 0.10], [30100000, 0.11],
          [32600000, 0.12], [35400000, 0.13], [38900000, 0.14], [43000000, 0.15], [47400000, 0.16], [51200000, 0.17],
          [55800000, 0.18], [60400000, 0.19], [66700000, 0.20], [74500000, 0.21], [83200000, 0.22], [95600000, 0.23],
          [110000000, 0.24], [134000000, 0.25], [169000000, 0.26], [221000000, 0.27], [390000000, 0.28], [463000000, 0.29],
          [561000000, 0.30], [709000000, 0.31], [965000000, 0.32], [1419000000, 0.33], [null, 0.34]
        ])
      }
    },
    pasal17: {
      verified: true,
      effectiveFrom: "2022-01-01",
      sourceRef: "UU 7/2021 tentang Harmonisasi Peraturan Perpajakan, Pasal 17 ayat (1) huruf a",
      lastReviewedAt: "2026-12-19",
      brackets: [
        { min: 0, max: 60000000, rate: 0.05 },
        { min: 60000000, max: 250000000, rate: 0.15 },
        { min: 250000000, max: 500000000, rate: 0.25 },
        { min: 500000000, max: 5000000000, rate: 0.30 },
        { min: 5000000000, max: null, rate: 0.35 }
      ]
    },
    // Pengurang tahunan butuh data aktual pegawai (biaya jabatan, iuran pensiun/JHT/JP
    // yang memenuhi syarat, dan zakat/sumbangan wajib melalui pemberi kerja).
    annualDeductionConfig: {
      verified: true,
      sourceRef: "PMK 168/2023 Pasal 10 dan lampiran; input nominal pengurang aktual tetap harus tersedia",
      allowedItems: ["biaya_jabatan", "iuran_pensiun_dan_hari_tua_pegawai", "zakat_wajib_melalui_pemberi_kerja"]
    }
  },
  bpjs: {
    jht: { verified: true, employeeRate: 0.02, employerRate: 0.037, effectiveFrom: null, sourceRef: "PP 46/2015 Pasal 16–17 dan FAQ resmi BPJS Ketenagakerjaan; dasar upah = upah pokok + tunjangan tetap" },
    jp: { verified: true, employeeRate: 0.01, employerRate: 0.02, previousWageCapMonthly: 10547400, wageCapMonthly: 11086300, previousEffectiveThrough: "2026-02-28", effectiveFrom: "2026-03-01", sourceRef: "PP 45/2015 Pasal 29; pemberitahuan resmi BPJS Ketenagakerjaan B/1226/022026, 25 Februari 2026 (batas Rp11.086.300 mulai Maret 2026)", lastReviewedAt: "2026-12-19" },
    health: { verified: true, employeeRate: 0.01, employerRate: 0.04, wageCapMonthly: 12000000, minimumWageFloorRequired: true, effectiveFrom: "2020-05-06", sourceRef: "Perpres 82/2018 jo. Perpres 64/2020 dan Perpres 59/2024 Pasal 32; batas atas Rp12 juta dan batas bawah UMK/UMP (kecuali pengaturan khusus usaha mikro/kecil)" },
    jkk: {
      verified: true,
      ratesNonJkp: { 1: 0.0024, 2: 0.0054, 3: 0.0089, 4: 0.0127, 5: 0.0174 },
      ratesJkp: { 1: 0.0010, 2: 0.0040, 3: 0.0075, 4: 0.0113, 5: 0.0160 },
      reliefRatesBeforeJkpReallocation: { 1: 0.0012, 2: 0.0027, 3: 0.00445, 4: 0.00635, 5: 0.0087 },
      jkpReallocation: { 1: 0.0012, 2: 0.0014, 3: 0.0014, 4: 0.0014, 5: 0.0014 },
      specialReliefMonths: [1],
      sourceRef: "PP 44/2015 jo. PP 82/2019 jo. PP 49/2023 Pasal 16A; PP 7/2025 Pasal 4 dan 9 jo. PP 36/2025 Pasal 10A (keringanan perusahaan padat karya tertentu sampai iuran Januari 2026). Tarif dan keringanan bergantung pada status JKP serta kelayakan perusahaan."
    },
    jkm: { verified: true, employerRateNonJkp: 0.003, employerRateJkp: 0.002, sourceRef: "PP 44/2015 jo. PP 49/2023 Pasal 18A: JKM 0,20% untuk PPU terdaftar JKP; 0,30% untuk yang tidak terdaftar." }
  },
  scope: {
    supportedTaxpayer: "Pegawai tetap orang pribadi dalam negeri; bukan pegawai tidak tetap, pesangon, PPh 21 DTP sektoral, atau skema khusus instansi pemerintah.",
    taxIncentivesIncluded: false,
    bpjsSegment: "Pekerja Penerima Upah pada pemberi kerja swasta; status kepesertaan JKP dan kelayakan keringanan padat karya Januari 2026 wajib dikonfirmasi pengguna. Pengecualian usaha mikro/kecil BPJS Kesehatan belum dimodelkan."
  },
  ptkp: {
    verified: true,
    effectiveFrom: "2016-01-01",
    sourceRef: "PMK 101/PMK.010/2016 (status berlaku di JDIH BPK); tabel nilai PTKP juga dipublikasikan DJP",
    annual: { "TK/0": 54000000, "TK/1": 58500000, "TK/2": 63000000, "TK/3": 67500000, "K/0": 58500000, "K/1": 63000000, "K/2": 67500000, "K/3": 72000000 }
  }
};
export const REGULASI = REGULATIONS;
