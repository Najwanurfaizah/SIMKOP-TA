/**
 * migrasiService.js
 * Service orchestrator untuk modul Migrasi Data Anggota Lama.
 * Menangani: validate, preview, import Excel, tambah manual anggota lama & histori.
 * TIDAK membuat Midtrans transaction.
 * TIDAK generate nomor anggota (dipertahankan dari data historis).
 */

const { sequelize, Anggota, Simpanan, Pinjaman, Angsuran, Pencairan } = require('../models');
const { Op } = require('sequelize');
const { parseFileAnggota, parseFileSimpanan, parseFilePinjaman } = require('../utils/excelParser');
const { validateAllData, validateAnggotaRow, validateSimpananRow, validatePinjamanRow, validateAngsuranRow, validatePencairanRow } = require('../validators/migrasiValidator');

function getFileBuffer(fileOrArray) {
  if (!fileOrArray) return null;
  if (Array.isArray(fileOrArray)) return fileOrArray[0]?.buffer || null;
  return fileOrArray.buffer || null;
}

class MigrasiService {

  // =========================================================================
  // STEP 1: VALIDATE — Parse dan validasi 3 file Excel, simpan di session/cache
  // =========================================================================

  /**
   * Validasi 3 file Excel (tanpa menyimpan ke DB).
   * @param {{ anggota: Buffer, simpanan: Buffer, pinjaman: Buffer }} files
   * @returns {{ errors, warnings, validData, summary, preview }}
   */
  async validateImport(files) {
    const errors = [];
    const warnings = [];

    const bufAnggota  = getFileBuffer(files?.anggota);
    const bufSimpanan = getFileBuffer(files?.simpanan);
    const bufPinjaman = getFileBuffer(files?.pinjaman);

    // --- Structural validation ---
    if (!bufAnggota) {
      errors.push({ type: 'ERROR', file: '01_data_anggota.xlsx', message: 'File 01_data_anggota.xlsx wajib diupload.' });
    }
    if (!bufSimpanan) {
      errors.push({ type: 'ERROR', file: '02_histori_simpanan.xlsx', message: 'File 02_histori_simpanan.xlsx wajib diupload.' });
    }
    if (!bufPinjaman) {
      errors.push({ type: 'ERROR', file: '03_histori_pinjaman.xlsx', message: 'File 03_histori_pinjaman.xlsx wajib diupload.' });
    }

    if (errors.length > 0) {
      return { errors, warnings, validData: null, summary: null };
    }

    // --- Parse files ---
    let dataAnggota = [], dataSimpanan = [], dataPinjaman = [], dataAngsuran = [], dataPencairan = [];

    try {
      const parsed = parseFileAnggota(bufAnggota);
      dataAnggota = parsed.anggota;
      if (dataAnggota.length === 0) {
        errors.push({ type: 'ERROR', file: '01_data_anggota.xlsx', message: 'File anggota kosong atau tidak memiliki data.' });
      }
    } catch (e) {
      errors.push({ type: 'ERROR', file: '01_data_anggota.xlsx', message: `Gagal membaca file: ${e.message}` });
    }

    try {
      const parsed = parseFileSimpanan(bufSimpanan);
      dataSimpanan = parsed.simpanan;
    } catch (e) {
      errors.push({ type: 'ERROR', file: '02_histori_simpanan.xlsx', message: `Gagal membaca file: ${e.message}` });
    }

    try {
      const parsed = parseFilePinjaman(bufPinjaman);

      if (!parsed.sheetFound.pinjaman) {
        errors.push({ type: 'ERROR', file: '03_histori_pinjaman.xlsx', sheet: 'PINJAMAN', message: 'Sheet "PINJAMAN" tidak ditemukan.' });
      }
      if (!parsed.sheetFound.angsuran) {
        errors.push({ type: 'ERROR', file: '03_histori_pinjaman.xlsx', sheet: 'ANGSURAN', message: 'Sheet "ANGSURAN" tidak ditemukan.' });
      }
      if (!parsed.sheetFound.pencairan) {
        warnings.push({ type: 'WARNING', file: '03_histori_pinjaman.xlsx', sheet: 'PENCAIRAN', message: 'Sheet "PENCAIRAN" tidak ditemukan. Histori pencairan tidak akan diimport.' });
      }

      dataPinjaman  = parsed.pinjaman;
      dataAngsuran  = parsed.angsuran;
      dataPencairan = parsed.pencairan;
    } catch (e) {
      errors.push({ type: 'ERROR', file: '03_histori_pinjaman.xlsx', message: `Gagal membaca file: ${e.message}` });
    }

    if (errors.length > 0) {
      return { errors, warnings, validData: null, summary: null };
    }

    // --- Load existing data dari DB untuk cross-check ---
    const dbSets = await this._loadDbSets();

    // --- Data validation ---
    const result = validateAllData(dataAnggota, dataSimpanan, dataPinjaman, dataAngsuran, dataPencairan, dbSets);

    return {
      errors:   [...errors, ...result.errors],
      warnings: [...warnings, ...result.warnings],
      validData: result.validData,
      summary: result.summary,
      // Preview summary (tidak menampilkan ribuan row)
      preview: {
        anggota:   result.validData.anggota.slice(0, 5),
        simpanan:  result.validData.simpanan.slice(0, 5),
        pinjaman:  result.validData.pinjaman.slice(0, 5),
        angsuran:  result.validData.angsuran.slice(0, 5),
        pencairan: result.validData.pencairan.slice(0, 5)
      }
    };
  }

