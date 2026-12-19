export const formatIdr = (value, placeholder = "—") => value === null || value === undefined || Number.isNaN(value) || !Number.isFinite(Number(value)) ? placeholder : new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(Math.round(Number(value)));
export const rupiah = formatIdr;
export const numberOnly = value => Math.max(0, Number(String(value ?? "").replace(/[^\d]/g, "")) || 0);
export const compact = value => value === null || value === undefined ? "—" : new Intl.NumberFormat("id-ID", { notation: "compact", maximumFractionDigits: 1 }).format(value);
