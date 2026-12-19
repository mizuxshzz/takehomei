import { REGULATIONS } from "../data/regulations.js";

const result = (amount, status = "VERIFIED", base = null, rate = null) => ({ amount, status, base, rate });
const money = value => Math.round(value);
const finiteNonNegative = value => typeof value === "number" && Number.isFinite(value) && value >= 0;

export function calcBpjsJp({ grossMonthly, jpConfig = REGULATIONS.bpjs.jp, includeEmployer = false, periodMonth = 3 }) {
  if (!finiteNonNegative(grossMonthly)) return { status: "INVALID_WAGE", employee: null, employer: null, cappedBase: null, wageCapMonthly: null };
  if (!Number.isInteger(periodMonth) || periodMonth < 1 || periodMonth > 12) return { status: "INVALID_PERIOD", employee: null, employer: null, cappedBase: null, wageCapMonthly: null };
  const cap = periodMonth < 3 ? jpConfig?.previousWageCapMonthly : jpConfig?.wageCapMonthly;
  if (!jpConfig?.verified || !Number.isFinite(cap) || cap <= 0) {
    return { status: "UNVERIFIED_CAP", employee: null, employer: null, cappedBase: null, wageCapMonthly: null };
  }
  if (![jpConfig.employeeRate, jpConfig.employerRate].every(Number.isFinite)) {
    return { status: "UNVERIFIED_RATE", employee: null, employer: null, cappedBase: null, wageCapMonthly: cap };
  }
  const cappedBase = Math.min(grossMonthly, cap);
  return {
    status: "VERIFIED", cappedBase, wageCapMonthly: cap,
    employee: money(cappedBase * jpConfig.employeeRate),
    employer: includeEmployer ? money(cappedBase * jpConfig.employerRate) : 0
  };
}

export function hitungBpjs({ upahBpjs, riskLevel = 1, customJkkRate = null, periodMonth = 3, minimumWage = null, jkpParticipation = null, padatKaryaRelief = null }) {
  if (!finiteNonNegative(upahBpjs)) throw new TypeError("Dasar upah BPJS harus angka nol atau lebih.");
  if (!Number.isInteger(periodMonth) || periodMonth < 1 || periodMonth > 12) throw new TypeError("Bulan periode harus bilangan bulat 1–12.");
  if (minimumWage !== null && minimumWage !== undefined && minimumWage !== "" && (!finiteNonNegative(minimumWage) || minimumWage <= 0)) {
    throw new TypeError("Upah minimum daerah harus lebih besar dari nol.");
  }
  const upah = upahBpjs, rules = REGULATIONS.bpjs;
  const jhtWorker = result(money(upah * rules.jht.employeeRate), "VERIFIED", upah, rules.jht.employeeRate);
  const jp = calcBpjsJp({ grossMonthly: upah, includeEmployer: true, periodMonth });

  const healthCap = rules.health.wageCapMonthly;
  let healthBase = null, healthStatus = "UNVERIFIED_MINIMUM_WAGE";
  if (rules.health.verified && Number.isFinite(healthCap) && healthCap > 0) {
    if (upah >= healthCap) {
      healthBase = healthCap;
      healthStatus = "VERIFIED";
    } else if (typeof minimumWage === "number" && Number.isFinite(minimumWage) && minimumWage > 0) {
      healthBase = Math.min(Math.max(upah, minimumWage), healthCap);
      healthStatus = "VERIFIED";
    }
  }
  const healthWorker = healthStatus === "VERIFIED"
    ? result(money(healthBase * rules.health.employeeRate), "VERIFIED", healthBase, rules.health.employeeRate)
    : result(null, healthStatus);
  const healthEmployer = healthStatus === "VERIFIED"
    ? result(money(healthBase * rules.health.employerRate), "VERIFIED", healthBase, rules.health.employerRate)
    : result(null, healthStatus);

  const risk = Number(riskLevel);
  const customProvided = customJkkRate !== null && customJkkRate !== undefined && customJkkRate !== "";
  const customRate = customProvided ? Number(customJkkRate) : null;
  const validCustom = customProvided && Number.isFinite(customRate) && customRate >= 0 && customRate < 1;
  const jkpKnown = typeof jkpParticipation === "boolean";
  let jkkRate = null, jkkStatus = "UNVERIFIED_JKP_STATUS";

  if (customProvided) {
    jkkRate = validCustom ? customRate : null;
    jkkStatus = validCustom ? "USER_ASSUMPTION" : "INVALID_OR_UNVERIFIED_RATE";
  } else if (!Number.isInteger(risk) || risk < 1 || risk > 5) {
    jkkStatus = "INVALID_RISK_LEVEL";
  } else if (periodMonth === 1 && padatKaryaRelief === null) {
    jkkStatus = "UNVERIFIED_RELIEF_STATUS";
  } else if (periodMonth === 1 && padatKaryaRelief === true) {
    if (!jkpKnown) {
      jkkStatus = "UNVERIFIED_JKP_STATUS";
    } else {
      const reliefRate = rules.jkk.reliefRatesBeforeJkpReallocation[risk];
      const reallocation = jkpParticipation ? rules.jkk.jkpReallocation[risk] : 0;
      jkkRate = Math.max(0, reliefRate - reallocation);
      jkkStatus = "VERIFIED";
    }
  } else if (jkpKnown) {
    jkkRate = jkpParticipation ? rules.jkk.ratesJkp[risk] : rules.jkk.ratesNonJkp[risk];
    jkkStatus = rules.jkk.verified && Number.isFinite(jkkRate) ? "VERIFIED" : "UNVERIFIED_RATE";
  }
  const jkk = jkkRate === null
    ? result(null, jkkStatus)
    : result(money(upah * jkkRate), jkkStatus, upah, jkkRate);

  const jkmRate = jkpKnown
    ? (jkpParticipation ? rules.jkm.employerRateJkp : rules.jkm.employerRateNonJkp)
    : null;
  const jkm = Number.isFinite(jkmRate)
    ? result(money(upah * jkmRate), rules.jkm.verified ? "VERIFIED" : "UNVERIFIED_RATE", upah, jkmRate)
    : result(null, "UNVERIFIED_JKP_STATUS");

  const worker = {
    jht: jhtWorker,
    jp: result(jp.employee, jp.status, jp.cappedBase, rules.jp.employeeRate),
    health: healthWorker
  };
  const company = {
    jht: result(money(upah * rules.jht.employerRate), "VERIFIED", upah, rules.jht.employerRate),
    jp: result(jp.employer, jp.status, jp.cappedBase, rules.jp.employerRate),
    jkk,
    jkm,
    health: healthEmployer
  };
  const sumKnown = items => Object.values(items).reduce((sum, item) => sum + (item.amount ?? 0), 0);
  const complete = items => Object.values(items).every(item => item.amount !== null);
  const verified = items => Object.values(items).every(item => item.status === "VERIFIED");
  return {
    worker, company, riskLevel: risk, periodMonth,
    knownWorker: sumKnown(worker), totalWorker: complete(worker) ? sumKnown(worker) : null,
    workerComplete: complete(worker), workerVerified: verified(worker),
    knownCompany: sumKnown(company), totalCompany: complete(company) ? sumKnown(company) : null,
    companyComplete: complete(company), companyVerified: verified(company)
  };
}
