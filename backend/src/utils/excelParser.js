/**
 * excelParser.js
 * Utility: Parse file Excel menjadi struktur JavaScript object.
 * Parser TIDAK melakukan business logic. Hanya konversi Excel -> object/JSON.
 */

const xlsx = require('xlsx');

/**
 * Baca buffer Excel dan kembalikan sebagai workbook
 * @param {Buffer} buffer
 * @returns {object} workbook
 */
function readWorkbook(buffer) {
  return xlsx.read(buffer, { type: 'buffer', cellDates: true });
}

/**
 * Konversi sheet ke array of object
 * @param {object} workbook
 * @param {string} sheetName
 * @returns {{ data: object[], found: boolean }}
 */
function parseSheet(workbook, sheetName) {
  const sheet = workbook.Sheets[sheetName];
  if (!sheet) {
    return { data: [], found: false };
  }
  const data = xlsx.utils.sheet_to_json(sheet, {
    defval: null,       // nilai default untuk cell kosong
    raw: false,         // gunakan format string untuk tanggal agar konsisten
    blankrows: false    // skip baris kosong
  });
  return { data, found: true };
}

/**
 * Baca file 01_data_anggota.xlsx
 * Sheet tunggal (sheet pertama atau bernama 'DATA_ANGGOTA')
 * @param {Buffer} buffer
 * @returns {{ anggota: object[], sheetNames: string[] }}
 */
function parseFileAnggota(buffer) {
  const workbook = readWorkbook(buffer);
  const sheetName = workbook.SheetNames[0]; // ambil sheet pertama
  const { data } = parseSheet(workbook, sheetName);
  return { anggota: data, sheetNames: workbook.SheetNames };
}

/**
 * Baca file 02_histori_simpanan.xlsx
 * Sheet tunggal (sheet pertama)
 * @param {Buffer} buffer
 * @returns {{ simpanan: object[], sheetNames: string[] }}
 */
function parseFileSimpanan(buffer) {
  const workbook = readWorkbook(buffer);
  const sheetName = workbook.SheetNames[0];
  const { data } = parseSheet(workbook, sheetName);
  return { simpanan: data, sheetNames: workbook.SheetNames };
}

/**
 * Baca file 03_histori_pinjaman.xlsx
 * Tiga sheet: PINJAMAN, ANGSURAN, PENCAIRAN
 * @param {Buffer} buffer
 * @returns {{ pinjaman: object[], angsuran: object[], pencairan: object[], sheetNames: string[], sheetFound: object }}
 */
function parseFilePinjaman(buffer) {
  const workbook = readWorkbook(buffer);

  const PINJAMAN_SHEET   = 'PINJAMAN';
  const ANGSURAN_SHEET   = 'ANGSURAN';
  const PENCAIRAN_SHEET  = 'PENCAIRAN';

  const pinjamanResult  = parseSheet(workbook, PINJAMAN_SHEET);
  const angsuranResult  = parseSheet(workbook, ANGSURAN_SHEET);
  const pencairanResult = parseSheet(workbook, PENCAIRAN_SHEET);

  return {
    pinjaman:   pinjamanResult.data,
    angsuran:   angsuranResult.data,
    pencairan:  pencairanResult.data,
    sheetNames: workbook.SheetNames,
    sheetFound: {
      pinjaman:  pinjamanResult.found,
      angsuran:  angsuranResult.found,
      pencairan: pencairanResult.found
    }
  };
}

/**
 * Normalize nilai dari Excel.
 * Excel sering menghasilkan nilai numerik, Date object, atau string.
 * Fungsi ini memastikan output selalu string atau null.
 * @param {any} val
 * @returns {string|null}
 */
function normalizeStr(val) {
  if (val === null || val === undefined || val === '') return null;
  if (val instanceof Date) return val.toISOString().split('T')[0];
  return String(val).trim();
}

/**
 * Normalize tanggal dari Excel ke format YYYY-MM-DD
 * @param {any} val
 * @returns {string|null}
 */
function normalizeDate(val) {
  if (val === null || val === undefined || val === '') return null;

  // Jika sudah Date object
  if (val instanceof Date && !isNaN(val.getTime())) {
    return val.toISOString().split('T')[0];
  }

  // Jika number (Excel serial date)
  if (typeof val === 'number') {
    const date = xlsx.SSF.parse_date_code(val);
    if (date) {
      const y = String(date.y).padStart(4, '0');
      const m = String(date.m).padStart(2, '0');
      const d = String(date.d).padStart(2, '0');
      return `${y}-${m}-${d}`;
    }
  }

  // Jika string
  if (typeof val === 'string') {
    const trimmed = val.trim();
    // Format YYYY-MM-DD
    if (/^\d{4}-\d{2}-\d{2}/.test(trimmed)) return trimmed.substring(0, 10);
    // Format DD/MM/YYYY
    const dmy = trimmed.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
    if (dmy) return `${dmy[3]}-${dmy[2].padStart(2,'0')}-${dmy[1].padStart(2,'0')}`;
    // Format DD-MM-YYYY
    const dmyDash = trimmed.match(/^(\d{1,2})-(\d{1,2})-(\d{4})$/);
    if (dmyDash) return `${dmyDash[3]}-${dmyDash[2].padStart(2,'0')}-${dmyDash[1].padStart(2,'0')}`;
    // Coba parse Date biasa
    const parsed = new Date(trimmed);
    if (!isNaN(parsed.getTime())) return parsed.toISOString().split('T')[0];
  }

  return null;
}

/**
 * Normalize angka dari Excel
 * @param {any} val
 * @returns {number|null}
 */
function normalizeNumber(val) {
  if (val === null || val === undefined || val === '') return null;
  const num = parseFloat(String(val).replace(/[^\d.-]/g, ''));
  return isNaN(num) ? null : num;
}

module.exports = {
  parseFileAnggota,
  parseFileSimpanan,
  parseFilePinjaman,
  normalizeStr,
  normalizeDate,
  normalizeNumber
};
