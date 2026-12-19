# TakeHome 4.0.0-rc.1 — Audit & QA Report

**Audit date:** 19 December 2026  
**Input artifact:** TakeHome-Website-v3.1-Audit.zip  
**Output:** TakeHome 4.0.0-rc.1 (Release Candidate)  
**Decision:** **NOT APPROVED for Public Release**. Suitable for controlled beta/demo after manual browser checks; not a certified payroll/tax product.

## 1. Executive summary

The v3.1 project was unpacked and audited at file level. The engine and UI wiring were corrected in place without removing the existing calculator, dashboard, BPJS breakdown, annual projection, THR/bonus input, multi-scenario comparison, payslip, CSV export, print action, or negotiation target helper.

The largest correctness defects were in the tax base and employer BPJS contribution model. PPh 21 now distinguishes cash gross from taxable gross and includes employer-paid JKK, JKM, and BPJS Health premiums in taxable gross; employer-paid JHT/JP contributions are not included in that tax base. Annual reconciliation now calculates position expense and employee JHT/JP deductions from the modeled payroll, with optional additional eligible deductions entered separately.

## 2. Problems found and fixes

| Area | Finding in v3.1 | Fix in 4.0.0-rc.1 |
|---|---|---|
| JP 2026 | One static/unknown cap could not represent the March 2026 adjustment | Month-aware cap: Rp10,547,400 Jan–Feb and Rp11,086,300 Mar–Dec |
| BPJS Kesehatan | Lower UMK/UMP wage floor was missing | UMK/UMP input required when base wage is below Rp12m; otherwise Health contribution and dependent totals remain unknown |
| JKK/JKM | Single rate set ignored JKP reallocation | User selects JKP status; JKK/JKM rates change accordingly; unknown status does not produce invented values |
| JKK relief | January 2026 padat-karya relief was not represented | Eligibility selector and January-only relief logic based on PP 7/2025 jo. PP 36/2025 |
| PPh 21 tax base | Employer-paid JKK/JKM/Health premiums were omitted from TER and annual gross | Separate cash gross and taxable gross; employer-paid JKK, JKM, and Health premiums included, employer JHT/JP excluded |
| Annual deductions | Total annual deduction was a single manual number | Position expense (5%, max Rp500,000/month) and employee JHT/JP are calculated; eligible additional deductions remain user-entered |
| Final tax | Final-period result used a December-only name and could lose overpayment context | Final-period tax and overpayment are separate; compatibility alias `decemberTax` retained |
| Employment period | Active months assumed January start | Added start month plus contiguous active-month count |
| Print | Print CSS targeted `#slip`, while actual section ID is `#payslip` | Print selector now targets `#payslip`; only payslip section is intended for print |
| UI integration | Some result states did not distinguish incomplete taxable benefits | Warnings, taxable-gross column, payslip taxable-gross line, and partial totals updated |
| Browser storage | Corrupt or non-object localStorage JSON could break initialization | State loader now safely ignores malformed/non-object data; save errors are handled |
| Multi-scenario | Annual cash gross and selected-month comparison fields were ambiguous | Column labels clarify annual cash gross and selected-month BPJS/PPh/partial balance |
| CSV | Export header did not match all displayed columns | CSV header updated to six monthly table columns |

## 3. Regulatory basis checked for 2026

The following sources were checked and reflected in the project configuration/engine:

### PPh 21

- **PP 58/2023:** TER categories A/B/C and their brackets.
- **PMK 168/2023:** payroll withholding process, taxable benefits, annual reconciliation, and annualized tax-subject cases.
- **UU 7/2021:** progressive Pasal 17 rates.
- **PTKP:** values/status mapping retained from the applicable PTKP framework.
- Employer-paid **JKK, JKM, and BPJS Health** premiums are included in taxable gross under PMK 168/2023; employer-paid JHT/JP contributions are excluded under the relevant exception.
- Position expense is calculated at 5% of monthly taxable gross, capped at Rp500,000 per month. Employee JHT/JP contributions are included in annual deductions; optional eligible additional deductions must be entered by the user.
- PPh 21 DTP/sector-specific 2026 incentives (including PMK 105/2025) are explicitly outside the supported scope.

### BPJS Ketenagakerjaan