  // =========================================================================
  // STEP 2: CONFIRM — Re-parse, re-validate, dan simpan ke database dengan transaction
  // =========================================================================

  /**
   * Eksekusi import ke database.
   * File diupload ulang, diparse ulang, divalidasi ulang di backend sebelum commit.
   * JANGAN menerima validData langsung dari client demi keamanan integritas.
   * @param {object} files - { anggota, simpanan, pinjaman } dari multer
   * @returns {{ imported: object }}
   */
  async confirmImport(files) {
    // 1. Re-validate 3 file dari awal (server-side verification)
    const validationResult = await this.validateImport(files);

    if (validationResult.errors && validationResult.errors.length > 0) {
      const errorMsgs = validationResult.errors.map(e => `[${e.file || 'File'}] ${e.message}`).join('; ');
      throw new Error(`VALIDATION_FAILED: ${errorMsgs}`);
    }

    const { validData } = validationResult;
    if (!validData || !validData.anggota) {
      throw new Error('VALIDATION_FAILED: Data hasil validasi kosong atau tidak valid.');
    }

    const { anggota: anggotaData, simpanan: simpananData, pinjaman: pinjamanData, angsuran: angsuranData, pencairan: pencairanData } = validData;

    const t = await sequelize.transaction();
    try {
      const counts = { anggota: 0, simpanan: 0, pinjaman: 0, angsuran: 0, pencairan: 0 };

      // === 1. IMPORT ANGGOTA ===
      const nipNikToAnggotaId = new Map();
      for (const row of anggotaData) {
        const anggota = await Anggota.create({
          nip_nik:           row.nip_nik,
          no_anggota:        row.no_anggota,    // WAJIB dari data historis
          nama_lengkap:      row.nama_lengkap,
          status_kepegawaian:row.status_kepegawaian,
          tanggal_bergabung: row.tanggal_bergabung, // WAJIB dari data historis
          tanggal_daftar:    row.tanggal_bergabung,
          tempat_lahir:      row.tempat_lahir   || null,
          tanggal_lahir:     row.tanggal_lahir  || null,
          alamat:            row.alamat          || null,
          no_hp:             row.no_hp           || null,
          unit_kerja:        row.unit_kerja      || null,
          jabatan:           row.jabatan         || null,
          pangkat_golongan:  row.pangkat_golongan|| null,
          tanggal_keluar:    row.tanggal_keluar  || null,
          status_keanggotaan:'aktif',
          user_id:           null   // anggota lama belum tentu punya akun
        }, { transaction: t });

        nipNikToAnggotaId.set(row.nip_nik, anggota.anggota_id);
        counts.anggota++;
      }

      // === 2. IMPORT SIMPANAN ===
      for (const row of simpananData) {
        const anggota_id = nipNikToAnggotaId.get(row.nip_nik) || await this._findAnggotaIdByNipNik(row.nip_nik, t);
        if (!anggota_id) continue;

        await Simpanan.create({
          anggota_id,
          jenis:              row.jenis,
          jumlah:             row.nominal,
          periode:            row.jenis === 'pokok' ? null : row.periode,
          due_date:           row.due_date        || null,
          status:             row.status          || 'belum_bayar',
          tanggal_pembayaran: row.tanggal_bayar   || null,
          keterangan:         row.keterangan      || null
        }, { transaction: t });

        counts.simpanan++;
      }

      // === 3. IMPORT PINJAMAN ===
      const nomorPinjamanToId = new Map();
      for (const row of pinjamanData) {
        const anggota_id = nipNikToAnggotaId.get(row.nip_nik) || await this._findAnggotaIdByNipNik(row.nip_nik, t);
        if (!anggota_id) continue;

        const pinjaman = await Pinjaman.create({
          anggota_id,
          nomor_pinjaman:       row.nomor_pinjaman,
          jenis_pinjaman:       row.jenis_pinjaman,
          jumlah_pinjaman:      row.jumlah_pinjaman,
          tenor:                row.tenor,
          tujuan:               row.tujuan,
          status:               row.status,
          tanggal_pengajuan:    row.tanggal_pengajuan   || null,
          tanggal_persetujuan:  row.tanggal_persetujuan || null,
          sisa_pinjaman_lama:   row.sisa_pinjaman_lama  || 0,
          dana_risiko:          row.dana_risiko          || 0,
          jumlah_ditransfer:    row.jumlah_ditransfer    || null,
          pinjaman_sebelumnya_id: null  // resolve setelah semua pinjaman dibuat
        }, { transaction: t });

        nomorPinjamanToId.set(row.nomor_pinjaman, pinjaman.pinjaman_id);
        counts.pinjaman++;
      }

      // === 4. RESOLVE pinjaman_sebelumnya_id ===
      for (const row of pinjamanData) {
        if (row.jenis_pinjaman === 'perpanjangan' && row.pinjaman_sebelumnya) {
          const pinjamanId         = nomorPinjamanToId.get(row.nomor_pinjaman);
          const sebelumnyaId       = nomorPinjamanToId.get(row.pinjaman_sebelumnya) 
                                      || await this._findPinjamanIdByNomor(row.pinjaman_sebelumnya, t);
          if (pinjamanId && sebelumnyaId) {
            await Pinjaman.update(
              { pinjaman_sebelumnya_id: sebelumnyaId },
              { where: { pinjaman_id: pinjamanId }, transaction: t }
            );
          }
        }
      }

      // === 5. IMPORT PENCAIRAN ===
      for (const row of pencairanData) {
        const pinjaman_id = nomorPinjamanToId.get(row.nomor_pinjaman)
                             || await this._findPinjamanIdByNomor(row.nomor_pinjaman, t);
        if (!pinjaman_id) continue;

        await Pencairan.create({
          pinjaman_id,
          tanggal_pencairan:  row.tanggal_pencairan  || null,
          jumlah_pencairan:   row.jumlah_pencairan,
          bank_tujuan:        row.bank_tujuan         || null,
          no_rekening_tujuan: row.no_rekening_tujuan  || null,
          status:             row.status              || 'dicairkan',
          keterangan:         row.keterangan          || null
        }, { transaction: t });

        counts.pencairan++;
      }

      // === 6. IMPORT ANGSURAN ===
      for (const row of angsuranData) {
        const pinjaman_id = nomorPinjamanToId.get(row.nomor_pinjaman)
                             || await this._findPinjamanIdByNomor(row.nomor_pinjaman, t);
        if (!pinjaman_id) continue;

        // Dapatkan anggota_id dari pinjaman
        const pinjaman = await Pinjaman.findByPk(pinjaman_id, { attributes: ['anggota_id'], transaction: t });
        if (!pinjaman) continue;

        await Angsuran.create({
          pinjaman_id,
          anggota_id:        pinjaman.anggota_id,
          angsuran_ke:       row.angsuran_ke,
          jumlah_pokok:      row.jumlah_pokok,
          jumlah_jasa:       row.jumlah_jasa,
          total_angsuran:    row.total_angsuran,
          jumlah_dibayar:    row.jumlah_dibayar || 0,
          jatuh_tempo:       row.jatuh_tempo     || null,
          tanggal_bayar:     row.tanggal_bayar   || null,
          status:            row.status          || 'belum_bayar',
          denda:             row.denda           || 0,
          metode_pembayaran: row.metode_pembayaran || (row.status === 'lunas' ? 'potongan_gaji' : null),
          keterangan:        row.keterangan      || null
        }, { transaction: t });

        counts.angsuran++;
      }

      await t.commit();

      return { imported: counts };
    } catch (error) {
      if (!t.finished) await t.rollback();
      throw error;
    }
  }

