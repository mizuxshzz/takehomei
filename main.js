import { simulate } from "./engine/simulate.js";
import { hitungBpjs } from "./engine/bpjs.js";
import { rupiah } from "./format.js";
import { loadState, saveState } from "./state.js";
import { REGULATIONS } from "./data/regulations.js";

const $ = id => document.getElementById(id);
const fields = ["salary", "fixed", "variable", "status", "thr", "thrMonth", "companyPays", "npwp", "jkk", "bonus", "target", "activeMonths", "startMonth", "bonusMonth", "customJkkRate", "payslipMonth", "annualizeTaxSubject", "annualDeductible", "minimumWage", "jkpParticipation", "padatKaryaRelief"];
const months = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
const saved = loadState();
for (const id of fields) {
  const element = $(id);
  if (!element || saved[id] === undefined) continue;
  if (element.type === "checkbox") element.checked = Boolean(saved[id]);
  else element.value = saved[id];
}
let latest = null;
let scenarios = Array.isArray(saved.scenarios) ? saved.scenarios.slice(0, 5).filter(item => item && typeof item === "object") : [];
const safeText = value => String(value ?? "").replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char]));

function readAmount(id) {
  const raw = String($(id)?.value ?? "0").trim();
  if (raw.includes("-")) return NaN;
  const digits = raw.replace(/[^\d]/g, "");
  return digits === "" ? 0 : Number(digits);
}
function readOptionalAmount(id) {
  const raw = String($(id)?.value ?? "").trim();
  return raw === "" ? undefined : readAmount(id);
}
function read() {
  return {
    gajiPokok: readAmount("salary"),
    tunjanganTetap: readAmount("fixed"),
    tunjanganTidakTetap: readAmount("variable"),
    statusPTKP: $("status")?.value || "TK/0",
    thr: Number($("thr")?.value ?? 0),
    bulanTHR: Number($("thrMonth")?.value ?? 3),
    bonus: readAmount("bonus"),
    bulanBonus: Number($("bonusMonth")?.value ?? 12),
    activeMonths: Number($("activeMonths")?.value ?? 12),
    startMonth: Number($("startMonth")?.value ?? 1),
    selectedMonth: Number($("payslipMonth")?.value ?? 1),
    annualizeTaxSubject: Boolean($("annualizeTaxSubject")?.checked),
    annualDeductible: readOptionalAmount("annualDeductible"),
    minimumWage: readOptionalAmount("minimumWage"),
    jkpParticipation: $("jkpParticipation")?.value === "yes" ? true : $("jkpParticipation")?.value === "no" ? false : null,
    padatKaryaRelief: $("padatKaryaRelief")?.value === "yes" ? true : $("padatKaryaRelief")?.value === "no" ? false : null,
    riskLevel: Number($("jkk")?.value ?? 1),
    customJkkRate: $("customJkkRate")?.value.trim() === "" ? null : Number($("customJkkRate")?.value)
  };
}
function set(id, value) { const element = $(id); if (element) element.textContent = value; }
function solveGrossForTarget(target, fixed, variable, minimumWage, periodMonth, riskLevel) {
  if (!Number.isFinite(target) || target < 0) return null;
  let low = 0, high = 1_000_000_000;
  for (let i = 0; i < 70; i += 1) {
    const salary = (low + high) / 2;
    const bpjs = hitungBpjs({ upahBpjs: salary + fixed, minimumWage, periodMonth, riskLevel });
    if (!bpjs.workerComplete || bpjs.totalWorker === null) return null;
    const remaining = salary + fixed + variable - bpjs.totalWorker;
    if (remaining < target) low = salary;
    else high = salary;
  }
  return Math.round(high);
}
function updatePayslip() {
  if (!latest?.result?.ok) return;
  const { result: simulation } = latest;
  const month = simulation.selectedMonth;
  const row = simulation.months[month - 1];
  const bpjs = row?.bpjs;
  const category = simulation.ptkp.code === "K/3" ? "C" : ["TK/0", "TK/1", "K/0"].includes(simulation.ptkp.code) ? "A" : "B";
  set("slipPeriod", `${months[month - 1]} ${REGULATIONS.year}${row?.active ? "" : " · tidak aktif"}`);
  set("slipPtkp", simulation.ptkp.code);
  set("slipTer", row?.isFinalPeriod ? "Masa pajak terakhir · Pasal 17" : `Kategori ${category} · TER PP 58/2023`);
  set("slipGross", rupiah(row?.cashGross ?? null));
  set("slipTaxableGross", rupiah(row?.taxableGross ?? null));
  set("slipPph21", row?.pph21 === null ? "— · rekonsiliasi masa pajak terakhir belum tersedia" : rupiah(row?.pph21));
  set("slipOverpayment", simulation.tax.reconciliation?.status === "CALCULATED" ? rupiah(simulation.tax.reconciliation.overpayment) : "—");
  set("slipBpjs", !row?.active ? rupiah(0) : bpjs?.totalWorker === null ? `${rupiah(bpjs?.knownWorker)} diketahui · belum lengkap` : rupiah(bpjs?.totalWorker));
  set("slipEmployer", !row?.active ? rupiah(0) : bpjs?.totalCompany === null ? `${rupiah(bpjs?.knownCompany)} diketahui · belum lengkap` : rupiah(bpjs?.totalCompany));
  set("slipNet", !row?.active ? rupiah(0) : row?.netExact === null ? "— · komponen belum lengkap" : rupiah(row.netExact));
}
function renderScenarios() {
  const table = $("scenarioRows");
  if (!table) return;
  if (!scenarios.length) {
    table.innerHTML = '<tr><td colspan="7">Belum ada skenario tersimpan.</td></tr>';
    return;
  }
  const baseline = scenarios[0].partial;
  table.innerHTML = scenarios.map((item, index) => `<tr><td>${safeText(item.name)}</td><td>${rupiah(item.gross)}</td><td>${rupiah(item.bpjs)}</td><td>${item.pph21 === null || item.pph21 === undefined ? "—" : rupiah(item.pph21)}</td><td>${rupiah(item.partial)}</td><td>${index === 0 ? "Baseline" : baseline === null || item.partial === null ? "—" : rupiah(item.partial - baseline)}</td><td><button class="subtle" data-remove="${index}" aria-label="Hapus ${safeText(item.name)}">Hapus</button></td></tr>`).join("");
}
function persist() {
  const values = Object.fromEntries(fields.filter(id => $(id)).map(id => [id, $(id).type === "checkbox" ? $(id).checked : $(id).value]));
  saveState({ ...values, scenarios });
}
function calc() {
  const values = read();
  const simulation = simulate(values);
  latest = { input: values, result: simulation };
  const warnings = simulation.warnings || [];
  if (!simulation.ok) {
    ["netResult", "deductionResult", "jhtVal", "jpVal", "healthVal", "flowGross", "flowTake", "companyJht", "companyJp", "companyJkk", "companyJkm", "companyHealth", "companyTotal", "yearNet", "yearAvg", "yearThr", "thrGross", "thrAfter", "taxResult", "slipOverpayment", "slipNet", "slipGross", "slipBpjs", "slipPph21", "slipEmployer", "slipTaxableGross", "annualDeductionSummary"].forEach(id => set(id, "—"));
    if ($("monthRows")) $("monthRows").innerHTML = '<tr><td colspan="6">Input belum valid. Periksa kembali angka yang dimasukkan.</td></tr>';
    set("regStatus", "Input perlu diperbaiki");
    if ($("regStatus")) $("regStatus").className = "status-pill status-pending";
    if ($("warningList")) $("warningList").innerHTML = warnings.map(warning => `<li>${safeText(warning.message)}</li>`).join("");
    persist(); renderScenarios(); return;
  }

  const month = simulation.selectedMonth;
  const selectedRow = simulation.months[month - 1];
  const bpjs = selectedRow.bpjs;
  const worker = bpjs.worker, company = bpjs.company;
  const partial = selectedRow.partialNetBeforeUnverified;
  set("netResult", rupiah(partial));
  set("deductionResult", bpjs.totalWorker === null ? `${rupiah(bpjs.knownWorker)} diketahui · belum lengkap` : rupiah(bpjs.totalWorker));
  set("taxResult", selectedRow.pph21 === null ? "— · rekonsiliasi masa pajak terakhir" : rupiah(selectedRow.pph21));
  set("jhtVal", rupiah(worker.jht?.amount));
  set("jpVal", rupiah(worker.jp?.amount));
  set("healthVal", rupiah(worker.health?.amount));
  set("flowGross", rupiah(selectedRow.gross));
  set("flowTake", rupiah(partial));
  const total = Math.max(1, selectedRow.gross);
  const bar = (id, amount) => { if ($(id)) $(id).style.width = `${Math.max(0, Math.min(100, (amount || 0) / total * 100))}%`; };
  bar("flowNetBar", partial); bar("flowJhtBar", worker.jht?.amount); bar("flowJpBar", worker.jp?.amount); bar("flowHealthBar", worker.health?.amount);
  set("companyJht", rupiah(company.jht?.amount));
  set("companyJp", rupiah(company.jp?.amount));
  set("companyJkk", rupiah(company.jkk?.amount));
  set("companyJkm", rupiah(company.jkm?.amount));
  set("companyHealth", rupiah(company.health?.amount));
  set("companyTotal", bpjs.totalCompany === null ? `${rupiah(bpjs.knownCompany)} diketahui · belum lengkap` : rupiah(bpjs.totalCompany));
  set("yearNet", rupiah(simulation.takeHomePay.partialNetBeforeUnverified));
  set("yearAvg", rupiah(simulation.takeHomePay.partialNetBeforeUnverified / Math.max(1, values.activeMonths)));
  const taxDeductions = simulation.tax.annualDeductions;
  set("annualDeductionSummary", taxDeductions?.total === null ? "Pengurang tahunan belum dapat dihitung." : `Otomatis: biaya jabatan ${rupiah(taxDeductions.positionExpense)} + JHT/JP pekerja ${rupiah(taxDeductions.employeeJhtJp)} + tambahan ${rupiah(taxDeductions.additional)} = ${rupiah(taxDeductions.total)}.`);
  const totalThr = simulation.months.reduce((sum, row) => sum + (row.active && row.month === values.bulanTHR ? values.thr * (values.gajiPokok + values.tunjanganTetap) : 0), 0);
  set("yearThr", rupiah(totalThr));
  set("thrGross", rupiah(values.thr * (values.gajiPokok + values.tunjanganTetap)));
  set("thrAfter", "— · potongan periode mengikuti payroll aktual");
  set("thrMonthLabel", months[values.bulanTHR - 1] || "—");
  const targetGross = solveGrossForTarget(readAmount("target"), values.tunjanganTetap, values.tunjanganTidakTetap, values.minimumWage, month, values.riskLevel);
  set("grossTarget", targetGross === null ? "— · isi UMK/UMP untuk menghitung" : rupiah(targetGross));

  if ($("monthRows")) $("monthRows").innerHTML = simulation.months.map(row => `<tr><td>${months[row.month - 1]}${row.extra ? " ✦" : ""}${row.active ? "" : " · nonaktif"}</td><td>${rupiah(row.cashGross)}</td><td>${rupiah(row.taxableGross)}</td><td>${rupiah(row.bpjsWorker)}</td><td>${rupiah(row.pph21)}</td><td>${rupiah(row.partialNetBeforeUnverified)}</td></tr>`).join("");
  const messages = [...new Set(warnings.map(warning => warning.message))];
  set("regStatus", messages.length ? "Perlu verifikasi / input" : "Terverifikasi untuk parameter terisi");
  if ($("regStatus")) $("regStatus").className = `status-pill ${messages.length ? "status-pending" : "status-ready"}`;
  if ($("warningList")) $("warningList").innerHTML = messages.map(message => `<li>${safeText(message)}</li>`).join("");
  const companyPanel = document.querySelector(".cost-panel");
  if (companyPanel) companyPanel.hidden = $("companyPays") ? !$("companyPays").checked : false;
  const reconciled = simulation.tax.reconciliation?.status === "CALCULATED";
  set("reconcileNoticeTitle", reconciled ? "Rekonsiliasi masa pajak terakhir dihitung dari input" : "Rekonsiliasi pajak masa terakhir belum lengkap");
  set("reconcileNoticeBody", reconciled
    ? "Tarif TER A/B/C (PP 58/2023) dipakai pada masa non-akhir, lalu direkonsiliasi dengan Pasal 17 menggunakan biaya jabatan tahunan (5%, maks. Rp500.000/bulan aktif) dan iuran JHT/JP pekerja. Tetap cocokkan dengan bukti potong perusahaan."
    : "Tarif TER kategori A, B, dan C mengikuti PP 58/2023. Lengkapi status JKP, keringanan Januari 2026, dan UMK/UMP agar bruto kena pajak serta rekonsiliasi Pasal 17 dapat dihitung.");
  updatePayslip(); persist(); renderScenarios();
}

