# Changelog

## 4.0.0-rc.1 — 2026-12-19

- Month-specific JP wage ceiling for 2026.
- BPJS Health UMK/UMP lower wage base input and safe incomplete states.
- JKK/JKM rates by JKP participation status, including January 2026 padat-karya relief window.
- Separate cash gross and taxable gross; employer-paid JKK/JKM/Health included in PPh 21 gross, employer-paid JHT/JP excluded.
- Automatic position-expense and employee JHT/JP annual deductions; optional additional eligible deductions.
- Annual reconciliation, overpayment separation, annualization, and arbitrary start month.
- Payslip shows cash gross, taxable gross, employee BPJS, PPh 21, net pay, and employer contributions separately.
- Fixed print CSS target, updated CSV columns, scenario labels, localStorage resilience, and mobile/accessibility refinements.
- Added 47 automated engine, state, and UI smoke tests.
- Public-release gate remains blocked pending real browser/device and payroll cross-validation.

## 4.0.0 — 2026-12-19

- Fixed annual biaya jabatan calculation to follow PMK 168/2023 Pasal 10 ayat (2): `5% × annual taxable gross`, capped at `Rp500,000 × activeMonths` (fixing Rp317,200 undercount in Rp8m/month + THR 1× scenario).
- Fixed mobile 375px horizontal overflow caused by `.negotiate` rule cascade order in `css/components.css`.
- Fixed `.ticket-stamp` overlap on desktop (1440px) and tablet (768px), stacked hero cleanly at `<= 980px`, and prevented wrapping on mobile nav links and hero preview figures.
- Replaced blocking `alert()` calls for scenario limit/validation with accessible inline `#scenarioNotice` banner.
- Made reconciliation notice card update dynamically after annual reconciliation completes.
- Corrected duplicate section eyebrow numbering (`01` through `10`).
- Added 2 new regression unit tests (49/49 passing) and executed real headless Chromium FAT across 375px, 768px, 1024px, and 1440px plus CDP PDF export test.
- Added `FAT-REPORT-v4.0.md`.