  // =========================================================================
  // TAMBAH MANUAL — Anggota lama satu per satu
  // =========================================================================

  /**
   * Tambah anggota lama secara manual (tanpa import Excel).
   * no_anggota dan tanggal_bergabung WAJIB dari data historis.
   */
  async tambahAnggotaLama(data) {
    const { nip_nik, no_anggota, nama_lengkap, status_kepegawaian, tanggal_bergabung,
            tempat_lahir, tanggal_lahir, alamat, no_hp, unit_kerja, jabatan, pangkat_golongan, tanggal_keluar } = data;

    // Validasi menggunakan validator yang sama dengan Excel
    const result = validateAnggotaRow(
      {
        nip_nik, no_anggota, nama_lengkap, status_kepegawaian, tanggal_bergabung,
        tempat_lahir, tanggal_lahir, alamat, no_hp, unit_kerja, jabatan, pangkat_golongan, tanggal_keluar
      },
      new Set(), new Set(), new Set(), new Set(), 1, 'manual'
    );

    if (result.errors.length > 0) {
      const messages = result.errors.map(e => e.message);
      throw new Error(`VALIDATION_ERROR: ${messages.join('; ')}`);
    }

    // Cek duplikat NIP/NIK di DB
    const existingNik = await Anggota.findOne({ where: { nip_nik: result.data.nip_nik } });
    if (existingNik) throw new Error(`CONFLICT: NIP/NIK "${result.data.nip_nik}" sudah terdaftar.`);

    // Cek duplikat no_anggota di DB
    const existingNo = await Anggota.findOne({ where: { no_anggota: result.data.no_anggota } });
    if (existingNo) throw new Error(`CONFLICT: Nomor Anggota "${result.data.no_anggota}" sudah terdaftar.`);

    const anggota = await Anggota.create({
      nip_nik:           result.data.nip_nik,
      no_anggota:        result.data.no_anggota,     // dari data historis
      nama_lengkap:      result.data.nama_lengkap,
      status_kepegawaian:result.data.status_kepegawaian,
      tanggal_bergabung: result.data.tanggal_bergabung, // dari data historis
      tanggal_daftar:    result.data.tanggal_bergabung,
      tempat_lahir:      result.data.tempat_lahir   || null,
      tanggal_lahir:     result.data.tanggal_lahir  || null,
      alamat:            result.data.alamat          || null,
      no_hp:             result.data.no_hp           || null,
      unit_kerja:        result.data.unit_kerja      || null,
      jabatan:           result.data.jabatan         || null,
      pangkat_golongan:  result.data.pangkat_golongan|| null,
      tanggal_keluar:    result.data.tanggal_keluar  || null,
      status_keanggotaan:'aktif',
      user_id:           null
    });

    return anggota;
  }