fields.forEach(id => { $(id)?.addEventListener("input", calc); $(id)?.addEventListener("change", calc); });
$("salaryRange")?.addEventListener("input", event => { $("salary").value = event.target.value; calc(); });
$("salary")?.addEventListener("input", () => { if ($("salaryRange")) $("salaryRange").value = Math.min(1e8, Math.max(3e6, readAmount("salary") || 3e6)); });
$("resetBtn")?.addEventListener("click", () => { try { localStorage.removeItem("takehome-state-v1"); } catch {} location.reload(); });
$("exampleBtn")?.addEventListener("click", () => { $("salary").value = 1e7; $("fixed").value = 0; $("variable").value = 0; $("thr").value = 1; $("bonus").value = 0; $("salaryRange").value = 1e7; calc(); });
$("csvBtn")?.addEventListener("click", () => {
  const rows = [["Bulan", "Bruto tunai + THR/Bonus", "Bruto kena pajak", "BPJS pekerja (total bila lengkap)", "PPh 21", "Sisa parsial sebelum komponen belum lengkap"], ...Array.from($("monthRows").rows, row => Array.from(row.cells, cell => cell.textContent))];
  const csv = rows.map(row => row.map(value => `"${String(value).replaceAll('"', '""')}"`).join(",")).join("\r\n");
  const url = URL.createObjectURL(new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8" }));
  const anchor = document.createElement("a"); anchor.href = url; anchor.download = "takehome-proyeksi.csv"; anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});
function showScenarioNotice(message, isWarn = false) {
  const notice = $("scenarioNotice");
  if (!notice) return;
  notice.textContent = message;
  notice.className = `scenario-notice${isWarn ? " is-warn" : ""}`;
  notice.hidden = false;
}
$("saveScenario")?.addEventListener("click", () => {
  if (scenarios.length >= 5) { showScenarioNotice("Maksimal lima skenario. Hapus salah satu sebelum menambah.", true); return; }
  if (!latest?.result?.ok) { showScenarioNotice("Perbaiki input sebelum menyimpan skenario.", true); return; }
  const { result: simulation } = latest;
  const row = simulation.months[simulation.selectedMonth - 1];
  const name = $("scenarioName")?.value.trim() || `Skenario ${scenarios.length + 1}`;
  scenarios.push({ name, gross: simulation.totalGross, bpjs: row.bpjs.totalWorker, pph21: row.pph21, partial: row.partialNetBeforeUnverified });
  showScenarioNotice(`Skenario "${name}" tersimpan (${scenarios.length}/5).`);
  persist(); renderScenarios();
});
$("clearScenarios")?.addEventListener("click", () => { scenarios = []; showScenarioNotice("Semua skenario telah dihapus."); persist(); renderScenarios(); });
$("scenarioRows")?.addEventListener("click", event => {
  const button = event.target.closest("[data-remove]");
  if (!button) return;
  const removed = scenarios.splice(Number(button.dataset.remove), 1)[0];
  if (removed) showScenarioNotice(`Skenario "${removed.name}" dihapus.`);
  persist(); renderScenarios();
});
$("printSlip")?.addEventListener("click", () => window.print());
$("copyNegotiation")?.addEventListener("click", async () => {
  const target = readAmount("target");
  const salaryTarget = solveGrossForTarget(target, readAmount("fixed"), readAmount("variable"), readOptionalAmount("minimumWage"), Number($("payslipMonth")?.value || 1), Number($("jkk")?.value || 1));
  if (salaryTarget === null) { $("copyNegotiation").textContent = "Isi UMK/UMP"; return; }
  const message = `Saya ingin mendiskusikan kompensasi dengan target sisa setelah BPJS yang diketahui sebesar ${rupiah(target)}. Perkiraan gaji pokoknya ${rupiah(salaryTarget)}, sebelum PPh 21.`;
  try { await navigator.clipboard.writeText(message); $("copyNegotiation").textContent = "Tersalin ✓"; }
  catch { $("copyNegotiation").textContent = "Salin tidak tersedia"; }
});
$("themeBtn")?.addEventListener("click", () => { const next = document.documentElement.dataset.theme === "light" ? "dark" : "light"; document.documentElement.dataset.theme = next; try { localStorage.setItem("takehome-theme", next); } catch {} });
try { document.documentElement.dataset.theme = localStorage.getItem("takehome-theme") || "dark"; } catch {}
calc();