- JHT: 2% employee / 3.7% employer.
- JP: 1% employee / 2% employer. BPJS Ketenagakerjaan's 2026 notice sets the wage ceiling at Rp10,547,400 for Jan–Feb 2026 and Rp11,086,300 starting March 2026.
- JKK/JKM: PP 49/2023 recomposition is represented separately for JKP-registered and non-JKP cases. JKP status is a required user input for complete employer-cost and taxable-benefit calculations.
- PP 7/2025's special JKK relief for eligible labor-intensive employers is applied only for January 2026, reflecting its extension through that contribution month by PP 36/2025. Eligibility is not inferred; user selection is required.
- JKP funding is treated as a recomposition of JKK/JKM plus government support, not an extra employee deduction or an extra employer line item.

### BPJS Kesehatan

- PPU contribution: 1% employee / 4% employer, with the Rp12,000,000 monthly upper wage base.
- The lower wage base follows the applicable UMK/UMP rules. The user must enter the applicable 2026 regional minimum wage when the salary base is below the upper cap. The micro/small-business exception is not modeled.

## 4. Tests and static QA

Command executed:

```bash
npm test
```

Result: **47 passed, 0 failed**.

Coverage includes:

- TER A/B/C table validation, boundary selection, gaps/overlaps, and verified status.
- Progressive Pasal 17 calculation and PKP rounding.
- PMK 168/2023 example cases for annual reconciliation, overpayment, partial-year annualization, and employee leaving mid-year.
- Employer-paid JKK/JKM/Health premiums included in monthly taxable gross.
- JP 2026 monthly cap transition.
- JHT, JKK, JKM, JKP status, January 2026 relief, BPJS Health cap and UMK/UMP floor.
- Invalid inputs, start month, active months, and extra-income month validation.
- Local state corruption handling.
- UI smoke interactions for live calculation, scenario save/remove, CSV download initiation, and print action wiring.

Additional static checks passed:

- All JavaScript files pass `node --check`.
- HTML parse/structure check: 82 IDs, no duplicate IDs, no broken label `for` references, no broken in-page anchors.
- All 31 JavaScript ID references resolve to existing HTML IDs.
- All 5 CSS files parse without syntax errors.
- All local assets referenced by HTML exist.

## 5. Browser/device testing limitation

Chromium 144 is installed in the build environment, but headless execution could not complete because the container lacks DBus/zygote services. Therefore:

- No real browser screenshots are claimed for 375px, 768px, or 1280px.
- No real browser print-preview/PDF result is claimed.
- The UI smoke test runs against a controlled DOM harness in Node, not a full browser rendering engine.
- CSS breakpoints, reduced-motion rules, horizontal table overflow, and print selectors were statically checked, but still require manual browser/device verification.

## 6. Security and privacy

- No application backend, account system, or app API endpoint is present; inputs/scenarios are stored in browser localStorage.
- localStorage is not encrypted. Shared-device users should reset and clear site data.
- Scenario names and warning text are escaped before HTML insertion; malformed storage is ignored.
- No `eval`, `new Function`, `document.write`, or dynamic external script was found in the application JS.
- Google Fonts are external requests. Production hosting should use HTTPS and configure CSP, `X-Content-Type-Options`, `Referrer-Policy`, and a minimal `Permissions-Policy`.

## 7. Remaining limitations / release blockers

1. Actual browser rendering, interactions, and print preview must be tested in current Chrome, Firefox, Safari, and a real Android/iOS device.
2. UMK/UMP and JKP/padat-karya eligibility are user-provided parameters and must be matched to the employer's official records.
3. The simulator does not cover PPh 21 DTP, non-permanent workers, severance, multiple employers, K/I PTKP, government payroll, natura edge cases, or the BPJS Health micro/small-business exception.
4. THR is modeled as a user-selected multiple of base salary plus fixed allowances; the app does not determine legal entitlement or pro-rata service length.
5. Additional annual deductions are user-entered and must be supported by valid payroll/payment evidence.
6. Cross-validation with a real employer payroll export and an Indonesian tax/payroll professional has not been completed.

## 8. Final decision

**TakeHome 4.0.0-rc.1 is a Release Candidate, not Public Release.** The calculation engine and automated checks are materially improved, but it must not be advertised as a definitive payroll/tax calculator until browser/device tests and real payroll cross-validation are complete.
