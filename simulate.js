import { hitungBpjs } from "./bpjs.js";
import { resolvePtkpCode, resolveTerCategory } from "./ptkp.js";
import { REGULATIONS } from "../data/regulations.js";

export function validateTerTable(table, verified = false) {
  if (!verified) return { valid: false, reason: "NOT_VERIFIED" };
  if (!Array.isArray(table) || table.length === 0) return { valid: false, reason: "EMPTY_TABLE" };
  if (table[0]?.min !== 0) return { valid: false, reason: "GAP_BRACKET" };
  for (let i = 0; i < table.length; i += 1) {
    const bracket = table[i];
    if (!bracket || !Number.isFinite(bracket.min) || !Number.isFinite(bracket.rate) || bracket.min < 0 || bracket.rate < 0 || bracket.rate > 1) return { valid: false, reason: "INVALID_BRACKET_TYPE" };
    if (bracket.max !== null && (!Number.isFinite(bracket.max) || bracket.max <= bracket.min)) return { valid: false, reason: "INVALID_RANGE" };
    if (i > 0) {
      const previous = table[i - 1];
      if (previous.max === null) return { valid: false, reason: "UNREACHABLE_BRACKET" };
      if (bracket.min < previous.max) return { valid: false, reason: "OVERLAPPING_BRACKET" };
      if (bracket.min > previous.max) return { valid: false, reason: "GAP_BRACKET" };
    }
  }
  return table.at(-1).max === null ? { valid: true, reason: null } : { valid: false, reason: "OPEN_ENDED_BRACKET_REQUIRED" };
}

export function validateProgressiveBrackets(brackets) {
  if (!Array.isArray(brackets) || brackets.length === 0) return { valid: false, reason: "EMPTY_TABLE" };
  if (brackets[0]?.min !== 0) return { valid: false, reason: "GAP_BRACKET" };
  for (let i = 0; i < brackets.length; i += 1) {
    const b = brackets[i];
    if (!b || !Number.isFinite(b.min) || !Number.isFinite(b.rate) || b.min < 0 || b.rate < 0 || b.rate > 1) return { valid: false, reason: "INVALID_BRACKET_TYPE" };
    if (b.max !== null && (!Number.isFinite(b.max) || b.max <= b.min)) return { valid: false, reason: "INVALID_RANGE" };
    if (i > 0) {
      const previous = brackets[i - 1];
      if (previous.max === null) return { valid: false, reason: "UNREACHABLE_BRACKET" };
      if (b.min < previous.max) return { valid: false, reason: "OVERLAPPING_BRACKET" };
      if (b.min > previous.max) return { valid: false, reason: "GAP_BRACKET" };
    }
  }
  return brackets.at(-1).max === null ? { valid: true, reason: null } : { valid: false, reason: "OPEN_ENDED_BRACKET_REQUIRED" };
}

export function getTerRate(grossMonthly, table, verified = true) {
  if (!Number.isFinite(grossMonthly) || grossMonthly < 0) return null;
  if (!validateTerTable(table, verified).valid) return null;
  const bracket = table.find(item => item.max === null || grossMonthly <= item.max);
  return bracket && grossMonthly >= bracket.min ? bracket.rate : null;
}

export function calculateProgressiveTax(taxableIncome, brackets) {
  if (!Number.isFinite(taxableIncome) || taxableIncome < 0 || !validateProgressiveBrackets(brackets).valid) return null;
  let tax = 0;
  for (const b of brackets) {
    const upper = b.max === null ? taxableIncome : Math.min(taxableIncome, b.max);
    tax += Math.max(0, upper - b.min) * b.rate;
    if (b.max === null || taxableIncome <= b.max) break;
  }
  return Math.round(tax);
}