  // =========================================================================
  // TAMBAH HISTORI MANUAL — Setelah anggota lama dibuat
  // =========================================================================

  /**
   * Tambah histori simpanan secara manual
   */
  async tambahSimpananHistoris(anggotaId, data) {
    const anggota = await Anggota.findByPk(anggotaId);
    if (!anggota) throw new Error('NOT_FOUND: Anggota tidak ditemukan.');

    const validNipNik = new Set([anggota.nip_nik]);
    const pokokMap    = new Map();
    const wajibSet    = new Set();

    // Cek apakah sudah ada POKOK untuk anggota ini
    const existingPokok = await Simpanan.findOne({ where: { anggota_id: anggotaId, jenis: 'pokok' } });
    if (existingPokok && (data.jenis || '').toLowerCase() === 'pokok') {
      throw new Error('VALIDATION_ERROR: Anggota sudah memiliki Simpanan Pokok.');
    }
    if (existingPokok) pokokMap.set(anggota.nip_nik, 1);

    // Cek duplikat wajib+periode
    if ((data.jenis || '').toLowerCase() === 'wajib' && data.periode) {
      const existingWajib = await Simpanan.findOne({
        where: { anggota_id: anggotaId, jenis: 'wajib', periode: data.periode }
      });
      if (existingWajib) {
        throw new Error(`VALIDATION_ERROR: Simpanan Wajib periode "${data.periode}" sudah ada untuk anggota ini.`);
      }
    }

    const result = validateSimpananRow(
      { nip_nik: anggota.nip_nik, ...data },
      validNipNik, pokokMap, wajibSet, 1, 'manual'
    );

    if (result.errors.length > 0) {
      const messages = result.errors.map(e => e.message);
      throw new Error(`VALIDATION_ERROR: ${messages.join('; ')}`);
    }

    const simpanan = await Simpanan.create({
      anggota_id:         anggotaId,
      jenis:              result.data.jenis,
      jumlah:             result.data.nominal,
      periode:            result.data.jenis === 'pokok' ? null : result.data.periode,
      due_date:           result.data.due_date        || null,
      status:             result.data.status          || 'belum_bayar',
      tanggal_pembayaran: result.data.tanggal_bayar   || null,
      keterangan:         result.data.keterangan      || null
    });

    return { simpanan, warnings: result.warnings };
  }

