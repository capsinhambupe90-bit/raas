export function parseDateToTimestamp(value) {
  if (!value) return Number.MAX_SAFE_INTEGER;
  const str = String(value).trim();

  let m = str.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])).getTime();

  m = str.match(/^(\d{2})\/(\d{2})\/(\d{4})/);
  if (m) return new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1])).getTime();

  m = str.match(/^(\d{2})-(\d{2})-(\d{4})/);
  if (m) return new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1])).getTime();

  return Number.MAX_SAFE_INTEGER;
}

export function sortAcoesByData(acoes) {
  return [...(acoes || [])].sort(
    (a, b) => parseDateToTimestamp(a.data) - parseDateToTimestamp(b.data)
  );
}

export function getMesAtual() {
  const d = new Date();
  const ano = d.getFullYear();
  const mes = String(d.getMonth() + 1).padStart(2, '0');
  return `${ano}-${mes}`;
}

export function getDataAtualIso() {
  const d = new Date();
  const ano = d.getFullYear();
  const mes = String(d.getMonth() + 1).padStart(2, '0');
  const dia = String(d.getDate()).padStart(2, '0');
  return `${ano}-${mes}-${dia}`;
}

export function getMesFromData(value) {
  if (!value) return getMesAtual();
  const str = String(value).trim();

  // YYYY-MM-DD
  let m = str.match(/^(\d{4})-(\d{2})/);
  if (m) return `${m[1]}-${m[2]}`;

  // DD/MM/YYYY
  m = str.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (m) {
    const mes = String(m[2]).padStart(2, '0');
    return `${m[3]}-${mes}`;
  }

  // DD-MM-YYYY
  m = str.match(/^(\d{1,2})-(\d{1,2})-(\d{4})/);
  if (m) {
    const mes = String(m[2]).padStart(2, '0');
    return `${m[3]}-${mes}`;
  }

  return getMesAtual();
}