export function reconcileAnnualTax({ annualGross, annualDeductible = 0, ptkpAnnual, brackets, paidTerJanToNov = 0, verified = false, activeMonths = 12, annualize = false }) {
  const inputsValid = [annualGross, annualDeductible, ptkpAnnual, paidTerJanToNov, activeMonths].every(Number.isFinite)
    && annualGross >= 0 && annualDeductible >= 0 && annualDeductible <= annualGross && ptkpAnnual >= 0 && paidTerJanToNov >= 0
    && Number.isInteger(activeMonths) && activeMonths >= 1 && activeMonths <= 12;
  if (!verified || !inputsValid || !validateProgressiveBrackets(brackets).valid) {
    return { status: "UNVERIFIED_OR_INVALID_INPUT", annualTax: null, annualizedTax: null, finalPeriodTax: null, decemberTax: null, overpayment: null, pkp: null };
  }
  const netForPeriod = annualGross - annualDeductible;
  const annualizedNet = annualize ? netForPeriod * 12 / activeMonths : netForPeriod;
  const pkp = Math.floor(Math.max(0, annualizedNet - ptkpAnnual) / 1000) * 1000;
  const annualizedTax = calculateProgressiveTax(pkp, brackets);
  if (annualizedTax === null) return { status: "INVALID_BRACKETS", annualTax: null, annualizedTax: null, finalPeriodTax: null, decemberTax: null, overpayment: null, pkp };
  const taxForPeriod = annualize ? Math.round(annualizedTax * activeMonths / 12) : annualizedTax;
  const balance = taxForPeriod - paidTerJanToNov;
  return {
    status: "CALCULATED", inputStatus: "COMPUTED_FROM_PAYROLL_INPUTS", pkp, annualizedNet, annualizedTax,
    annualTax: taxForPeriod, finalPeriodTax: Math.max(0, balance), decemberTax: Math.max(0, balance), overpayment: Math.max(0, -balance), activeMonths
  };
}

