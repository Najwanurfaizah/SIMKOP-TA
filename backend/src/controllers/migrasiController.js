const BaseController = require('./BaseController');
const { sequelize, Anggota, Simpanan, Pinjaman, Angsuran, Pencairan } = require('../models');
const { parseFileAnggota, parseFileSimpanan, parseFilePinjaman } = require('../utils/excelParser');
const defaultExcelTemplate = require('../utils/excelTemplate');
const {
  validateAllData,
  validateAnggotaRow,
  validateSimpananRow,
  validatePinjamanRow,
  validateAngsuranRow,
  validatePencairanRow
} = require('../validators/migrasiValidator');
const defaultActivityLogHelper = require('../helpers/activityLogHelper');

class MigrasiController extends BaseController {
  #excelTemplate;
  #activityLogHelper;

  constructor({
    excelTemplate = defaultExcelTemplate,
    activityLogHelper = defaultActivityLogHelper
  } = {}) {
    super();
    this.#excelTemplate = excelTemplate;
    this.#activityLogHelper = activityLogHelper;

    const methods = [
      'tambahAnggotaLama', 'downloadTemplateExcel', 'validateImportExcel', 'confirmImportExcel',
      'tambahSimpananHistoris', 'tambahPinjamanHistoris', 'tambahAngsuranHistoris', 'tambahPencairanHistoris'
    ];
    methods.forEach((m) => {
      this[m] = this[m].bind(this);
    });
  }

