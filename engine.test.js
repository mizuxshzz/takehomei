import test from "node:test";
import assert from "node:assert/strict";
import { hitungBpjs, calcBpjsJp } from "../js/engine/bpjs.js";
import { simulate, validateTerTable, calculateProgressiveTax, reconcileAnnualTax, getTerRate } from "../js/engine/simulate.js";
import { resolvePtkpCode, resolveTerCategory } from "../js/engine/ptkp.js";
import { REGULATIONS } from "../js/data/regulations.js";
import { rupiah, formatIdr } from "../js/format.js";

test("JHT pekerja 2 persen dan perusahaan 3,7 persen", () => {
  const x = hitungBpjs({ upahBpjs: 10_000_000 });
  assert.equal(x.worker.jht.amount, 200_000);
  assert.equal(x.company.jht.amount, 370_000);
});
test("batas JP 2026 berubah mulai Maret", () => {
  const jan = calcBpjsJp({ grossMonthly: 20_000_000, periodMonth: 1, includeEmployer: true });
  const mar = calcBpjsJp({ grossMonthly: 20_000_000, periodMonth: 3, includeEmployer: true });
  assert.equal(jan.wageCapMonthly, 10_547_400);
  assert.equal(jan.employee, 105_474);
  assert.equal(mar.wageCapMonthly, 11_086_300);
  assert.equal(mar.employee, 110_863);
  assert.equal(mar.employer, 221_726);
});
test("JP tidak menganggap konfigurasi tanpa cap sebagai nol", () => {
  const x = calcBpjsJp({ grossMonthly: 20_000_000, jpConfig: { verified: false, employeeRate: .01, employerRate: .02, wageCapMonthly: null } });
  assert.equal(x.status, "UNVERIFIED_CAP");
  assert.equal(x.employee, null);
});
test("calcBpjsJp memakai cap hanya bila konfigurasi terverifikasi", () => {
  const x = calcBpjsJp({ grossMonthly: 20_000_000, jpConfig: { verified: true, wageCapMonthly: 10_000_000, employeeRate: .01, employerRate: .02 }, includeEmployer: true });
  assert.equal(x.cappedBase, 10_000_000);
  assert.equal(x.employee, 100_000);
  assert.equal(x.employer, 200_000);
});
test("BPJS Kesehatan membatasi dasar upah atas Rp12 juta", () => {
  const x = hitungBpjs({ upahBpjs: 20_000_000 });
  assert.equal(x.worker.health.base, 12_000_000);
  assert.equal(x.worker.health.amount, 120_000);
  assert.equal(x.company.health.amount, 480_000);
});
test("BPJS Kesehatan memerlukan UMK/UMP jika upah di bawah batas atas", () => {
  const x = hitungBpjs({ upahBpjs: 8_000_000 });
  assert.equal(x.worker.health.amount, null);
  assert.equal(x.worker.health.status, "UNVERIFIED_MINIMUM_WAGE");
  assert.equal(x.totalWorker, null);
});
test("BPJS Kesehatan menerapkan batas bawah UMK/UMP", () => {
  const x = hitungBpjs({ upahBpjs: 8_000_000, minimumWage: 9_500_000 });
  assert.equal(x.worker.health.base, 9_500_000);
  assert.equal(x.worker.health.amount, 95_000);
});
test("PTKP dan kategori TER eksplisit", () => {
  assert.equal(resolvePtkpCode("K", 3).annualAmount, 72_000_000);
  assert.equal(resolveTerCategory("K/3").category, "C");
});
test("PTKP invalid ditolak", () => assert.equal(resolvePtkpCode("X", 8).reason, "INVALID_PTKP"));
test("TER resmi kategori A/B/C tervalidasi", () => {
  for (const category of ["A", "B", "C"]) assert.equal(validateTerTable(REGULATIONS.pph21.ter.categories[category], true).valid, true);
});
test("TER memilih tarif sesuai batas bruto kategori A", () => {
  const table = REGULATIONS.pph21.ter.categories.A;
  assert.equal(getTerRate(5_400_000, table), 0);
  assert.equal(getTerRate(5_400_001, table), 0.0025);
  assert.equal(getTerRate(10_000_000, table), 0.02);
  assert.equal(getTerRate(20_000_000, table), 0.09);
});
test("TER kategori B dan C memakai tabel resminya", () => {
  assert.equal(getTerRate(10_000_000, REGULATIONS.pph21.ter.categories.B), 0.015);
  assert.equal(getTerRate(10_000_000, REGULATIONS.pph21.ter.categories.C), 0.015);
});
test("mode TER dapat dipakai saat tabel resmi terverifikasi", () => assert.equal(simulate({ gajiPokok: 10_000_000, taxMode: "ter" }).ok, true));
test("hasil final tersedia bila seluruh komponen dan data payroll tersedia", () => {
  const x = simulate({ gajiPokok: 10_000_000, minimumWage: 4_000_000, jkpParticipation: true, padatKaryaRelief: false });
  assert.equal(x.takeHomePay.exact, 111_966_000);
  assert.equal(x.months.length, 12);
  assert.equal(x.months[0].taxableGross, 10_430_000);
  assert.equal(x.months[0].pph21, 260_750);
  assert.notEqual(x.months[11].pph21, null);
  assert.equal(x.tax.annualDeductions.total, 9_600_000);
  assert.ok(x.warnings.some(w => w.code === "AUTO_ANNUAL_DEDUCTIONS"));
});
test("hasil final tetap diblokir bila UMK/UMP BPJS Kesehatan belum diisi", () => {
  const x = simulate({ gajiPokok: 10_000_000 });
  assert.equal(x.takeHomePay.exact, null);
  assert.equal(x.months[0].pph21, null);
  assert.equal(x.months[11].pph21, null);
  assert.ok(x.warnings.some(w => w.code === "UNVERIFIED_HEALTH_MINIMUM_WAGE"));
  assert.ok(x.warnings.some(w => w.code === "INCOMPLETE_TAXABLE_BENEFITS"));
});
test("validator TER menolak tabel kosong dan tabel belum diverifikasi", () => {
  assert.equal(validateTerTable(null, true).reason, "EMPTY_TABLE");
  assert.equal(validateTerTable([{ min: 0, max: null, rate: .01 }], false).reason, "NOT_VERIFIED");
});
test("validator TER menolak overlap", () => assert.equal(validateTerTable([{ min: 0, max: 100, rate: .01 }, { min: 90, max: null, rate: .02 }], true).reason, "OVERLAPPING_BRACKET"));
test("validator TER menolak gap", () => assert.equal(validateTerTable([{ min: 0, max: 100, rate: .01 }, { min: 101, max: null, rate: .02 }], true).reason, "GAP_BRACKET"));
test("validator menerima bracket berurutan yang terverifikasi", () => assert.equal(validateTerTable([{ min: 0, max: 100, rate: .01 }, { min: 100, max: null, rate: .02 }], true).valid, true));
test("JKK/JKM memakai tarif rekomposisi bagi peserta JKP", () => {
  const expectedJkk = [0.001, 0.004, 0.0075, 0.0113, 0.016];
  expectedJkk.forEach((rate, i) => assert.equal(hitungBpjs({ upahBpjs: 1_000_000, riskLevel: i + 1, jkpParticipation: true, padatKaryaRelief: false }).company.jkk.rate, rate));
  const x = hitungBpjs({ upahBpjs: 1_000_000, jkpParticipation: true, padatKaryaRelief: false });
  assert.equal(x.company.jkm.rate, 0.002);
});
test("JKK/JKM memakai tarif dasar bila tidak terdaftar JKP", () => {
  const expectedJkk = [0.0024, 0.0054, 0.0089, 0.0127, 0.0174];
  expectedJkk.forEach((rate, i) => assert.equal(hitungBpjs({ upahBpjs: 1_000_000, riskLevel: i + 1, jkpParticipation: false, padatKaryaRelief: false }).company.jkk.rate, rate));
  const x = hitungBpjs({ upahBpjs: 1_000_000, jkpParticipation: false, padatKaryaRelief: false });
  assert.equal(x.company.jkm.rate, 0.003);
});
test("status JKP yang belum diketahui tidak mengarang tarif JKK/JKM", () => {
  const x = hitungBpjs({ upahBpjs: 1_000_000, periodMonth: 3 });
  assert.equal(x.company.jkk.amount, null);
  assert.equal(x.company.jkm.amount, null);
  assert.equal(x.companyComplete, false);
});
test("keringanan padat karya Januari 2026 diterapkan menurut status JKP", () => {
  const enrolled = hitungBpjs({ upahBpjs: 1_000_000, riskLevel: 2, periodMonth: 1, jkpParticipation: true, padatKaryaRelief: true });
  const notEnrolled = hitungBpjs({ upahBpjs: 1_000_000, riskLevel: 2, periodMonth: 1, jkpParticipation: false, padatKaryaRelief: true });
  assert.ok(Math.abs(enrolled.company.jkk.rate - 0.0013) < 1e-12);
  assert.equal(notEnrolled.company.jkk.rate, 0.0027);
  assert.equal(hitungBpjs({ upahBpjs: 1_000_000, periodMonth: 1, jkpParticipation: true }).company.jkk.status, "UNVERIFIED_RELIEF_STATUS");
});
test("JKK override ditandai sebagai asumsi pengguna", () => {
  const x = hitungBpjs({ upahBpjs: 1_000_000, riskLevel: 1, customJkkRate: 0.003, jkpParticipation: false, padatKaryaRelief: false });
  assert.equal(x.company.jkk.amount, 3_000);
  assert.equal(x.company.jkk.status, "USER_ASSUMPTION");
  assert.equal(x.companyVerified, false);
});
test("JKK menolak tingkat risiko di luar 1–5", () => assert.equal(hitungBpjs({ upahBpjs: 1_000_000, riskLevel: 6, jkpParticipation: false, padatKaryaRelief: false }).company.jkk.amount, null));
test("Pasal 17 terverifikasi dan menghitung progresif per lapisan", () => {
  assert.equal(REGULATIONS.pph21.pasal17.verified, true);
  assert.equal(calculateProgressiveTax(260_000_000, REGULATIONS.pph21.pasal17.brackets), 34_000_000);
});
test("rekonsiliasi pajak menghitung kurang bayar", () => {
  const x = reconcileAnnualTax({ annualGross: 200_000_000, annualDeductible: 0, ptkpAnnual: 0, brackets: [{ min: 0, max: null, rate: .1 }], paidTerJanToNov: 10_000_000, verified: true });
  assert.equal(x.annualTax, 20_000_000);
  assert.equal(x.decemberTax, 10_000_000);
  assert.equal(x.overpayment, 0);
});
test("rekonsiliasi pajak memisahkan lebih bayar", () => {
  const x = reconcileAnnualTax({ annualGross: 200_000_000, annualDeductible: 0, ptkpAnnual: 0, brackets: [{ min: 0, max: null, rate: .1 }], paidTerJanToNov: 30_000_000, verified: true });
  assert.equal(x.decemberTax, 0);
  assert.equal(x.overpayment, 10_000_000);
});
test("rekonsiliasi pegawai masuk/keluar menghitung prorata bulan aktif", () => {
  const x = reconcileAnnualTax({ annualGross: 60_000_000, annualDeductible: 0, ptkpAnnual: 0, brackets: [{ min: 0, max: null, rate: .1 }], paidTerJanToNov: 0, verified: true, activeMonths: 6, annualize: true });
  assert.equal(x.annualizedNet, 120_000_000);
  assert.equal(x.annualizedTax, 12_000_000);
  assert.equal(x.annualTax, 6_000_000);
  assert.equal(x.activeMonths, 6);
});
test("rekonsiliasi tidak menyetahunkan hanya karena pegawai bekerja sebagian tahun", () => {
  const x = reconcileAnnualTax({ annualGross: 60_000_000, annualDeductible: 0, ptkpAnnual: 54_000_000, brackets: [{ min: 0, max: null, rate: .1 }], paidTerJanToNov: 0, verified: true, activeMonths: 6 });
  assert.equal(x.annualizedNet, 60_000_000);
  assert.equal(x.annualTax, 600_000);
});
test("simulasi dapat merekonsiliasi masa akhir bila pengurang aktual disediakan", () => {
  const x = simulate({ gajiPokok: 10_000_000, minimumWage: 4_000_000, jkpParticipation: false, padatKaryaRelief: false, statusPTKP: "TK/0", annualDeductible: 8_400_000 });
  assert.equal(x.tax.reconciliation.status, "CALCULATED");
  assert.equal(x.tax.annualDeductions.total, 18_000_000);
  assert.notEqual(x.months[11].pph21, null);
  assert.equal(x.months[11].status, "FINAL_PERIOD_RECONCILED");
  assert.ok(x.warnings.some(w => w.code === "USER_ADDITIONAL_DEDUCTION"));
});
test("rekonsiliasi membulatkan PKP ke bawah ke ribuan", () => {
  const x = reconcileAnnualTax({ annualGross: 1_234_567, annualDeductible: 0, ptkpAnnual: 0, brackets: [{ min: 0, max: null, rate: .1 }], paidTerJanToNov: 0, verified: true });
  assert.equal(x.pkp, 1_234_000);
});
test("rekonsiliasi menolak input tidak valid dan data belum verified", () => {
  assert.equal(reconcileAnnualTax({ annualGross: -1, ptkpAnnual: 0, brackets: [], verified: true }).status, "UNVERIFIED_OR_INVALID_INPUT");
  assert.equal(reconcileAnnualTax({ annualGross: 100, ptkpAnnual: 0, brackets: [], verified: false }).status, "UNVERIFIED_OR_INVALID_INPUT");
});
test("simulasi menolak THR, pengurang tahunan, bulan aktif, dan bulan ekstra invalid", () => {
  assert.equal(simulate({ gajiPokok: 10_000_000, thr: 6 }).mode, "BLOCKED_INVALID_INPUT");
  assert.equal(simulate({ gajiPokok: 10_000_000, activeMonths: 13 }).mode, "BLOCKED_INVALID_INPUT");
  assert.equal(simulate({ gajiPokok: 10_000_000, annualDeductible: -1 }).mode, "BLOCKED_INVALID_INPUT");
  assert.equal(simulate({ gajiPokok: 10_000_000, bulanTHR: 13 }).mode, "BLOCKED_INVALID_INPUT");
});
test("proyeksi bulanan memakai cap JP yang berbeda pada Januari dan Maret", () => {
  const x = simulate({ gajiPokok: 11_000_000, minimumWage: 4_000_000, thr: 0 });
  assert.equal(x.months[0].bpjs.worker.jp.base, 10_547_400);
  assert.equal(x.months[2].bpjs.worker.jp.base, 11_000_000);
});
test("bracket Pasal 17 dengan gap atau overlap ditolak", () => {
  assert.equal(calculateProgressiveTax(100, [{ min: 0, max: 50, rate: .05 }, { min: 60, max: null, rate: .1 }]), null);
  assert.equal(calculateProgressiveTax(100, [{ min: 0, max: 70, rate: .05 }, { min: 60, max: null, rate: .1 }]), null);
});
test("formatIdr(null) menghasilkan dash", () => {
  assert.equal(rupiah(null), "—");
  assert.equal(formatIdr(undefined), "—");
  assert.equal(formatIdr(Number.NaN), "—");
});