  /**
   * Tambah histori pinjaman secara manual
   */
  async tambahPinjamanHistoris(anggotaId, data) {
    const anggota = await Anggota.findByPk(anggotaId);
    if (!anggota) throw new Error('NOT_FOUND: Anggota tidak ditemukan.');

    // Cek duplikat nomor_pinjaman di DB
    if (data.nomor_pinjaman) {
      const existing = await Pinjaman.findOne({ where: { nomor_pinjaman: data.nomor_pinjaman } });
      if (existing) throw new Error(`CONFLICT: Nomor Pinjaman "${data.nomor_pinjaman}" sudah terdaftar.`);
    }

    const validNipNik       = new Set([anggota.nip_nik]);
    const seenNomor         = new Set();
    const existingNomor     = new Set();

    const result = validatePinjamanRow(
      { nip_nik: anggota.nip_nik, ...data },
      validNipNik, seenNomor, existingNomor, 1, 'manual'
    );

    if (result.errors.length > 0) {
      const messages = result.errors.map(e => e.message);
      throw new Error(`VALIDATION_ERROR: ${messages.join('; ')}`);
    }

    // Resolve pinjaman_sebelumnya
    let pinjaman_sebelumnya_id = null;
    if (result.data.pinjaman_sebelumnya) {
      const prev = await Pinjaman.findOne({ where: { nomor_pinjaman: result.data.pinjaman_sebelumnya } });
      if (!prev) throw new Error(`VALIDATION_ERROR: Pinjaman sebelumnya "${result.data.pinjaman_sebelumnya}" tidak ditemukan.`);
      pinjaman_sebelumnya_id = prev.pinjaman_id;
    }

    const pinjaman = await Pinjaman.create({
      anggota_id:           anggotaId,
      nomor_pinjaman:       result.data.nomor_pinjaman,
      jenis_pinjaman:       result.data.jenis_pinjaman,
      jumlah_pinjaman:      result.data.jumlah_pinjaman,
      tenor:                result.data.tenor,
      tujuan:               result.data.tujuan,
      status:               result.data.status,
      tanggal_pengajuan:    result.data.tanggal_pengajuan   || null,
      tanggal_persetujuan:  result.data.tanggal_persetujuan || null,
      sisa_pinjaman_lama:   result.data.sisa_pinjaman_lama  || 0,
      dana_risiko:          result.data.dana_risiko          || 0,
      jumlah_ditransfer:    result.data.jumlah_ditransfer    || null,
      pinjaman_sebelumnya_id
    });

    return { pinjaman, warnings: result.warnings };
  }