export function simulate(input = {}) {
  const warnings = [];
  const salary = Number(input.gajiPokok), fixed = Number(input.tunjanganTetap ?? 0), variable = Number(input.tunjanganTidakTetap ?? 0);
  const blocked = (mode, code, message) => ({ ok: false, mode, warnings: [...warnings, { code, message }], months: [], takeHomePay: { exact: null, partialNetBeforeUnverified: null } });
  if (![salary, fixed, variable].every(Number.isFinite) || [salary, fixed, variable].some(value => value < 0)) return blocked("BLOCKED_INVALID_INPUT", "INVALID_GROSS", "Penghasilan harus angka nol atau lebih.");

  const thrMultiple = Number(input.thr ?? 0), bonus = Number(input.bonus ?? 0);
  if (!Number.isFinite(thrMultiple) || thrMultiple < 0 || thrMultiple > 5 || !Number.isFinite(bonus) || bonus < 0) return blocked("BLOCKED_INVALID_INPUT", "INVALID_EXTRA_INCOME", "THR harus 0–5 kali upah tetap dan bonus harus nol atau lebih.");
  const additionalAnnualDeductible = input.annualDeductible === undefined || input.annualDeductible === null || input.annualDeductible === "" ? 0 : Number(input.annualDeductible);
  if (!Number.isFinite(additionalAnnualDeductible) || additionalAnnualDeductible < 0) return blocked("BLOCKED_INVALID_INPUT", "INVALID_ANNUAL_DEDUCTION", "Pengurang tambahan tahunan harus angka nol atau lebih.");

  const [marital, dependentText] = String(input.statusPTKP || "TK/0").split("/");
  const ptkp = resolvePtkpCode(marital, Number(dependentText));
  if (!ptkp.ok) return blocked("BLOCKED_INVALID_PTKP", ptkp.reason, ptkp.message || "Status PTKP tidak valid.");

  const activeMonths = Number(input.activeMonths ?? 12);
  const startMonth = Number(input.startMonth ?? 1);
  const selectedMonth = Number(input.selectedMonth ?? 1);
  if (!Number.isInteger(activeMonths) || activeMonths < 1 || activeMonths > 12) return blocked("BLOCKED_INVALID_INPUT", "INVALID_ACTIVE_MONTHS", "Bulan aktif bekerja harus bilangan bulat 1–12.");
  if (!Number.isInteger(startMonth) || startMonth < 1 || startMonth > 12 || startMonth + activeMonths - 1 > 12) return blocked("BLOCKED_INVALID_INPUT", "INVALID_START_MONTH", "Rentang masa kerja harus berada dalam Januari–Desember.");
  if (!Number.isInteger(selectedMonth) || selectedMonth < 1 || selectedMonth > 12) return blocked("BLOCKED_INVALID_INPUT", "INVALID_SELECTED_MONTH", "Bulan periode terpilih harus bilangan bulat 1–12.");
  const mode = input.taxMode || "auto";
  if (!['auto', 'ter'].includes(mode)) return blocked("BLOCKED_INVALID_MODE", "UNSUPPORTED_TAX_MODE", "Mode pajak yang didukung adalah otomatis/TER.");

  const minimumWage = input.minimumWage === undefined || input.minimumWage === null || input.minimumWage === "" ? null : Number(input.minimumWage);
  if (minimumWage !== null && (!Number.isFinite(minimumWage) || minimumWage <= 0)) return blocked("BLOCKED_INVALID_INPUT", "INVALID_MINIMUM_WAGE", "Upah minimum daerah harus lebih besar dari nol.");
  const jkpParticipation = typeof input.jkpParticipation === "boolean" ? input.jkpParticipation : null;
  const padatKaryaRelief = typeof input.padatKaryaRelief === "boolean" ? input.padatKaryaRelief : null;

  const category = resolveTerCategory(ptkp.code);
  const table = category.ok ? REGULATIONS.pph21.ter.categories[category.category] : null;
  const terCheck = validateTerTable(table, REGULATIONS.pph21.ter.verified === true);
  const terReady = terCheck.valid;
  if (!terReady) return blocked("BLOCKED_UNVERIFIED_TER", "UNVERIFIED_TER", "Tabel TER belum diverifikasi; pajak tidak dihitung.");

  const thrMonth = Number(input.bulanTHR ?? 3), bonusMonth = Number(input.bulanBonus ?? 12);
  if (![thrMonth, bonusMonth].every(month => Number.isInteger(month) && month >= 1 && month <= 12)) return blocked("BLOCKED_INVALID_INPUT", "INVALID_EXTRA_MONTH", "Bulan THR dan bonus harus antara 1–12.");
  const thr = thrMultiple * (salary + fixed); // upah pokok + tunjangan tetap; jumlah aktual tetap asumsi pengguna.
  const months = Array.from({ length: 12 }, (_, index) => {
    const month = index + 1;
    const active = month >= startMonth && month < startMonth + activeMonths;
    const extra = active ? (month === thrMonth ? thr : 0) + (month === bonusMonth ? bonus : 0) : 0;
    const cashGross = active ? salary + fixed + variable + extra : 0;
    const bpjs = hitungBpjs({ upahBpjs: salary + fixed, riskLevel: input.riskLevel ?? 1, customJkkRate: input.customJkkRate, periodMonth: month, minimumWage, jkpParticipation, padatKaryaRelief });
    const taxableBenefitParts = [bpjs.company.jkk.amount, bpjs.company.jkm.amount, bpjs.company.health.amount];
    const taxableBenefits = !active ? 0 : (taxableBenefitParts.every(Number.isFinite) ? taxableBenefitParts.reduce((sum, value) => sum + value, 0) : null);
    const taxableGross = !active ? 0 : (taxableBenefits === null ? null : cashGross + taxableBenefits);
    const knownDeduction = active ? bpjs.knownWorker : 0;
    const isFinalPeriod = active && month === startMonth + activeMonths - 1;
    const terRate = active && !isFinalPeriod && taxableGross !== null ? getTerRate(taxableGross, table, true) : null;
    const pph21 = !active ? 0 : (isFinalPeriod || taxableGross === null || terRate === null ? null : Math.round(taxableGross * terRate));
    const partialNetBeforeUnverified = cashGross - knownDeduction;
    const positionExpense = !active ? 0 : (taxableGross === null ? null : Math.min(taxableGross * 0.05, 500_000));
    const employeeJhtJp = active && bpjs.worker.jht.amount !== null && bpjs.worker.jp.amount !== null
      ? bpjs.worker.jht.amount + bpjs.worker.jp.amount : (active ? null : 0);
    const netExact = !active ? 0 : (bpjs.workerComplete && pph21 !== null ? cashGross - bpjs.totalWorker - pph21 : null);
    return {
      month, active, gross: cashGross, cashGross, taxableGross, taxableBenefits, extra, isFinalPeriod, terRate, bpjs,
      bpjsWorker: active ? bpjs.totalWorker : 0,
      knownBpjsWorker: knownDeduction, positionExpense, employeeJhtJp,
      partialNetBeforeUnverified, pph21,
      partialNetAfterKnownTax: pph21 === null ? null : partialNetBeforeUnverified - pph21,
      netExact,
      status: !active ? "INACTIVE" : isFinalPeriod ? "FINAL_PERIOD_UNRECONCILED" : "TER_MONTH_VERIFIED"
    };
  });

  const activeRows = months.filter(row => row.active);
  const totalGross = months.reduce((sum, row) => sum + row.cashGross, 0);
  const taxableGrossAnnual = activeRows.every(row => Number.isFinite(row.taxableGross)) ? activeRows.reduce((sum, row) => sum + row.taxableGross, 0) : null;
  const partialAnnual = months.reduce((sum, row) => sum + row.partialNetBeforeUnverified, 0);
  const paidTerCalculated = months.filter(row => row.active && !row.isFinalPeriod && row.pph21 !== null).reduce((sum, row) => sum + row.pph21, 0);
  const p17 = REGULATIONS.pph21.pasal17;
  const paidTer = input.paidTerBeforeFinal === undefined ? paidTerCalculated : Number(input.paidTerBeforeFinal);
  const automaticDeductionsReady = activeRows.every(row => Number.isFinite(row.positionExpense) && Number.isFinite(row.employeeJhtJp));
  const positionExpenseAnnual = taxableGrossAnnual === null ? null : Math.min(Math.round(taxableGrossAnnual * 0.05), activeMonths * 500_000);
  const employeeJhtJpAnnual = activeRows.every(row => Number.isFinite(row.employeeJhtJp)) ? activeRows.reduce((sum, row) => sum + row.employeeJhtJp, 0) : null;
  const totalAnnualDeductible = positionExpenseAnnual === null || employeeJhtJpAnnual === null ? null : positionExpenseAnnual + employeeJhtJpAnnual + additionalAnnualDeductible;
  const annualReady = p17.verified === true && REGULATIONS.pph21.annualDeductionConfig.verified === true && ptkp.verified === true
    && taxableGrossAnnual !== null && automaticDeductionsReady && totalAnnualDeductible !== null && totalAnnualDeductible <= taxableGrossAnnual && Number.isFinite(paidTer) && paidTer >= 0;
  const reconciliation = annualReady
    ? reconcileAnnualTax({ annualGross: taxableGrossAnnual, annualDeductible: totalAnnualDeductible, ptkpAnnual: ptkp.annualAmount, brackets: p17.brackets, paidTerJanToNov: paidTer, verified: true, activeMonths, annualize: Boolean(input.annualizeTaxSubject) })
    : { status: "UNVERIFIED", annualTax: null, finalPeriodTax: null, decemberTax: null, overpayment: null, reason: !p17.verified ? "PASAL17_NOT_VERIFIED" : "TAXABLE_GROSS_OR_ANNUAL_DEDUCTIONS_INCOMPLETE" };

  if (!REGULATIONS.bpjs.jp.verified) warnings.push({ code: "UNVERIFIED_JP_CAP", message: "Batas upah JP periode ini belum terverifikasi." });
  if (activeRows.some(row => row.bpjs.worker.health.status === "UNVERIFIED_MINIMUM_WAGE")) warnings.push({ code: "UNVERIFIED_HEALTH_MINIMUM_WAGE", message: "Masukkan UMK/UMP resmi wilayah kerja agar dasar iuran BPJS Kesehatan dapat menerapkan batas bawah yang berlaku." });
  if (activeRows.some(row => row.taxableGross === null)) warnings.push({ code: "INCOMPLETE_TAXABLE_BENEFITS", message: "Bruto kena pajak belum lengkap. Iuran JKK, JKM, dan BPJS Kesehatan yang dibayar perusahaan termasuk bruto PPh 21; lengkapi status JKP, keringanan Januari 2026, dan UMK/UMP." });
  if (activeRows.some(row => !row.bpjs.workerComplete)) warnings.push({ code: "INCOMPLETE_WORKER_BPJS", message: "Potongan BPJS pekerja belum lengkap; sebagian komponen belum dapat dihitung." });
  if (activeRows.some(row => row.bpjs.company.jkk.status === "UNVERIFIED_JKP_STATUS" || row.bpjs.company.jkm.status === "UNVERIFIED_JKP_STATUS")) warnings.push({ code: "UNVERIFIED_JKP_STATUS", message: "Pilih status kepesertaan JKP berdasarkan data perusahaan agar tarif JKK/JKM dan biaya perusahaan sesuai." });
  if (activeRows.some(row => row.bpjs.company.jkk.status === "UNVERIFIED_RELIEF_STATUS")) warnings.push({ code: "UNVERIFIED_PADAT_KARYA_STATUS", message: "Untuk Januari 2026, pastikan apakah perusahaan memenuhi syarat keringanan JKK industri padat karya; pilih statusnya sebelum menilai biaya perusahaan." });
  if (activeRows.some(row => !row.bpjs.companyComplete)) warnings.push({ code: "INCOMPLETE_EMPLOYER_COST", message: "Biaya perusahaan belum lengkap karena ada komponen BPJS yang belum dapat dihitung." });
  if (activeRows.some(row => !row.bpjs.companyVerified)) warnings.push({ code: "EMPLOYER_ASSUMPTION", message: "Biaya perusahaan memuat tarif JKK manual atau komponen yang belum terverifikasi." });
  if (input.customJkkRate !== null && input.customJkkRate !== undefined && input.customJkkRate !== "") warnings.push({ code: "USER_JKK_RATE", message: "Tarif JKK manual adalah asumsi pengguna; cocokkan dengan tagihan BPJS perusahaan." });

  if (reconciliation.status === "CALCULATED") {
    warnings.push({ code: "AUTO_ANNUAL_DEDUCTIONS", message: "Pengurang biaya jabatan serta iuran JHT/JP pekerja dihitung otomatis dari input simulasi; pastikan iuran benar-benar dibayar melalui pemberi kerja." });
    if (additionalAnnualDeductible > 0) warnings.push({ code: "USER_ADDITIONAL_DEDUCTION", message: "Pengurang tambahan tahunan adalah input pengguna; hanya masukkan zakat/sumbangan wajib atau iuran pensiun lain yang memenuhi syarat dan dibayar melalui pemberi kerja." });
    if (reconciliation.overpayment > 0) warnings.push({ code: "TAX_OVERPAYMENT", message: `Terdapat lebih bayar PPh 21 sebesar Rp${reconciliation.overpayment.toLocaleString("id-ID")}; nilai ini dipisahkan dari pajak masa terakhir.` });
    const finalRow = months.find(row => row.isFinalPeriod);
    if (finalRow) {
      const finalPeriodTax = reconciliation.finalPeriodTax ?? reconciliation.decemberTax;
      finalRow.pph21 = finalPeriodTax;
      finalRow.partialNetAfterKnownTax = finalRow.partialNetBeforeUnverified - finalPeriodTax;
      finalRow.netExact = finalRow.bpjs.workerComplete ? finalRow.cashGross - finalRow.bpjs.totalWorker - finalPeriodTax : null;
      finalRow.status = "FINAL_PERIOD_RECONCILED";
    }
  } else {
    warnings.push({ code: "UNVERIFIED_FINAL_TAX", message: "PPh 21 masa pajak terakhir belum dihitung karena nominal pengurang tahunan yang memenuhi syarat belum tersedia atau belum valid." });
  }

  const selectedRow = months[selectedMonth - 1];
  const totalNet = activeRows.every(row => row.netExact !== null) ? activeRows.reduce((sum, row) => sum + row.netExact, 0) : null;
  return {
    ok: true, mode: "PARTIAL_VERIFIED_TER", warnings, bpjs: selectedRow.bpjs, bpjsByMonth: months.map(row => row.bpjs), ptkp, terCheck,
    tax: { mode, paidTerBeforeFinal: paidTerCalculated, taxableGrossAnnual, annualDeductions: { positionExpense: positionExpenseAnnual, employeeJhtJp: employeeJhtJpAnnual, additional: additionalAnnualDeductible, total: totalAnnualDeductible }, status: reconciliation.status === "CALCULATED" ? "RECONCILED_WITH_INPUTS" : "TER_VERIFIED_FINAL_UNVERIFIED", reconciliation },
    months, totalGross, taxableGrossAnnual, totalNet, average: totalNet === null ? null : totalNet / Math.max(1, activeMonths), activeMonths, startMonth, selectedMonth,
    takeHomePay: { exact: totalNet, partialNetBeforeUnverified: partialAnnual, selectedMonthNet: selectedRow.netExact }, isEstimate: true
  };
}