test("simulasi mendukung masa kerja mulai di tengah tahun", () => {
  const x = simulate({ gajiPokok: 10_000_000, minimumWage: 4_000_000, jkpParticipation: true, padatKaryaRelief: false, startMonth: 7, activeMonths: 6, thr: 0, annualDeductible: 0 });
  assert.equal(x.months[0].active, false);
  assert.equal(x.months[5].active, false);
  assert.equal(x.months[6].active, true);
  assert.equal(x.months[11].isFinalPeriod, true);
  assert.equal(x.months[11].status, "FINAL_PERIOD_RECONCILED");
});
test("simulasi menolak masa kerja yang melewati Desember", () => {
  assert.equal(simulate({ gajiPokok: 10_000_000, startMonth: 8, activeMonths: 6 }).mode, "BLOCKED_INVALID_INPUT");
});

test("rekonsiliasi cocok dengan contoh pegawai tetap PMK 168/2023", () => {
  const x = reconcileAnnualTax({ annualGross: 450_960_000, annualDeductible: 9_600_000, ptkpAnnual: 58_500_000, brackets: REGULATIONS.pph21.pasal17.brackets, paidTerJanToNov: 50_120_000, verified: true });
  assert.equal(x.annualTax, 64_715_000);
  assert.equal(x.decemberTax, 14_595_000);
});
test("TER bulanan memasukkan premi JKK, JKM, dan BPJS Kesehatan yang dibayar perusahaan", () => {
  const x = simulate({ gajiPokok: 10_000_000, minimumWage: 4_000_000, jkpParticipation: true, padatKaryaRelief: false, thr: 0 });
  assert.equal(x.months[0].cashGross, 10_000_000);
  assert.equal(x.months[0].taxableBenefits, 430_000);
  assert.equal(x.months[0].taxableGross, 10_430_000);
  assert.equal(x.months[0].pph21, 260_750);
});