  #getFileBuffer(fileOrArray) {
    if (!fileOrArray) return null;
    if (Array.isArray(fileOrArray)) return fileOrArray[0]?.buffer || null;
    return fileOrArray.buffer || null;
  }

  async #loadDbSets() {
    const [anggotaRows, pinjamanRows] = await Promise.all([
      Anggota.findAll({ attributes: ['nip_nik', 'no_anggota'] }),
      Pinjaman.findAll({ attributes: ['nomor_pinjaman'] })
    ]);
    return {
      existingNipNik: new Set(anggotaRows.map(a => a.nip_nik)),
      existingNoAnggota: new Set(anggotaRows.map(a => a.no_anggota).filter(Boolean)),
      existingNomorPinjaman: new Set(pinjamanRows.map(p => p.nomor_pinjaman).filter(Boolean))
    };
  }

  async #findAnggotaIdByNipNik(nipNik, transaction) {
    const anggota = await Anggota.findOne({ where: { nip_nik: nipNik }, attributes: ['anggota_id'], transaction });
    return anggota ? anggota.anggota_id : null;
  }

  async #findPinjamanIdByNomor(nomorPinjaman, transaction) {
    const pinjaman = await Pinjaman.findOne({ where: { nomor_pinjaman: nomorPinjaman }, attributes: ['pinjaman_id'], transaction });
    return pinjaman ? pinjaman.pinjaman_id : null;
  }

  async #validateImportFiles(files) {
    const errors = [];
    const warnings = [];

    const bufAnggota = this.#getFileBuffer(files?.anggota);
    const bufSimpanan = this.#getFileBuffer(files?.simpanan);
    const bufPinjaman = this.#getFileBuffer(files?.pinjaman);

    if (!bufAnggota) errors.push({ type: 'ERROR', file: '01_data_anggota.xlsx', message: 'File 01_data_anggota.xlsx wajib diupload.' });
    if (!bufSimpanan) errors.push({ type: 'ERROR', file: '02_histori_simpanan.xlsx', message: 'File 02_histori_simpanan.xlsx wajib diupload.' });
    if (!bufPinjaman) errors.push({ type: 'ERROR', file: '03_histori_pinjaman.xlsx', message: 'File 03_histori_pinjaman.xlsx wajib diupload.' });

    if (errors.length > 0) return { errors, warnings, validData: null, summary: null };

    let dataAnggota = [];
    let dataSimpanan = [];
    let dataPinjaman = [];
    let dataAngsuran = [];
    let dataPencairan = [];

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
      dataPinjaman = parsed.pinjaman;
      dataAngsuran = parsed.angsuran;
      dataPencairan = parsed.pencairan;
    } catch (e) {
      errors.push({ type: 'ERROR', file: '03_histori_pinjaman.xlsx', message: `Gagal membaca file: ${e.message}` });
    }

    if (errors.length > 0) return { errors, warnings, validData: null, summary: null };

    const dbSets = await this.#loadDbSets();
    const result = validateAllData(dataAnggota, dataSimpanan, dataPinjaman, dataAngsuran, dataPencairan, dbSets);

    return {
      errors: [...errors, ...result.errors],
      warnings: [...warnings, ...result.warnings],
      validData: result.validData,
      summary: result.summary,
      preview: {
        anggota: result.validData.anggota.slice(0, 5),
        simpanan: result.validData.simpanan.slice(0, 5),
        pinjaman: result.validData.pinjaman.slice(0, 5),
        angsuran: result.validData.angsuran.slice(0, 5),
        pencairan: result.validData.pencairan.slice(0, 5)
      }
    };
  }

  async tambahAnggotaLama(req, res) {
    try {
      const {
        nip_nik, no_anggota, nama_lengkap, status_kepegawaian, tanggal_bergabung,
        tempat_lahir, tanggal_lahir, alamat, no_hp, unit_kerja, jabatan, pangkat_golongan, tanggal_keluar
      } = req.body;

      const result = validateAnggotaRow(
        {
          nip_nik, no_anggota, nama_lengkap, status_kepegawaian, tanggal_bergabung,
          tempat_lahir, tanggal_lahir, alamat, no_hp, unit_kerja, jabatan, pangkat_golongan, tanggal_keluar
        },
        new Set(), new Set(), new Set(), new Set(), 1, 'manual'
      );

      if (result.errors.length > 0) {
        throw new Error(`VALIDATION_ERROR: ${result.errors.map(e => e.message).join('; ')}`);
      }

      const existingNik = await Anggota.findOne({ where: { nip_nik: result.data.nip_nik } });
      if (existingNik) throw new Error(`CONFLICT: NIP/NIK "${result.data.nip_nik}" sudah terdaftar.`);

      const existingNo = await Anggota.findOne({ where: { no_anggota: result.data.no_anggota } });
      if (existingNo) throw new Error(`CONFLICT: Nomor Anggota "${result.data.no_anggota}" sudah terdaftar.`);

      const anggota = await Anggota.create({
        nip_nik: result.data.nip_nik,
        no_anggota: result.data.no_anggota,
        nama_lengkap: result.data.nama_lengkap,
        status_kepegawaian: result.data.status_kepegawaian,
        tanggal_bergabung: result.data.tanggal_bergabung,
        tanggal_daftar: result.data.tanggal_bergabung,
        tempat_lahir: result.data.tempat_lahir || null,
        tanggal_lahir: result.data.tanggal_lahir || null,
        alamat: result.data.alamat || null,
        no_hp: result.data.no_hp || null,
        unit_kerja: result.data.unit_kerja || null,
        jabatan: result.data.jabatan || null,
        pangkat_golongan: result.data.pangkat_golongan || null,
        tanggal_keluar: result.data.tanggal_keluar || null,
        status_keanggotaan: 'aktif',
        user_id: null
      });

      await this.#activityLogHelper.logActivity({
        req,
        activityType: 'MIGRASI_TAMBAH_ANGGOTA_LAMA',
        description: `Bendahara menambahkan anggota lama ${anggota.nama_lengkap} (No. Anggota: ${anggota.no_anggota || '-'})`,
        referenceType: 'anggota',
        referenceId: anggota.anggota_id
      });

      return this._sendSuccess(res, { message: 'Anggota lama berhasil ditambahkan.', anggota }, 201);
    } catch (error) {
      console.error('Tambah anggota lama error:', error);
      return this._sendError(res, error, 'Terjadi kesalahan server saat menambahkan anggota lama.');
    }
  }

  async downloadTemplateExcel(req, res) {
    try {
      const { type } = req.params;
      let buffer;
      let filename;

      if (type === 'anggota') {
        buffer = this.#excelTemplate.generateTemplateAnggota();
        filename = '01_data_anggota_TEMPLATE.xlsx';
      } else if (type === 'simpanan') {
        buffer = this.#excelTemplate.generateTemplateSimpanan();
        filename = '02_histori_simpanan_TEMPLATE.xlsx';
      } else if (type === 'pinjaman') {
        buffer = this.#excelTemplate.generateTemplatePinjaman();
        filename = '03_histori_pinjaman_TEMPLATE.xlsx';
      } else {
        return this._sendSuccess(res, { message: 'Tipe template tidak valid. Pilihan: anggota, simpanan, pinjaman.' }, 400);
      }

      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      return res.send(buffer);
    } catch (error) {
      console.error('Download template error:', error);
      return res.status(500).json({ message: 'Gagal membuat file template Excel.', error: error.message });
    }
  }

  async validateImportExcel(req, res) {
    try {
      if (!req.files || (!req.files.anggota && !req.files.simpanan && !req.files.pinjaman)) {
        return this._sendSuccess(res, { message: 'Minimal satu file Excel harus diupload.' }, 400);
      }

      const result = await this.#validateImportFiles(req.files);
      return this._sendSuccess(res, {
        errors: result.errors,
        warnings: result.warnings,
        summary: result.summary,
        preview: result.preview,
        validData: result.errors.length === 0 ? result.validData : null,
        canConfirm: result.errors.length === 0
      });
    } catch (error) {
      console.error('Validate import error:', error);
      return res.status(500).json({ message: 'Terjadi kesalahan saat memvalidasi file Excel.', error: error.message });
    }
  }

  async confirmImportExcel(req, res) {
    try {
      if (!req.files || (!req.files.anggota && !req.files.simpanan && !req.files.pinjaman)) {
        return this._sendSuccess(res, {
          message: 'File Excel (01_data_anggota, 02_histori_simpanan, 03_histori_pinjaman) wajib diupload saat konfirmasi.'
        }, 400);
      }

      const validationResult = await this.#validateImportFiles(req.files);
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
      let counts;

      try {
        counts = { anggota: 0, simpanan: 0, pinjaman: 0, angsuran: 0, pencairan: 0 };

        const nipNikToAnggotaId = new Map();
        for (const row of anggotaData) {
          const anggota = await Anggota.create({
            nip_nik: row.nip_nik,
            no_anggota: row.no_anggota,
            nama_lengkap: row.nama_lengkap,
            status_kepegawaian: row.status_kepegawaian,
            tanggal_bergabung: row.tanggal_bergabung,
            tanggal_daftar: row.tanggal_bergabung,
            tempat_lahir: row.tempat_lahir || null,
            tanggal_lahir: row.tanggal_lahir || null,
            alamat: row.alamat || null,
            no_hp: row.no_hp || null,
            unit_kerja: row.unit_kerja || null,
            jabatan: row.jabatan || null,
            pangkat_golongan: row.pangkat_golongan || null,
            tanggal_keluar: row.tanggal_keluar || null,
            status_keanggotaan: 'aktif',
            user_id: null
          }, { transaction: t });

          nipNikToAnggotaId.set(row.nip_nik, anggota.anggota_id);
          counts.anggota++;
        }

        for (const row of simpananData) {
          const anggota_id = nipNikToAnggotaId.get(row.nip_nik) || await this.#findAnggotaIdByNipNik(row.nip_nik, t);
          if (!anggota_id) continue;

          await Simpanan.create({
            anggota_id,
            jenis: row.jenis,
            jumlah: row.nominal,
            periode: row.jenis === 'pokok' ? null : row.periode,
            due_date: row.due_date || null,
            status: row.status || 'belum_bayar',
            tanggal_pembayaran: row.tanggal_bayar || null,
            keterangan: row.keterangan || null
          }, { transaction: t });
          counts.simpanan++;
        }

        const nomorPinjamanToId = new Map();
        for (const row of pinjamanData) {
          const anggota_id = nipNikToAnggotaId.get(row.nip_nik) || await this.#findAnggotaIdByNipNik(row.nip_nik, t);
          if (!anggota_id) continue;

          const pinjaman = await Pinjaman.create({
            anggota_id,
            nomor_pinjaman: row.nomor_pinjaman,
            jenis_pinjaman: row.jenis_pinjaman,
            jumlah_pinjaman: row.jumlah_pinjaman,
            tenor: row.tenor,
            tujuan: row.tujuan,
            status: row.status,
            tanggal_pengajuan: row.tanggal_pengajuan || null,
            tanggal_persetujuan: row.tanggal_persetujuan || null,
            sisa_pinjaman_lama: row.sisa_pinjaman_lama || 0,
            dana_risiko: row.dana_risiko || 0,
            jumlah_ditransfer: row.jumlah_ditransfer || null,
            pinjaman_sebelumnya_id: null
          }, { transaction: t });

          nomorPinjamanToId.set(row.nomor_pinjaman, pinjaman.pinjaman_id);
          counts.pinjaman++;
        }

        for (const row of pinjamanData) {
          if (row.jenis_pinjaman === 'perpanjangan' && row.pinjaman_sebelumnya) {
            const pinjamanId = nomorPinjamanToId.get(row.nomor_pinjaman);
            const sebelumnyaId = nomorPinjamanToId.get(row.pinjaman_sebelumnya)
              || await this.#findPinjamanIdByNomor(row.pinjaman_sebelumnya, t);
            if (pinjamanId && sebelumnyaId) {
              await Pinjaman.update(
                { pinjaman_sebelumnya_id: sebelumnyaId },
                { where: { pinjaman_id: pinjamanId }, transaction: t }
              );
            }
          }
        }

        for (const row of pencairanData) {
          const pinjaman_id = nomorPinjamanToId.get(row.nomor_pinjaman)
            || await this.#findPinjamanIdByNomor(row.nomor_pinjaman, t);
          if (!pinjaman_id) continue;

          await Pencairan.create({
            pinjaman_id,
            tanggal_pencairan: row.tanggal_pencairan || null,
            jumlah_pencairan: row.jumlah_pencairan,
            bank_tujuan: row.bank_tujuan || null,
            no_rekening_tujuan: row.no_rekening_tujuan || null,
            status: row.status || 'dicairkan',
            keterangan: row.keterangan || null
          }, { transaction: t });
          counts.pencairan++;
        }

        for (const row of angsuranData) {
          const pinjaman_id = nomorPinjamanToId.get(row.nomor_pinjaman)
            || await this.#findPinjamanIdByNomor(row.nomor_pinjaman, t);
          if (!pinjaman_id) continue;

          const pinjaman = await Pinjaman.findByPk(pinjaman_id, { attributes: ['anggota_id'], transaction: t });
          if (!pinjaman) continue;

          await Angsuran.create({
            pinjaman_id,
            anggota_id: pinjaman.anggota_id,
            angsuran_ke: row.angsuran_ke,
            jumlah_pokok: row.jumlah_pokok,
            jumlah_jasa: row.jumlah_jasa,
            total_angsuran: row.total_angsuran,
            jumlah_dibayar: row.jumlah_dibayar || 0,
            jatuh_tempo: row.jatuh_tempo || null,
            tanggal_bayar: row.tanggal_bayar || null,
            status: row.status || 'belum_bayar',
            denda: row.denda || 0,
            metode_pembayaran: row.metode_pembayaran || (row.status === 'lunas' ? 'potongan_gaji' : null),
            keterangan: row.keterangan || null
          }, { transaction: t });
          counts.angsuran++;
        }

        await t.commit();
      } catch (txErr) {
        if (!t.finished) await t.rollback();
        throw txErr;
      }

      await this.#activityLogHelper.logActivity({
        req,
        activityType: 'MIGRASI_IMPORT_EXCEL',
        description: `Bendahara menyelesaikan import Excel migrasi (${JSON.stringify(counts)})`,
        referenceType: 'migrasi',
        referenceId: null
      });

      return this._sendSuccess(res, { message: 'Import berhasil diselesaikan.', imported: counts });
    } catch (error) {
      console.error('Confirm import error:', error);
      if (error.message?.startsWith('VALIDATION_FAILED:')) {
        return res.status(400).json({ message: 'Data tidak lolos validasi saat konfirmasi.', error: error.message });
      }
      return res.status(500).json({ message: 'Terjadi kesalahan saat menyimpan data. Import dibatalkan (rollback).', error: error.message });
    }
  }

  async tambahSimpananHistoris(req, res) {
    try {
      const anggotaId = req.params.id;
      const data = req.body;
      const anggota = await Anggota.findByPk(anggotaId);
      if (!anggota) throw new Error('NOT_FOUND: Anggota tidak ditemukan.');

      const pokokMap = new Map();
      const existingPokok = await Simpanan.findOne({ where: { anggota_id: anggotaId, jenis: 'pokok' } });
      if (existingPokok && (data.jenis || '').toLowerCase() === 'pokok') {
        throw new Error('VALIDATION_ERROR: Anggota sudah memiliki Simpanan Pokok.');
      }
      if (existingPokok) pokokMap.set(anggota.nip_nik, 1);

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
        new Set([anggota.nip_nik]), pokokMap, new Set(), 1, 'manual'
      );
      if (result.errors.length > 0) {
        throw new Error(`VALIDATION_ERROR: ${result.errors.map(e => e.message).join('; ')}`);
      }

      const simpanan = await Simpanan.create({
        anggota_id: anggotaId,
        jenis: result.data.jenis,
        jumlah: result.data.nominal,
        periode: result.data.jenis === 'pokok' ? null : result.data.periode,
        due_date: result.data.due_date || null,
        status: result.data.status || 'belum_bayar',
        tanggal_pembayaran: result.data.tanggal_bayar || null,
        keterangan: result.data.keterangan || null
      });

      await this.#activityLogHelper.logActivity({
        req,
        activityType: 'HISTORI_SIMPANAN_TAMBAH',
        description: `Bendahara menambah histori simpanan untuk anggota ID #${anggotaId} (nominal: ${data.jumlah || '-'})`,
        referenceType: 'simpanan',
        referenceId: simpanan.simpanan_id || null
      });

      return this._sendSuccess(res, {
        message: 'Histori simpanan berhasil ditambahkan.',
        simpanan,
        warnings: result.warnings
      }, 201);
    } catch (error) {
      console.error('Tambah simpanan historis error:', error);
      return this._sendError(res, error);
    }
  }

  async tambahPinjamanHistoris(req, res) {
    try {
      const anggotaId = req.params.id;
      const data = req.body;
      const anggota = await Anggota.findByPk(anggotaId);
      if (!anggota) throw new Error('NOT_FOUND: Anggota tidak ditemukan.');

      if (data.nomor_pinjaman) {
        const existing = await Pinjaman.findOne({ where: { nomor_pinjaman: data.nomor_pinjaman } });
        if (existing) throw new Error(`CONFLICT: Nomor Pinjaman "${data.nomor_pinjaman}" sudah terdaftar.`);
      }

      const result = validatePinjamanRow(
        { nip_nik: anggota.nip_nik, ...data },
        new Set([anggota.nip_nik]), new Set(), new Set(), 1, 'manual'
      );
      if (result.errors.length > 0) {
        throw new Error(`VALIDATION_ERROR: ${result.errors.map(e => e.message).join('; ')}`);
      }

      let pinjaman_sebelumnya_id = null;
      if (result.data.pinjaman_sebelumnya) {
        const prev = await Pinjaman.findOne({ where: { nomor_pinjaman: result.data.pinjaman_sebelumnya } });
        if (!prev) throw new Error(`VALIDATION_ERROR: Pinjaman sebelumnya "${result.data.pinjaman_sebelumnya}" tidak ditemukan.`);
        pinjaman_sebelumnya_id = prev.pinjaman_id;
      }

      const pinjaman = await Pinjaman.create({
        anggota_id: anggotaId,
        nomor_pinjaman: result.data.nomor_pinjaman,
        jenis_pinjaman: result.data.jenis_pinjaman,
        jumlah_pinjaman: result.data.jumlah_pinjaman,
        tenor: result.data.tenor,
        tujuan: result.data.tujuan,
        status: result.data.status,
        tanggal_pengajuan: result.data.tanggal_pengajuan || null,
        tanggal_persetujuan: result.data.tanggal_persetujuan || null,
        sisa_pinjaman_lama: result.data.sisa_pinjaman_lama || 0,
        dana_risiko: result.data.dana_risiko || 0,
        jumlah_ditransfer: result.data.jumlah_ditransfer || null,
        pinjaman_sebelumnya_id
      });

      await this.#activityLogHelper.logActivity({
        req,
        activityType: 'HISTORI_PINJAMAN_TAMBAH',
        description: `Bendahara menambah histori pinjaman untuk anggota ID #${anggotaId} (nominal: ${data.jumlah_pinjaman || '-'})`,
        referenceType: 'pinjaman',
        referenceId: pinjaman.pinjaman_id || null
      });

      return this._sendSuccess(res, {
        message: 'Histori pinjaman berhasil ditambahkan.',
        pinjaman,
        warnings: result.warnings
      }, 201);
    } catch (error) {
      console.error('Tambah pinjaman historis error:', error);
      return this._sendError(res, error);
    }
  }

  async tambahAngsuranHistoris(req, res) {
    try {
      const anggotaId = req.params.id;
      const pinjamanId = req.params.pinjamanId || req.body.pinjaman_id;
      if (!pinjamanId) return this._sendSuccess(res, { message: 'pinjaman_id wajib disertakan.' }, 400);

      const data = req.body;
      const anggota = await Anggota.findByPk(anggotaId);
      if (!anggota) throw new Error('NOT_FOUND: Anggota tidak ditemukan.');

      const pinjaman = await Pinjaman.findOne({ where: { pinjaman_id: pinjamanId, anggota_id: anggotaId } });
      if (!pinjaman) throw new Error('NOT_FOUND: Pinjaman tidak ditemukan atau bukan milik anggota ini.');

      if (data.angsuran_ke) {
        const existingAngsuran = await Angsuran.findOne({
          where: { pinjaman_id: pinjamanId, angsuran_ke: data.angsuran_ke }
        });
        if (existingAngsuran) {
          throw new Error(`CONFLICT: Angsuran ke-${data.angsuran_ke} untuk pinjaman ini sudah ada.`);
        }
      }

      const result = validateAngsuranRow(
        { nomor_pinjaman: pinjaman.nomor_pinjaman, ...data },
        new Set([pinjaman.nomor_pinjaman]),
        new Map([[pinjaman.nomor_pinjaman, pinjaman.tenor]]),
        new Map(), 1, 'manual'
      );
      if (result.errors.length > 0) {
        throw new Error(`VALIDATION_ERROR: ${result.errors.map(e => e.message).join('; ')}`);
      }

      const angsuran = await Angsuran.create({
        pinjaman_id: pinjamanId,
        anggota_id: anggotaId,
        angsuran_ke: result.data.angsuran_ke,
        jumlah_pokok: result.data.jumlah_pokok,
        jumlah_jasa: result.data.jumlah_jasa,
        total_angsuran: result.data.total_angsuran,
        jumlah_dibayar: result.data.jumlah_dibayar || 0,
        jatuh_tempo: result.data.jatuh_tempo || null,
        tanggal_bayar: result.data.tanggal_bayar || null,
        status: result.data.status || 'belum_bayar',
        denda: result.data.denda || 0,
        metode_pembayaran: data.metode_pembayaran || (result.data.status === 'lunas' ? 'potongan_gaji' : null),
        keterangan: result.data.keterangan || null
      });

      await this.#activityLogHelper.logActivity({
        req,
        activityType: 'HISTORI_ANGSURAN_TAMBAH',
        description: `Bendahara menambah histori angsuran untuk pinjaman ID #${pinjamanId} (anggota ID #${anggotaId})`,
        referenceType: 'angsuran',
        referenceId: angsuran.angsuran_id || null
      });

      return this._sendSuccess(res, {
        message: 'Histori angsuran berhasil ditambahkan.',
        angsuran,
        warnings: result.warnings
      }, 201);
    } catch (error) {
      console.error('Tambah angsuran historis error:', error);
      return this._sendError(res, error);
    }
  }

  async tambahPencairanHistoris(req, res) {
    try {
      const anggotaId = req.params.id;
      const pinjamanId = req.params.pinjamanId || req.body.pinjaman_id;
      if (!pinjamanId) return this._sendSuccess(res, { message: 'pinjaman_id wajib disertakan.' }, 400);

      const data = req.body;
      const pinjaman = await Pinjaman.findOne({ where: { pinjaman_id: pinjamanId, anggota_id: anggotaId } });
      if (!pinjaman) throw new Error('NOT_FOUND: Pinjaman tidak ditemukan atau bukan milik anggota ini.');

      const existingPencairan = await Pencairan.findOne({ where: { pinjaman_id: pinjamanId } });
      if (existingPencairan) throw new Error('CONFLICT: Sudah ada histori pencairan untuk pinjaman ini.');

      const result = validatePencairanRow(
        { nomor_pinjaman: pinjaman.nomor_pinjaman, ...data },
        new Set([pinjaman.nomor_pinjaman]), new Set(), 1, 'manual'
      );
      if (result.errors.length > 0) {
        throw new Error(`VALIDATION_ERROR: ${result.errors.map(e => e.message).join('; ')}`);
      }

      const pencairan = await Pencairan.create({
        pinjaman_id: pinjamanId,
        tanggal_pencairan: result.data.tanggal_pencairan || null,
        jumlah_pencairan: result.data.jumlah_pencairan,
        bank_tujuan: result.data.bank_tujuan || null,
        no_rekening_tujuan: result.data.no_rekening_tujuan || null,
        status: result.data.status || 'dicairkan',
        keterangan: result.data.keterangan || null
      });

      await this.#activityLogHelper.logActivity({
        req,
        activityType: 'HISTORI_PENCAIRAN_TAMBAH',
        description: `Bendahara menambah histori pencairan untuk pinjaman ID #${pinjamanId} (anggota ID #${anggotaId})`,
        referenceType: 'pencairan',
        referenceId: pencairan.pencairan_id || null
      });

      return this._sendSuccess(res, {
        message: 'Histori pencairan berhasil ditambahkan.',
        pencairan,
        warnings: result.warnings
      }, 201);
    } catch (error) {
      console.error('Tambah pencairan historis error:', error);
      return this._sendError(res, error);
    }
  }
}

const migrasiController = new MigrasiController();
migrasiController.MigrasiController = MigrasiController;

module.exports = migrasiController;
