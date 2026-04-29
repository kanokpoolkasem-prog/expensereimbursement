export function formatDDMMYYYY(date) {
  const d = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(d.getTime())) return '';
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  return `${dd}-${mm}-${yyyy}`;
}

/** DD/MM/YYYY for print and preview */
export function formatDDMMYYYYSlash(date) {
  const d = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(d.getTime())) return '';
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

export function parseDDMMYYYY(str) {
  if (!str || typeof str !== 'string') return null;
  const m = str.match(/^(\d{2})-(\d{2})-(\d{4})$/);
  if (!m) return null;
  const d = Number(m[1]);
  const mo = Number(m[2]) - 1;
  const y = Number(m[3]);
  const dt = new Date(y, mo, d);
  if (dt.getDate() !== d || dt.getMonth() !== mo) return null;
  return dt;
}

/** SharePoint /Date(ms)/ or ISO string → Date */
export function parseSharePointDate(val) {
  if (val == null || val === '') return null;
  if (typeof val === 'string' && val.startsWith('/Date(')) {
    const ms = Number(val.replace(/\/Date\((-?\d+)\)\//, '$1'));
    return new Date(ms);
  }
  const d = new Date(val);
  return Number.isNaN(d.getTime()) ? null : d;
}

export function toSharePointDateString(date) {
  const d = date instanceof Date ? date : new Date(date);
  return d.toISOString();
}
