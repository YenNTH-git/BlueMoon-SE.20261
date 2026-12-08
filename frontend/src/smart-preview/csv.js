export function previewCsv(rows) {
  const cell = (value) => {
    const source = String(value ?? '');
    const safe = /^[\t\r\n =+@-]/.test(source) ? "'" + source : source;
    return '"' + safe.replaceAll('"', '""') + '"';
  };
  return { csv: rows.map((row) => row.map(cell).join(',')).join('\r\n') };
}