  /**
   * Tambah histori angsuran secara manual
   */
  async tambahAngsuranHistoris(anggotaId, pinjamanId, data) {
    const anggota = await Anggota.findByPk(anggotaId);
    if (!anggota) throw new Error('NOT_FOUND: Anggota tidak ditemukan.');

    const pinjaman = await Pinjaman.findOne({ where: { pinjaman_id: pinjamanId, anggota_id: anggotaId } });
    if (!pinjaman) throw new Error('NOT_FOUND: Pinjaman tidak ditemukan atau bukan milik anggota ini.');

    // Cek duplikat angsuran_ke
    if (data.angsuran_ke) {
      const existingAngsuran = await Angsuran.findOne({
        where: { pinjaman_id: pinjamanId, angsuran_ke: data.angsuran_ke }
      });
      if (existingAngsuran) {
        throw new Error(`CONFLICT: Angsuran ke-${data.angsuran_ke} untuk pinjaman ini sudah ada.`);
      }
    }

    const validNomor = new Set([pinjaman.nomor_pinjaman]);
    const tenorMap   = new Map([[pinjaman.nomor_pinjaman, pinjaman.tenor]]);
    const seenKe     = new Map();

    const result = validateAngsuranRow(
      { nomor_pinjaman: pinjaman.nomor_pinjaman, ...data },
      validNomor, tenorMap, seenKe, 1, 'manual'
    );

    if (result.errors.length > 0) {
      const messages = result.errors.map(e => e.message);
      throw new Error(`VALIDATION_ERROR: ${messages.join('; ')}`);
    }

    const angsuran = await Angsuran.create({
      pinjaman_id:       pinjamanId,
      anggota_id:        anggotaId,
      angsuran_ke:       result.data.angsuran_ke,
      jumlah_pokok:      result.data.jumlah_pokok,
      jumlah_jasa:       result.data.jumlah_jasa,
      total_angsuran:    result.data.total_angsuran,
      jumlah_dibayar:    result.data.jumlah_dibayar || 0,
      jatuh_tempo:       result.data.jatuh_tempo     || null,
      tanggal_bayar:     result.data.tanggal_bayar   || null,
      status:            result.data.status          || 'belum_bayar',
      denda:             result.data.denda           || 0,
      metode_pembayaran: data.metode_pembayaran || (result.data.status === 'lunas' ? 'potongan_gaji' : null),
      keterangan:        result.data.keterangan      || null
    });

    return { angsuran, warnings: result.warnings };
  }

  /**
   * Tambah histori pencairan secara manual
   */
  async tambahPencairanHistoris(anggotaId, pinjamanId, data) {
    const pinjaman = await Pinjaman.findOne({ where: { pinjaman_id: pinjamanId, anggota_id: anggotaId } });
    if (!pinjaman) throw new Error('NOT_FOUND: Pinjaman tidak ditemukan atau bukan milik anggota ini.');

    // Cek apakah sudah ada pencairan untuk pinjaman ini
    const existingPencairan = await Pencairan.findOne({ where: { pinjaman_id: pinjamanId } });
    if (existingPencairan) throw new Error('CONFLICT: Sudah ada histori pencairan untuk pinjaman ini.');

    const validNomor = new Set([pinjaman.nomor_pinjaman]);
    const seenSet    = new Set();

    const result = validatePencairanRow(
      { nomor_pinjaman: pinjaman.nomor_pinjaman, ...data },
      validNomor, seenSet, 1, 'manual'
    );

    if (result.errors.length > 0) {
      const messages = result.errors.map(e => e.message);
      throw new Error(`VALIDATION_ERROR: ${messages.join('; ')}`);
    }

    const pencairan = await Pencairan.create({
      pinjaman_id:        pinjamanId,
      tanggal_pencairan:  result.data.tanggal_pencairan  || null,
      jumlah_pencairan:   result.data.jumlah_pencairan,
      bank_tujuan:        result.data.bank_tujuan         || null,
      no_rekening_tujuan: result.data.no_rekening_tujuan  || null,
      status:             result.data.status              || 'dicairkan',
      keterangan:         result.data.keterangan          || null
    });

    return { pencairan, warnings: result.warnings };
  }

  // =========================================================================
  // PRIVATE HELPERS
  // =========================================================================

  /**
   * Load set data existing dari database untuk cross-validation
   */
  async _loadDbSets() {
    const [anggotaRows, pinjamanRows] = await Promise.all([
      Anggota.findAll({ attributes: ['nip_nik', 'no_anggota'] }),
      Pinjaman.findAll({ attributes: ['nomor_pinjaman'] })
    ]);

    return {
      existingNipNik:        new Set(anggotaRows.map(a => a.nip_nik)),
      existingNoAnggota:     new Set(anggotaRows.map(a => a.no_anggota).filter(Boolean)),
      existingNomorPinjaman: new Set(pinjamanRows.map(p => p.nomor_pinjaman).filter(Boolean))
    };
  }

  async _findAnggotaIdByNipNik(nipNik, transaction) {
    const anggota = await Anggota.findOne({ where: { nip_nik: nipNik }, attributes: ['anggota_id'], transaction });
    return anggota ? anggota.anggota_id : null;
  }

  async _findPinjamanIdByNomor(nomorPinjaman, transaction) {
    const pinjaman = await Pinjaman.findOne({ where: { nomor_pinjaman: nomorPinjaman }, attributes: ['pinjaman_id'], transaction });
    return pinjaman ? pinjaman.pinjaman_id : null;
  }
}

module.exports = new MigrasiService();