test("rekonsiliasi mengikuti contoh pegawai baru yang sudah menjadi subjek pajak sejak awal tahun (PMK 168/2023)", () => {
  const x = reconcileAnnualTax({ annualGross: 62_000_000, annualDeductible: 2_400_000, ptkpAnnual: 54_000_000, brackets: REGULATIONS.pph21.pasal17.brackets, paidTerJanToNov: 3_255_000, verified: true, activeMonths: 4, annualize: false });
  assert.equal(x.annualTax, 280_000);
  assert.equal(x.finalPeriodTax, 0);
  assert.equal(x.overpayment, 2_975_000);
});
test("rekonsiliasi annualisasi mengikuti contoh kewajiban pajak subjektif mulai September (PMK 168/2023)", () => {
  const x = reconcileAnnualTax({ annualGross: 62_000_000, annualDeductible: 5_100_000, ptkpAnnual: 54_000_000, brackets: REGULATIONS.pph21.pasal17.brackets, paidTerJanToNov: 3_255_000, verified: true, activeMonths: 4, annualize: true });
  assert.equal(x.annualizedNet, 170_700_000);
  assert.equal(x.annualizedTax, 11_505_000);
  assert.equal(x.annualTax, 3_835_000);
  assert.equal(x.finalPeriodTax, 580_000);
});
test("rekonsiliasi pegawai berhenti pada Agustus memisahkan lebih potong di masa terakhir", () => {
  const x = reconcileAnnualTax({ annualGross: 140_000_000, annualDeductible: 4_800_000, ptkpAnnual: 54_000_000, brackets: REGULATIONS.pph21.pasal17.brackets, paidTerJanToNov: 9_800_000, verified: true, activeMonths: 8, annualize: false });
  assert.equal(x.annualTax, 6_180_000);
  assert.equal(x.finalPeriodTax, 0);
  assert.equal(x.overpayment, 3_620_000);
});

test("biaya jabatan dihitung 5% dari bruto setahun maks Rp500.000 x bulan aktif (PMK 168/2023)", () => {
  const x = simulate({
    gajiPokok: 8_000_000, tunjanganTetap: 0, tunjanganTidakTetap: 0,
    statusPTKP: "TK/0", thr: 1, bulanTHR: 3, bonus: 0, bulanBonus: 12,
    activeMonths: 12, startMonth: 1, selectedMonth: 12,
    minimumWage: 5_000_000, jkpParticipation: true, padatKaryaRelief: false, riskLevel: 1
  });
  assert.equal(x.taxableGrossAnnual, 108_128_000);
  assert.equal(x.tax.annualDeductions.positionExpense, 5_406_400);
});

test("biaya jabatan pekerja mulai tengah tahun dibatasi Rp500.000 x bulan aktif", () => {
  const x = simulate({
    gajiPokok: 15_500_000, tunjanganTetap: 0, tunjanganTidakTetap: 0,
    statusPTKP: "TK/0", thr: 0, bulanTHR: 3, bonus: 0, bulanBonus: 12,
    activeMonths: 3, startMonth: 10, selectedMonth: 12,
    minimumWage: 5_000_000, jkpParticipation: true, padatKaryaRelief: false, riskLevel: 1
  });
  assert.equal(x.tax.annualDeductions.positionExpense, 1_500_000);
});
