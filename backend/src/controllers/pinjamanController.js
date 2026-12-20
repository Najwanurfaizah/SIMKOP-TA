const { Op } = require('sequelize');
const BaseController = require('./BaseController');
const { Pinjaman, Anggota, Angsuran, User, Notifikasi, SystemSettings, Pencairan, Simpanan, sequelize } = require('../models');
const defaultEmailAdapter = require('../adapters/emailAdapter');
const defaultActivityLogHelper = require('../helpers/activityLogHelper');

class PinjamanController extends BaseController {
  #emailAdapter;
  #activityLogHelper;

  constructor({
    emailAdapter = defaultEmailAdapter,
    activityLogHelper = defaultActivityLogHelper
  } = {}) {
    super();
    this.#emailAdapter = emailAdapter;
    this.#activityLogHelper = activityLogHelper;

    const methods = [
      'ajukanPinjaman', 'getPinjaman', 'getDetail', 'getPreviewPencairan',
      'getDaftarPinjaman', 'reviewPinjaman', 'approvePinjaman', 'rejectPinjaman',
      'cairkanPinjaman', 'getPinjamanMenunggu', 'batalkanPinjaman',
      'pelunasanDipercepat', 'getRiwayatApproval'
    ];
    methods.forEach((m) => {
      this[m] = this[m].bind(this);
    });
  }

  async #hitungKalkulasiPerpanjanganAktual(pinjaman, transaction = null) {
    const jumlahPinjamanBaru = Math.round(parseFloat(pinjaman.jumlah_pinjaman || 0) * 100) / 100;
    const queryOpts = transaction ? { transaction } : {};

    const unpaidOldAngsuran = await Angsuran.findAll({
      where: {
        pinjaman_id: pinjaman.pinjaman_sebelumnya_id,
        status: { [Op.ne]: 'lunas' }
      },
      ...queryOpts
    });

    const partialOldAngsuran = unpaidOldAngsuran.find(
      (a) => a.status === 'sebagian' || parseFloat(a.jumlah_dibayar || 0) > 0
    );

    let sisaPokokLamaAktual = 0;
    for (const oldA of unpaidOldAngsuran) {
      sisaPokokLamaAktual += parseFloat(oldA.jumlah_pokok || 0);
    }
    sisaPokokLamaAktual = Math.round(sisaPokokLamaAktual * 100) / 100;

    const danaRisikoSetting = await SystemSettings.findOne({
      where: { setting_key: 'dana_risiko_persen' },
      ...queryOpts
    });
    const danaRisikoPersen = danaRisikoSetting ? parseFloat(danaRisikoSetting.setting_value) : 1;
    const danaRisikoAktual = Math.round((jumlahPinjamanBaru * (danaRisikoPersen / 100)) * 100) / 100;
    const jumlahDitransferAktual = Math.round((jumlahPinjamanBaru - sisaPokokLamaAktual - danaRisikoAktual) * 100) / 100;

    const snapshotSisaLama = Math.round(parseFloat(pinjaman.sisa_pinjaman_lama || 0) * 100) / 100;
    const snapshotTransfer = Math.round(parseFloat(pinjaman.jumlah_ditransfer || 0) * 100) / 100;

    return {
      jumlah_pinjaman_baru: jumlahPinjamanBaru,
      sisa_pokok_lama_aktual: sisaPokokLamaAktual,
      dana_risiko_persen: danaRisikoPersen,
      dana_risiko: danaRisikoAktual,
      jumlah_ditransfer_aktual: jumlahDitransferAktual,
      jumlah_angsuran_lama_belum_lunas: unpaidOldAngsuran.length,
      has_partial_angsuran: Boolean(partialOldAngsuran),
      partial_angsuran_ke: partialOldAngsuran ? partialOldAngsuran.angsuran_ke : null,
      snapshot_berubah:
        snapshotSisaLama !== sisaPokokLamaAktual || snapshotTransfer !== jumlahDitransferAktual,
      unpaidOldAngsuran,
      partialOldAngsuran
    };
  }

  #formatPreview(calc) {
    return {
      jumlah_pinjaman_baru: calc.jumlah_pinjaman_baru,
      sisa_pokok_lama_aktual: calc.sisa_pokok_lama_aktual,
      dana_risiko_persen: calc.dana_risiko_persen,
      dana_risiko: calc.dana_risiko,
      jumlah_ditransfer_aktual: calc.jumlah_ditransfer_aktual,
      jumlah_angsuran_lama_belum_lunas: calc.jumlah_angsuran_lama_belum_lunas,
      has_partial_angsuran: calc.has_partial_angsuran,
      partial_angsuran_ke: calc.partial_angsuran_ke,
      snapshot_berubah: calc.snapshot_berubah,
      dihitung_pada: new Date().toISOString()
    };
  }

  #parseTanggalBergabung(rawDate) {
    if (!rawDate) return null;
    if (typeof rawDate === 'string') {
      const dateOnlyMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(rawDate.trim());
      if (dateOnlyMatch) {
        const joinYear = parseInt(dateOnlyMatch[1], 10);
        const joinMonth = parseInt(dateOnlyMatch[2], 10) - 1;
        const joinDay = parseInt(dateOnlyMatch[3], 10);
        const checkDate = new Date(joinYear, joinMonth, joinDay);
        if (
          checkDate.getFullYear() !== joinYear ||
          checkDate.getMonth() !== joinMonth ||
          checkDate.getDate() !== joinDay
        ) {
          return null;
        }
        return { joinYear, joinMonth, joinDay };
      }
    }
    const parsed = new Date(rawDate);
    if (isNaN(parsed.getTime())) return null;
    return {
      joinYear: parsed.getFullYear(),
      joinMonth: parsed.getMonth(),
      joinDay: parsed.getDate()
    };
  }

  // Ajukan pinjaman (Anggota)
  async ajukanPinjaman(req, res) {
    try {
      const { jumlah_pinjaman, tenor, tujuan, persetujuan_pemohon } = req.body;
      const anggota = await Anggota.findOne({ where: { user_id: this._getCurrentUserId(req) } });

      if (!anggota || anggota.status_keanggotaan !== 'aktif') {
        return this._sendSuccess(res, { message: 'Anda bukan anggota aktif.' }, 400);
      }

      if (!persetujuan_pemohon) {
        return this._sendSuccess(res, { message: 'Persetujuan elektronik pemohon wajib dikonfirmasi.' }, 400);
      }

      const nominalPengajuan = parseFloat(jumlah_pinjaman);
      const tenorPengajuan = parseInt(tenor, 10);

      if (isNaN(nominalPengajuan) || nominalPengajuan <= 0) {
        return this._sendSuccess(res, { message: 'Nominal pinjaman tidak valid.' }, 400);
      }

      if (isNaN(tenorPengajuan) || tenorPengajuan <= 0) {
        return this._sendSuccess(res, { message: 'Tenor pinjaman tidak valid.' }, 400);
      }

      // 1. Check membership duration (must be >= 6 months by calendar anniversary)
      const parsedJoin = this.#parseTanggalBergabung(anggota.tanggal_bergabung);
      if (!parsedJoin) {
        return this._sendSuccess(res, { message: 'Data tanggal bergabung tidak valid.' }, 400);
      }

      const totalMonths = parsedJoin.joinYear * 12 + parsedJoin.joinMonth + 6;
      const targetYear = Math.floor(totalMonths / 12);
      const targetMonth = totalMonths % 12;
      const lastDayOfTargetMonth = new Date(targetYear, targetMonth + 1, 0).getDate();
      const targetDay = Math.min(parsedJoin.joinDay, lastDayOfTargetMonth);
      const batasEnamBulan = new Date(targetYear, targetMonth, targetDay);

      const sekarang = new Date();
      const hariIni = new Date(sekarang.getFullYear(), sekarang.getMonth(), sekarang.getDate());

      if (hariIni < batasEnamBulan) {
        return this._sendSuccess(res, { message: 'Anda harus menjadi anggota aktif minimal 6 bulan untuk dapat mengajukan pinjaman.' }, 400);
      }

      // 2. Check if member has at least 6 lunas Simpanan Wajib
      const countSimpananWajib = await Simpanan.count({
        where: {
          anggota_id: anggota.anggota_id,
          jenis: 'wajib',
          status: 'lunas'
        }
      });

      if (countSimpananWajib < 6) {
        return this._sendSuccess(res, {
          message: `Anda baru memiliki ${countSimpananWajib} simpanan wajib yang lunas. Syarat pengajuan pinjaman adalah minimal 6 bulan simpanan.`
        }, 400);
      }

      // 3. Check for in-progress / pending loan applications
      const pendingLoan = await Pinjaman.findOne({
        where: {
          anggota_id: anggota.anggota_id,
          status: { [Op.in]: ['diajukan', 'ditinjau', 'disetujui_ketua'] }
        }
      });

      if (pendingLoan) {
        return this._sendSuccess(res, { message: 'Anda masih memiliki pengajuan pinjaman yang sedang dalam proses verifikasi atau persetujuan.' }, 400);
      }

      // 4. Query active loan and loan history
      const activeLoan = await Pinjaman.findOne({
        where: { anggota_id: anggota.anggota_id, status: 'dicairkan' }
      });

      const completedLoansCount = await Pinjaman.count({
        where: { anggota_id: anggota.anggota_id, status: 'selesai' }
      });

      const isPns = anggota.status_kepegawaian === 'pns';
      const maxPlafondPegawai = isPns ? 40000000 : 20000000;
      const maxTenorPegawai = isPns ? 40 : 30;

      let jenisPinjaman;
      let pinjamanSebelumnyaId = null;
      let sisaPinjamanLama = 0;
      let danaRisiko = 0;
      let jumlahDitransfer = nominalPengajuan;

      // 5. Determine Loan Category & Validation
      if (activeLoan) {
        if (activeLoan.jenis_pinjaman === 'pertama' || completedLoansCount === 0) {
          return this._sendSuccess(res, {
            message: 'Sesuai ketentuan KPRI FT UNAND, pinjaman pertama tidak dapat diperbaharui/diperpanjang sebelum pinjaman lunas.'
          }, 400);
        }

        const countLunas = await Angsuran.count({
          where: { pinjaman_id: activeLoan.pinjaman_id, status: 'lunas' }
        });

        if (countLunas < 3) {
          return this._sendSuccess(res, {
            message: `Perpanjangan pinjaman hanya dapat diajukan apabila sudah melunasi minimal 3 kali angsuran (saat ini baru ${countLunas} kali angsuran lunas).`
          }, 400);
        }

        if (tenorPengajuan > maxTenorPegawai) {
          return this._sendSuccess(res, {
            message: `Tenor maksimal untuk pegawai ${isPns ? 'PNS' : 'Non-PNS'} adalah ${maxTenorPegawai} bulan.`
          }, 400);
        }

        if (nominalPengajuan > maxPlafondPegawai) {
          return this._sendSuccess(res, {
            message: `Jumlah pinjaman maksimal untuk pegawai ${isPns ? 'PNS' : 'Non-PNS'} adalah Rp ${maxPlafondPegawai.toLocaleString('id-ID')}.`
          }, 400);
        }

        jenisPinjaman = 'perpanjangan';
        pinjamanSebelumnyaId = activeLoan.pinjaman_id;

        const unpaidAngsuran = await Angsuran.findAll({
          where: { pinjaman_id: activeLoan.pinjaman_id, status: { [Op.ne]: 'lunas' } }
        });

        const partialAngsuran = unpaidAngsuran.find(
          (a) => a.status === 'sebagian' || parseFloat(a.jumlah_dibayar || 0) > 0
        );
        if (partialAngsuran) {
          return this._sendSuccess(res, {
            message: `Perpanjangan pinjaman tidak dapat diajukan karena angsuran ke-${partialAngsuran.angsuran_ke || ''} pada pinjaman aktif berstatus sebagian. Harap selesaikan atau klarifikasi pembayaran parsial tersebut kepada Bendahara terlebih dahulu.`
          }, 400);
        }

        sisaPinjamanLama = 0;
        unpaidAngsuran.forEach(a => {
          sisaPinjamanLama += parseFloat(a.jumlah_pokok || 0);
        });
        sisaPinjamanLama = Math.round(sisaPinjamanLama * 100) / 100;

        const danaRisikoSetting = await SystemSettings.findOne({ where: { setting_key: 'dana_risiko_persen' } });
        const danaRisikoPersen = danaRisikoSetting ? parseFloat(danaRisikoSetting.setting_value) : 1;
        danaRisiko = Math.round((nominalPengajuan * (danaRisikoPersen / 100)) * 100) / 100;

        jumlahDitransfer = Math.round((nominalPengajuan - sisaPinjamanLama - danaRisiko) * 100) / 100;

        if (jumlahDitransfer <= 0) {
          return this._sendSuccess(res, {
            message: `Jumlah pinjaman baru (Rp ${nominalPengajuan.toLocaleString('id-ID')}) harus lebih besar dari sisa pinjaman lama (Rp ${sisaPinjamanLama.toLocaleString('id-ID')}) ditambah dana risiko (Rp ${danaRisiko.toLocaleString('id-ID')}).`
          }, 400);
        }
      } else if (completedLoansCount === 0) {
        jenisPinjaman = 'pertama';
        if (tenorPengajuan > 10) {
          return this._sendSuccess(res, { message: 'Tenor pinjaman pertama maksimal 10 bulan.' }, 400);
        }
        if (nominalPengajuan > 5000000) {
          return this._sendSuccess(res, { message: 'Jumlah pinjaman pertama maksimal Rp 5.000.000.' }, 400);
        }
      } else if (completedLoansCount === 1) {
        jenisPinjaman = 'berikutnya';
        if (tenorPengajuan > 10) {
          return this._sendSuccess(res, { message: 'Tenor pinjaman kedua maksimal 10 bulan.' }, 400);
        }
        if (nominalPengajuan > 10000000) {
          return this._sendSuccess(res, { message: 'Jumlah pinjaman kedua maksimal Rp 10.000.000.' }, 400);
        }
      } else {
        jenisPinjaman = 'berikutnya';
        if (tenorPengajuan > maxTenorPegawai) {
          return this._sendSuccess(res, {
            message: `Tenor maksimal untuk pegawai ${isPns ? 'PNS' : 'Non-PNS'} adalah ${maxTenorPegawai} bulan.`
          }, 400);
        }
        if (nominalPengajuan > maxPlafondPegawai) {
          return this._sendSuccess(res, {
            message: `Jumlah pinjaman maksimal untuk pegawai ${isPns ? 'PNS' : 'Non-PNS'} adalah Rp ${maxPlafondPegawai.toLocaleString('id-ID')}.`
          }, 400);
        }
      }

      const lastPinjaman = await Pinjaman.findOne({ order: [['pinjaman_id', 'DESC']] });
      const nextNum = lastPinjaman ? lastPinjaman.pinjaman_id + 1 : 1;
      const nomorPinjaman = `PNJ-${new Date().getFullYear()}-${String(nextNum).padStart(5, '0')}`;

      const pinjaman = await Pinjaman.create({
        anggota_id: anggota.anggota_id,
        nomor_pinjaman: nomorPinjaman,
        jumlah_pinjaman: nominalPengajuan,
        jenis_pinjaman: jenisPinjaman,
        pinjaman_sebelumnya_id: pinjamanSebelumnyaId,
        sisa_pinjaman_lama: sisaPinjamanLama,
        dana_risiko: danaRisiko,
        jumlah_ditransfer: jumlahDitransfer,
        tenor: tenorPengajuan,
        tujuan,
        status: 'diajukan',
        tanggal_pengajuan: new Date()
      });

      const bendaharaUsers = await User.findAll({ where: { role_id: 2 } });
      for (const b of bendaharaUsers) {
        await Notifikasi.create({
          user_id: b.user_id,
          judul: 'Pengajuan Pinjaman Baru',
          pesan: `${anggota.nama_lengkap} mengajukan pinjaman (${jenisPinjaman}) sebesar Rp ${nominalPengajuan.toLocaleString('id-ID')}`,
          tipe: 'pinjaman',
          link: `/pinjaman/${pinjaman.pinjaman_id}`
        }).catch(err => console.error('Notifikasi bendahara error:', err.message));
      }

      await this.#activityLogHelper.logActivity({
        req,
        activityType: 'PINJAMAN_AJUKAN',
        description: `${anggota.nama_lengkap} mengajukan pinjaman ${nomorPinjaman} (${jenisPinjaman}) sebesar Rp ${nominalPengajuan.toLocaleString('id-ID')}`,
        referenceType: 'pinjaman',
        referenceId: pinjaman.pinjaman_id
      });

      return this._sendSuccess(res, { message: 'Pengajuan pinjaman berhasil.', pinjaman }, 201);
    } catch (error) {
      console.error('Ajukan pinjaman error:', error);
      return this._sendError(res, error);
    }
  }

  async getPinjaman(req, res) {
    try {
      const anggota = await Anggota.findOne({ where: { user_id: this._getCurrentUserId(req) } });
      if (!anggota) {
        return this._sendSuccess(res, { message: 'Data anggota tidak ditemukan.' }, 404);
      }
      const pinjaman = await Pinjaman.findAll({
        where: { anggota_id: anggota.anggota_id },
        include: [{ model: Angsuran, as: 'angsuran' }],
        order: [['created_at', 'DESC']]
      });
      return this._sendSuccess(res, { pinjaman });
    } catch (error) {
      console.error('Get pinjaman error:', error);
      return this._sendError(res, error);
    }
  }

  async getDetail(req, res) {
    try {
      const pinjaman = await Pinjaman.findByPk(req.params.id, {
        include: [
          {
            model: Anggota,
            as: 'anggota',
            include: [{ model: User, as: 'user', attributes: ['user_id', 'email', 'nama_lengkap'] }]
          },
          {
            model: Pinjaman,
            as: 'pinjaman_sebelumnya',
            attributes: ['pinjaman_id', 'nomor_pinjaman', 'jumlah_pinjaman', 'tenor', 'status', 'jenis_pinjaman']
          },
          { model: Angsuran, as: 'angsuran' },
          { model: Pencairan, as: 'pencairan' },
          {
            model: User,
            as: 'reviewer',
            attributes: ['user_id', 'email', 'nama_lengkap'],
            include: [{ model: Anggota, as: 'anggota', attributes: ['anggota_id', 'nama_lengkap', 'nip_nik'] }]
          },
          {
            model: User,
            as: 'approver',
            attributes: ['user_id', 'email', 'nama_lengkap'],
            include: [{ model: Anggota, as: 'anggota', attributes: ['anggota_id', 'nama_lengkap', 'nip_nik', 'pangkat_golongan', 'jabatan'] }]
          }
        ],
        order: [
          [{ model: Angsuran, as: 'angsuran' }, 'angsuran_ke', 'ASC']
        ]
      });

      if (!pinjaman) {
        return this._sendSuccess(res, { message: 'Data pinjaman tidak ditemukan.' }, 404);
      }

      if (req.user.role === 'anggota') {
        const anggota = await Anggota.findOne({ where: { user_id: this._getCurrentUserId(req) } });
        if (!anggota || pinjaman.anggota_id !== anggota.anggota_id) {
          return this._sendSuccess(res, { message: 'Anda tidak memiliki akses ke data pinjaman ini.' }, 403);
        }
      }

      let previewPencairan = null;
      if (
        pinjaman.jenis_pinjaman === 'perpanjangan' &&
        pinjaman.pinjaman_sebelumnya_id &&
        ['diajukan', 'ditinjau', 'disetujui_ketua'].includes(pinjaman.status)
      ) {
        const calc = await this.#hitungKalkulasiPerpanjanganAktual(pinjaman);
        previewPencairan = this.#formatPreview(calc);
      }

      return this._sendSuccess(res, { pinjaman, preview_pencairan: previewPencairan });
    } catch (error) {
      console.error('Get detail error:', error);
      return this._sendError(res, error);
    }
  }

  async getPreviewPencairan(req, res) {
    try {
      const pinjaman = await Pinjaman.findByPk(req.params.id);
      if (!pinjaman) {
        return this._sendSuccess(res, { message: 'Data pinjaman tidak ditemukan.' }, 404);
      }

      if (pinjaman.jenis_pinjaman !== 'perpanjangan' || !pinjaman.pinjaman_sebelumnya_id) {
        const jumlahBaru = Math.round(parseFloat(pinjaman.jumlah_pinjaman || 0) * 100) / 100;
        return this._sendSuccess(res, {
          pinjaman_id: pinjaman.pinjaman_id,
          nomor_pinjaman: pinjaman.nomor_pinjaman,
          status: pinjaman.status,
          jenis_pinjaman: pinjaman.jenis_pinjaman,
          preview_pencairan: {
            jumlah_pinjaman_baru: jumlahBaru,
            sisa_pokok_lama_aktual: 0,
            dana_risiko_persen: 0,
            dana_risiko: 0,
            jumlah_ditransfer_aktual: jumlahBaru,
            jumlah_angsuran_lama_belum_lunas: 0,
            has_partial_angsuran: false,
            partial_angsuran_ke: null,
            snapshot_berubah: false,
            dihitung_pada: new Date().toISOString()
          }
        });
      }

      const calc = await this.#hitungKalkulasiPerpanjanganAktual(pinjaman);
      return this._sendSuccess(res, {
        pinjaman_id: pinjaman.pinjaman_id,
        nomor_pinjaman: pinjaman.nomor_pinjaman,
        status: pinjaman.status,
        jenis_pinjaman: pinjaman.jenis_pinjaman,
        preview_pencairan: this.#formatPreview(calc)
      });
    } catch (error) {
      console.error('Get preview pencairan error:', error);
      return this._sendError(res, error, 'Terjadi kesalahan server saat menghitung preview pencairan.');
    }
  }

  async getDaftarPinjaman(req, res) {
    try {
      const { status, search } = req.query;
      const where = {};
      if (status) where.status = status;

      const include = [{
        model: Anggota,
        as: 'anggota',
        attributes: ['nama_lengkap', 'no_anggota', 'nip_nik']
      }];

      if (search) {
        include[0].where = {
          [Op.or]: [
            { nama_lengkap: { [Op.like]: `%${search}%` } },
            { no_anggota: { [Op.like]: `%${search}%` } }
          ]
        };
      }

      const pinjaman = await Pinjaman.findAll({ where, include, order: [['tanggal_pengajuan', 'DESC']] });
      return this._sendSuccess(res, { pinjaman });
    } catch (error) {
      console.error('Get daftar pinjaman error:', error);
      return this._sendError(res, error);
    }
  }

  async reviewPinjaman(req, res) {
    try {
      const { catatan, action } = req.body;
      const pinjaman = await Pinjaman.findByPk(req.params.id, {
        include: [{
          model: Anggota,
          as: 'anggota',
          include: [{ model: User, as: 'user' }]
        }]
      });

      if (!pinjaman) return this._sendSuccess(res, { message: 'Data pinjaman tidak ditemukan.' }, 404);

      if (pinjaman.status !== 'diajukan') {
        return this._sendSuccess(res, {
          message: `Pinjaman tidak dapat ditinjau karena status saat ini adalah "${pinjaman.status.replace(/_/g, ' ')}". Hanya pinjaman berstatus "diajukan" yang dapat ditinjau oleh Bendahara.`
        }, 400);
      }

      const userId = this._getCurrentUserId(req);

      if (action === 'tolak') {
        await pinjaman.update({
          status: 'ditolak_bendahara',
          catatan_bendahara: catatan,
          rejected_by: userId,
          catatan_penolakan: catatan
        });

        const memberUserId = pinjaman.anggota?.user_id || pinjaman.anggota?.user?.user_id;
        if (memberUserId) {
          await Notifikasi.create({
            user_id: memberUserId,
            judul: 'Pengajuan Pinjaman Ditolak',
            pesan: `Pengajuan pinjaman ${pinjaman.nomor_pinjaman} ditolak oleh Bendahara. Alasan: ${catatan || '-'}`,
            tipe: 'pinjaman',
            link: `/pinjaman/${pinjaman.pinjaman_id}`
          }).catch(err => console.error('Notifikasi anggota error:', err.message));
        }

        const memberEmail = pinjaman.anggota?.user?.email;
        if (memberEmail) {
          this.#emailAdapter.sendNotificationEmail(
            memberEmail,
            'Pengajuan Pinjaman Ditolak oleh Bendahara',
            `<p>Pengajuan pinjaman <strong>${pinjaman.nomor_pinjaman}</strong> sebesar <strong>Rp ${parseFloat(pinjaman.jumlah_pinjaman).toLocaleString('id-ID')}</strong> telah ditolak oleh Bendahara.</p>
           <p><strong>Alasan Penolakan:</strong> ${catatan || '-'}</p>`
          ).catch(err => console.error('Email error:', err.message));
        }

        await this.#activityLogHelper.logActivity({
          req,
          activityType: 'PINJAMAN_TOLAK_BENDAHARA',
          description: `Bendahara menolak pinjaman ${pinjaman.nomor_pinjaman}. Alasan: ${catatan || '-'}`,
          referenceType: 'pinjaman',
          referenceId: pinjaman.pinjaman_id
        });

        return this._sendSuccess(res, { message: 'Pinjaman ditolak oleh Bendahara.', pinjaman });
      }

      await pinjaman.update({
        status: 'ditinjau',
        catatan_bendahara: catatan,
        reviewed_by: userId,
        tanggal_review: new Date()
      });

      const ketuaUsers = await User.findAll({ where: { role_id: 3 } });
      for (const k of ketuaUsers) {
        await Notifikasi.create({
          user_id: k.user_id,
          judul: 'Pinjaman Menunggu Persetujuan',
          pesan: `Pinjaman ${pinjaman.nomor_pinjaman} oleh ${pinjaman.anggota?.nama_lengkap || 'Anggota'} menunggu persetujuan Anda.`,
          tipe: 'pinjaman',
          link: `/pinjaman/${pinjaman.pinjaman_id}`
        }).catch(err => console.error('Notifikasi ketua error:', err.message));
      }

      await this.#activityLogHelper.logActivity({
        req,
        activityType: 'PINJAMAN_TERUSKAN_KETUA',
        description: `Bendahara meneruskan pinjaman ${pinjaman.nomor_pinjaman} ke Ketua`,
        referenceType: 'pinjaman',
        referenceId: pinjaman.pinjaman_id
      });

      return this._sendSuccess(res, { message: 'Pinjaman berhasil ditinjau dan diteruskan ke Ketua.', pinjaman });
    } catch (error) {
      console.error('Review pinjaman error:', error);
      return this._sendError(res, error);
    }
  }

  async approvePinjaman(req, res) {
    try {
      const { catatan } = req.body;
      console.log(`[APPROVE PINJAMAN] Received request for ID ${req.params.id} from user ${this._getCurrentUserId(req)}`);

      const pinjaman = await Pinjaman.findByPk(req.params.id, {
        include: [{ model: Anggota, as: 'anggota', include: [{ model: User, as: 'user' }] }]
      });

      if (!pinjaman) return this._sendSuccess(res, { message: 'Data pinjaman tidak ditemukan.' }, 404);

      if (pinjaman.status !== 'ditinjau') {
        return this._sendSuccess(res, {
          message: `Pinjaman tidak dapat disetujui karena status saat ini adalah "${pinjaman.status.replace(/_/g, ' ')}". Hanya pinjaman berstatus "ditinjau" (telah diverifikasi Bendahara) yang dapat disetujui Ketua.`
        }, 400);
      }

      await pinjaman.update({
        status: 'disetujui_ketua',
        catatan_ketua: catatan,
        approved_by: this._getCurrentUserId(req),
        tanggal_persetujuan: new Date()
      });

      console.log(`[APPROVE PINJAMAN] Pinjaman ${pinjaman.pinjaman_id} status updated to disetujui_ketua`);

      const memberUserId = pinjaman.anggota?.user_id || pinjaman.anggota?.user?.user_id;
      if (memberUserId) {
        await Notifikasi.create({
          user_id: memberUserId,
          judul: 'Pinjaman Disetujui',
          pesan: `Pinjaman ${pinjaman.nomor_pinjaman} Anda telah disetujui oleh Ketua.`,
          tipe: 'pinjaman',
          link: `/pinjaman/${pinjaman.pinjaman_id}`
        }).catch(err => console.error('Notifikasi anggota error:', err.message));
      }

      const bendaharaUsers = await User.findAll({ where: { role_id: 2 } });
      for (const b of bendaharaUsers) {
        await Notifikasi.create({
          user_id: b.user_id,
          judul: 'Pinjaman Perlu Dicairkan',
          pesan: `Pinjaman ${pinjaman.nomor_pinjaman} telah disetujui dan perlu pencairan.`,
          tipe: 'pinjaman',
          link: `/pinjaman/${pinjaman.pinjaman_id}`
        }).catch(err => console.error('Notifikasi bendahara error:', err.message));
      }

      const memberEmail = pinjaman.anggota?.user?.email;
      if (memberEmail) {
        this.#emailAdapter.sendNotificationEmail(
          memberEmail,
          'Pinjaman Disetujui',
          `<p>Pinjaman ${pinjaman.nomor_pinjaman} sebesar Rp ${parseFloat(pinjaman.jumlah_pinjaman).toLocaleString('id-ID')} telah disetujui.</p>`
        ).catch(err => console.error('Email error:', err.message));
      }

      await this.#activityLogHelper.logActivity({
        req,
        activityType: 'PINJAMAN_APPROVE_KETUA',
        description: `Ketua menyetujui pinjaman ${pinjaman.nomor_pinjaman}`,
        referenceType: 'pinjaman',
        referenceId: pinjaman.pinjaman_id
      });

      return this._sendSuccess(res, { message: 'Pinjaman berhasil disetujui.', pinjaman });
    } catch (error) {
      console.error('Approve pinjaman error:', error);
      return this._sendError(res, error, 'Terjadi kesalahan server saat menyetujui pinjaman.');
    }
  }

  async rejectPinjaman(req, res) {
    try {
      const { catatan } = req.body;
      console.log(`[REJECT PINJAMAN] Received request for ID ${req.params.id} from user ${this._getCurrentUserId(req)}`);

      const pinjaman = await Pinjaman.findByPk(req.params.id, {
        include: [{ model: Anggota, as: 'anggota', include: [{ model: User, as: 'user' }] }]
      });

      if (!pinjaman) return this._sendSuccess(res, { message: 'Data pinjaman tidak ditemukan.' }, 404);

      if (pinjaman.status !== 'ditinjau') {
        return this._sendSuccess(res, {
          message: `Pinjaman tidak dapat ditolak karena status saat ini adalah "${pinjaman.status.replace(/_/g, ' ')}". Hanya pinjaman berstatus "ditinjau" yang dapat diproses oleh Ketua.`
        }, 400);
      }

      await pinjaman.update({
        status: 'ditolak_ketua',
        catatan_ketua: catatan,
        rejected_by: this._getCurrentUserId(req),
        catatan_penolakan: catatan
      });

      const memberUserId = pinjaman.anggota?.user_id || pinjaman.anggota?.user?.user_id;
      if (memberUserId) {
        await Notifikasi.create({
          user_id: memberUserId,
          judul: 'Pinjaman Ditolak',
          pesan: `Pinjaman ${pinjaman.nomor_pinjaman} ditolak. Alasan: ${catatan || '-'}`,
          tipe: 'pinjaman',
          link: `/pinjaman/${pinjaman.pinjaman_id}`
        }).catch(err => console.error('Notifikasi anggota error:', err.message));
      }

      const memberEmail = pinjaman.anggota?.user?.email;
      if (memberEmail) {
        this.#emailAdapter.sendNotificationEmail(
          memberEmail,
          'Pinjaman Ditolak',
          `<p>Pinjaman ${pinjaman.nomor_pinjaman} telah ditolak.</p><p><strong>Alasan:</strong> ${catatan || '-'}</p>`
        ).catch(err => console.error('Email error:', err.message));
      }

      await this.#activityLogHelper.logActivity({
        req,
        activityType: 'PINJAMAN_TOLAK_KETUA',
        description: `Ketua menolak pinjaman ${pinjaman.nomor_pinjaman}. Alasan: ${catatan || '-'}`,
        referenceType: 'pinjaman',
        referenceId: pinjaman.pinjaman_id
      });

      return this._sendSuccess(res, { message: 'Pinjaman ditolak oleh Ketua.', pinjaman });
    } catch (error) {
      console.error('Reject pinjaman error:', error);
      return this._sendError(res, error, 'Terjadi kesalahan server saat menolak pinjaman.');
    }
  }

  async cairkanPinjaman(req, res) {
    const t = await sequelize.transaction();
    try {
      const { bank_tujuan, no_rekening_tujuan, keterangan } = req.body;
      const findPinjamanOptions = {
        include: [{ model: Anggota, as: 'anggota', include: [{ model: User, as: 'user' }] }],
        transaction: t
      };
      if (t && t.LOCK && t.LOCK.UPDATE) {
        findPinjamanOptions.lock = t.LOCK.UPDATE;
      }
      const pinjaman = await Pinjaman.findByPk(req.params.id, findPinjamanOptions);

      if (!pinjaman) {
        await t.rollback();
        return this._sendSuccess(res, { message: 'Data pinjaman tidak ditemukan.' }, 404);
      }
      if (pinjaman.status === 'dicairkan') {
        await t.rollback();
        return this._sendSuccess(res, { message: 'Pinjaman sudah dicairkan sebelumnya.' }, 400);
      }
      if (pinjaman.status !== 'disetujui_ketua') {
        await t.rollback();
        return this._sendSuccess(res, {
          message: `Pinjaman belum disetujui ketua (status saat ini: ${pinjaman.status.replace(/_/g, ' ')}).`
        }, 400);
      }

      if (!req.file) {
        await t.rollback();
        return this._sendSuccess(res, { message: 'Bukti transfer wajib diunggah sebelum pencairan.' }, 400);
      }

      const resolvedBank = String(bank_tujuan || '').trim() || String(pinjaman.anggota?.bank || '').trim();
      const resolvedRekening = String(no_rekening_tujuan || '').trim() || String(pinjaman.anggota?.no_rekening || '').trim();

      if (!resolvedBank || !resolvedRekening) {
        await t.rollback();
        return this._sendSuccess(res, {
          message: 'Bank tujuan dan nomor rekening tujuan wajib diisi sebelum pencairan.'
        }, 400);
      }

      const bukti_pencairan = `/uploads/pencairan/${req.file.filename}`;
      const isPerpanjangan = pinjaman.jenis_pinjaman === 'perpanjangan';
      const jumlahPinjamanBaru = Math.round(parseFloat(pinjaman.jumlah_pinjaman || 0) * 100) / 100;
      let nominalPencairan = jumlahPinjamanBaru;
      let sisaPinjamanLamaAktual = 0;
      let danaRisikoAktual = 0;
      let perubahanDariSnapshot = false;
      let unpaidOldAngsuran = [];

      if (isPerpanjangan && pinjaman.pinjaman_sebelumnya_id) {
        const calc = await this.#hitungKalkulasiPerpanjanganAktual(pinjaman, t);
        unpaidOldAngsuran = calc.unpaidOldAngsuran;

        if (calc.has_partial_angsuran) {
          await t.rollback();
          return this._sendSuccess(res, {
            message: `Pencairan perpanjangan tidak dapat diproses karena angsuran ke-${calc.partial_angsuran_ke || ''} pada pinjaman lama berstatus sebagian. Harap selesaikan atau klarifikasi pembayaran parsial tersebut terlebih dahulu.`
          }, 400);
        }

        sisaPinjamanLamaAktual = calc.sisa_pokok_lama_aktual;
        danaRisikoAktual = calc.dana_risiko;
        nominalPencairan = calc.jumlah_ditransfer_aktual;
        perubahanDariSnapshot = calc.snapshot_berubah;

        if (nominalPencairan <= 0) {
          await t.rollback();
          return this._sendSuccess(res, {
            message: `Jumlah transfer pencairan perpanjangan tidak valid (Rp ${nominalPencairan.toLocaleString('id-ID')}). Pinjaman baru (Rp ${jumlahPinjamanBaru.toLocaleString('id-ID')}) harus lebih besar dari sisa pokok pinjaman lama aktual (Rp ${sisaPinjamanLamaAktual.toLocaleString('id-ID')}) ditambah dana risiko (Rp ${danaRisikoAktual.toLocaleString('id-ID')}).`
          }, 400);
        }
      } else if (isPerpanjangan) {
        nominalPencairan = parseFloat(
          pinjaman.jumlah_ditransfer !== null && pinjaman.jumlah_ditransfer !== undefined
            ? pinjaman.jumlah_ditransfer
            : pinjaman.jumlah_pinjaman
        );
      }

      await Pencairan.create({
        pinjaman_id: pinjaman.pinjaman_id,
        tanggal_pencairan: new Date(),
        jumlah_pencairan: nominalPencairan,
        bank_tujuan: resolvedBank,
        no_rekening_tujuan: resolvedRekening,
        bukti_pencairan,
        status: 'dicairkan',
        dicairkan_oleh: this._getCurrentUserId(req),
        keterangan
      }, { transaction: t });

      const pinjamanUpdateData = { status: 'dicairkan' };
      if (isPerpanjangan && pinjaman.pinjaman_sebelumnya_id) {
        pinjamanUpdateData.sisa_pinjaman_lama = sisaPinjamanLamaAktual;
        pinjamanUpdateData.dana_risiko = danaRisikoAktual;
        pinjamanUpdateData.jumlah_ditransfer = nominalPencairan;
      }
      await pinjaman.update(pinjamanUpdateData, { transaction: t });

      if (isPerpanjangan && pinjaman.pinjaman_sebelumnya_id) {
        await Pinjaman.update(
          { status: 'selesai' },
          { where: { pinjaman_id: pinjaman.pinjaman_sebelumnya_id }, transaction: t }
        );

        for (const oldA of unpaidOldAngsuran) {
          const pokokLama = Math.round(parseFloat(oldA.jumlah_pokok || 0) * 100) / 100;
          await oldA.update({
            status: 'lunas',
            jumlah_jasa: 0,
            total_angsuran: pokokLama,
            jumlah_dibayar: pokokLama,
            denda: 0,
            tanggal_bayar: new Date(),
            keterangan: `Pelunasan sisa pokok via perpanjangan pinjaman ${pinjaman.nomor_pinjaman} (tanpa jasa periode belum berjalan)`
          }, { transaction: t });
        }
      }

      const jasaSetting = await SystemSettings.findOne({ where: { setting_key: 'jasa_pinjaman_persen' }, transaction: t });
      const jasaPersen = jasaSetting ? parseFloat(jasaSetting.setting_value) : 0.8;

      const jumlahPokokTotal = parseFloat(pinjaman.jumlah_pinjaman);
      const totalJasa = (jumlahPokokTotal * jasaPersen / 100) * pinjaman.tenor;
      const pokokPerBulan = Math.floor(jumlahPokokTotal / pinjaman.tenor);
      const sisaPokokPembagian = Math.round(jumlahPokokTotal - (pokokPerBulan * pinjaman.tenor));
      const angsuranJasa = Math.round(totalJasa / pinjaman.tenor);

      const baseDate = new Date();
      const baseYear = baseDate.getFullYear();
      const baseMonth = baseDate.getMonth();
      const baseDay = baseDate.getDate();

      for (let i = 1; i <= pinjaman.tenor; i++) {
        const totalMonth = baseMonth + i;
        const targetYear = baseYear + Math.floor(totalMonth / 12);
        const targetMonth = totalMonth % 12;
        const maxDaysInTargetMonth = new Date(targetYear, targetMonth + 1, 0).getDate();
        const targetDay = Math.min(baseDay, maxDaysInTargetMonth);

        const mm = String(targetMonth + 1).padStart(2, '0');
        const dd = String(targetDay).padStart(2, '0');
        const jatuhTempoStr = `${targetYear}-${mm}-${dd}`;

        const currentPokok = (i === 1) ? (pokokPerBulan + sisaPokokPembagian) : pokokPerBulan;
        const totalAngsuranBulanIni = currentPokok + angsuranJasa;

        await Angsuran.create({
          pinjaman_id: pinjaman.pinjaman_id,
          anggota_id: pinjaman.anggota_id,
          angsuran_ke: i,
          jumlah_pokok: currentPokok,
          jumlah_jasa: angsuranJasa,
          total_angsuran: totalAngsuranBulanIni,
          jatuh_tempo: jatuhTempoStr,
          status: 'belum_bayar'
        }, { transaction: t });
      }

      await t.commit();

      const memberUserId = pinjaman.anggota?.user_id || pinjaman.anggota?.user?.user_id;
      if (memberUserId) {
        const nominalNotif = isPerpanjangan ? nominalPencairan : jumlahPokokTotal;
        await Notifikasi.create({
          user_id: memberUserId,
          judul: 'Pinjaman Dicairkan',
          pesan: `Pinjaman ${pinjaman.nomor_pinjaman} telah dicairkan sebesar Rp ${nominalNotif.toLocaleString('id-ID')}.`,
          tipe: 'pinjaman',
          link: `/pinjaman/${pinjaman.pinjaman_id}`
        }).catch(err => console.error('Notifikasi anggota error:', err.message));
      }

      const memberEmail = pinjaman.anggota?.user?.email;
      if (memberEmail) {
        this.#emailAdapter.sendNotificationEmail(
          memberEmail,
          'Pinjaman Dicairkan',
          `<p>Pinjaman ${pinjaman.nomor_pinjaman} telah dicairkan sebesar Rp ${(isPerpanjangan ? nominalPencairan : jumlahPokokTotal).toLocaleString('id-ID')}.</p>
         <p>Angsuran per bulan: Rp ${(pokokPerBulan + angsuranJasa).toLocaleString('id-ID')} selama ${pinjaman.tenor} bulan.</p>`
        ).catch(err => console.error('Email error:', err.message));
      }

      await this.#activityLogHelper.logActivity({
        req,
        activityType: 'PINJAMAN_CAIRKAN',
        description: `Bendahara mencairkan pinjaman ${pinjaman.nomor_pinjaman} sebesar Rp ${nominalPencairan.toLocaleString('id-ID')}`,
        referenceType: 'pinjaman',
        referenceId: pinjaman.pinjaman_id
      });

      return this._sendSuccess(res, {
        message: 'Pinjaman berhasil dicairkan.',
        pinjaman,
        ringkasan_pencairan: {
          jumlah_pinjaman_baru: jumlahPinjamanBaru,
          sisa_pinjaman_lama: isPerpanjangan ? sisaPinjamanLamaAktual : 0,
          dana_risiko: isPerpanjangan ? danaRisikoAktual : 0,
          jumlah_pencairan: nominalPencairan,
          perubahan_dari_snapshot: isPerpanjangan ? perubahanDariSnapshot : false
        }
      });
    } catch (error) {
      await t.rollback();

      const isUniqueError =
        error?.name === 'SequelizeUniqueConstraintError' ||
        error?.original?.code === 'ER_DUP_ENTRY' ||
        error?.parent?.code === 'ER_DUP_ENTRY';

      if (isUniqueError) {
        const fieldKeys = Object.keys(error?.fields || {});
        const errorPaths = Array.isArray(error?.errors) ? error.errors.map((e) => e.path) : [];
        const sqlMsg = String(error?.original?.sqlMessage || error?.parent?.sqlMessage || '');

        const isAngsuranConflict =
          fieldKeys.includes('angsuran_ke') ||
          errorPaths.includes('angsuran_ke') ||
          sqlMsg.includes('angsuran');

        const isPencairanConflict =
          !isAngsuranConflict &&
          (fieldKeys.includes('pinjaman_id') ||
            errorPaths.includes('pinjaman_id') ||
            sqlMsg.includes('pencairan'));

        if (isPencairanConflict) {
          return this._sendSuccess(res, {
            message: 'Pencairan pinjaman ini sudah dilakukan sebelumnya.'
          }, 409);
        }
      }

      console.error('Cairkan pinjaman error:', error);
      return this._sendError(res, error, 'Terjadi kesalahan server saat mencairkan pinjaman.');
    }
  }

  async getPinjamanMenunggu(req, res) {
    try {
      const pinjaman = await Pinjaman.findAll({
        where: { status: 'ditinjau' },
        include: [{
          model: Anggota,
          as: 'anggota',
          attributes: ['nama_lengkap', 'no_anggota', 'nip_nik'],
          include: [{ model: User, as: 'user', attributes: ['email'] }]
        }],
        order: [['tanggal_pengajuan', 'ASC']]
      });
      return this._sendSuccess(res, { pinjaman });
    } catch (error) {
      console.error('Get pinjaman menunggu error:', error);
      return this._sendError(res, error);
    }
  }

  async batalkanPinjaman(req, res) {
    try {
      const userId = this._getCurrentUserId(req);
      const anggota = await Anggota.findOne({ where: { user_id: userId } });
      if (!anggota) {
        return this._sendSuccess(res, { message: 'Data anggota tidak ditemukan.' }, 404);
      }

      const pinjaman = await Pinjaman.findByPk(req.params.id);
      if (!pinjaman) {
        return this._sendSuccess(res, { message: 'Data pinjaman tidak ditemukan.' }, 404);
      }

      if (pinjaman.anggota_id !== anggota.anggota_id) {
        return this._sendSuccess(res, { message: 'Anda tidak memiliki akses untuk membatalkan pengajuan pinjaman ini.' }, 403);
      }

      if (!['diajukan', 'ditinjau'].includes(pinjaman.status)) {
        return this._sendSuccess(res, {
          message: `Pengajuan pinjaman tidak dapat dibatalkan karena status saat ini adalah "${pinjaman.status.replace(/_/g, ' ')}". Pembatalan hanya dapat dilakukan sebelum disetujui Ketua.`
        }, 400);
      }

      const prevStatus = pinjaman.status;
      const catatanBatal = req.body?.catatan && String(req.body.catatan).trim()
        ? String(req.body.catatan).trim()
        : 'Dibatalkan oleh pemohon sebelum persetujuan Ketua.';

      await pinjaman.update({
        status: 'dibatalkan',
        rejected_by: userId,
        catatan_penolakan: catatanBatal
      });

      const targetRoles = prevStatus === 'ditinjau' ? [2, 3] : [2];
      const pengurusUsers = await User.findAll({ where: { role_id: { [Op.in]: targetRoles } } });
      for (const u of pengurusUsers) {
        await Notifikasi.create({
          user_id: u.user_id,
          judul: 'Pengajuan Pinjaman Dibatalkan',
          pesan: `${anggota.nama_lengkap} membatalkan pengajuan pinjaman ${pinjaman.nomor_pinjaman}. Alasan: ${catatanBatal}`,
          tipe: 'pinjaman',
          link: `/pinjaman/${pinjaman.pinjaman_id}`
        }).catch(err => console.error('Notifikasi batal error:', err.message));
      }

      await this.#activityLogHelper.logActivity({
        req,
        activityType: 'PINJAMAN_BATALKAN',
        description: `${anggota.nama_lengkap} membatalkan pengajuan pinjaman ${pinjaman.nomor_pinjaman}`,
        referenceType: 'pinjaman',
        referenceId: pinjaman.pinjaman_id
      });

      return this._sendSuccess(res, { message: 'Pengajuan pinjaman berhasil dibatalkan.', pinjaman });
    } catch (error) {
      console.error('Batalkan pinjaman error:', error);
      return this._sendError(res, error, 'Terjadi kesalahan server saat membatalkan pinjaman.');
    }
  }

  async pelunasanDipercepat(req, res) {
    const t = await sequelize.transaction();
    try {
      const { payment_type, tanggal_bayar, keterangan } = req.body || {};

      const pinjaman = await Pinjaman.findByPk(req.params.id, {
        include: [{
          model: Anggota,
          as: 'anggota',
          include: [{ model: User, as: 'user', attributes: ['user_id', 'email', 'nama_lengkap'] }]
        }],
        transaction: t
      });

      if (!pinjaman) {
        await t.rollback();
        return this._sendSuccess(res, { message: 'Data pinjaman tidak ditemukan.' }, 404);
      }

      if (pinjaman.status !== 'dicairkan') {
        await t.rollback();
        return this._sendSuccess(res, {
          message: `Pelunasan dipercepat hanya dapat diproses untuk pinjaman berstatus aktif (dicairkan). Status saat ini: "${pinjaman.status.replace(/_/g, ' ')}".`
        }, 400);
      }

      const unpaidAngsuran = await Angsuran.findAll({
        where: { pinjaman_id: pinjaman.pinjaman_id, status: { [Op.ne]: 'lunas' } },
        order: [['angsuran_ke', 'ASC']],
        transaction: t
      });

      if (unpaidAngsuran.length === 0) {
        await t.rollback();
        return this._sendSuccess(res, { message: 'Seluruh angsuran pada pinjaman ini sudah berstatus lunas.' }, 400);
      }

      const partialAngsuran = unpaidAngsuran.find(
        (a) => a.status === 'sebagian' || parseFloat(a.jumlah_dibayar || 0) > 0
      );
      if (partialAngsuran) {
        await t.rollback();
        return this._sendSuccess(res, {
          message: `Pelunasan dipercepat tidak dapat diproses karena angsuran ke-${partialAngsuran.angsuran_ke} berstatus sebagian. Harap selesaikan angsuran parsial tersebut terlebih dahulu agar sisa pokok dapat dihitung secara pasti.`
        }, 400);
      }

      const validPaymentTypes = ['potongan_gaji', 'setoran_tunai', 'transfer_manual'];
      const normalizedType = payment_type === 'manual_tunai' ? 'setoran_tunai' : payment_type;
      const payType = (normalizedType && validPaymentTypes.includes(normalizedType)) ? normalizedType : 'transfer_manual';

      const now = tanggal_bayar ? new Date(tanggal_bayar) : new Date();
      const defaultKeterangan = `Pelunasan dipercepat via ${payType.replace(/_/g, ' ')} (hanya sisa pokok, tanpa jasa periode belum berjalan)`;
      const finalKeterangan = (keterangan && String(keterangan).trim())
        ? `${String(keterangan).trim()} (Pelunasan dipercepat - hanya sisa pokok)`
        : defaultKeterangan;

      let sisaPokokDibayar = 0;
      let totalJasaDihapus = 0;

      for (const ang of unpaidAngsuran) {
        const pokok = Math.round(parseFloat(ang.jumlah_pokok || 0) * 100) / 100;
        const jasaBelumBerjalan = Math.round(parseFloat(ang.jumlah_jasa || 0) * 100) / 100;

        sisaPokokDibayar = Math.round((sisaPokokDibayar + pokok) * 100) / 100;
        totalJasaDihapus = Math.round((totalJasaDihapus + jasaBelumBerjalan) * 100) / 100;

        await ang.update({
          jumlah_jasa: 0,
          total_angsuran: pokok,
          jumlah_dibayar: pokok,
          denda: 0,
          status: 'lunas',
          tanggal_bayar: now,
          metode_pembayaran: payType,
          keterangan: finalKeterangan
        }, { transaction: t });
      }

      await pinjaman.update({ status: 'selesai' }, { transaction: t });
      await t.commit();

      const memberUserId = pinjaman.anggota?.user_id || pinjaman.anggota?.user?.user_id;
      const nominalFmt = sisaPokokDibayar.toLocaleString('id-ID');

      if (memberUserId) {
        await Notifikasi.create({
          user_id: memberUserId,
          judul: 'Pelunasan Dipercepat Pinjaman Selesai',
          pesan: `Pinjaman ${pinjaman.nomor_pinjaman} telah dilunasi lebih awal sebesar sisa pokok Rp ${nominalFmt} (${unpaidAngsuran.length} angsuran tersisa ditutup tanpa jasa periode belum berjalan).`,
          tipe: 'pembayaran',
          link: `/pinjaman/${pinjaman.pinjaman_id}`
        }).catch(err => console.error('Notifikasi pelunasan dipercepat error:', err.message));
      }

      const memberEmail = pinjaman.anggota?.user?.email;
      if (memberEmail) {
        this.#emailAdapter.sendNotificationEmail(
          memberEmail,
          'Pelunasan Dipercepat Pinjaman Selesai',
          `<p>Halo <strong>${pinjaman.anggota?.nama_lengkap || 'Anggota'}</strong>,</p>
         <p>Pelunasan dipercepat untuk pinjaman <strong>${pinjaman.nomor_pinjaman}</strong> telah dicatat oleh Bendahara.</p>
         <p>Total Sisa Pokok Dibayar: <strong>Rp ${nominalFmt}</strong><br/>
         Sisa Angsuran Ditutup: <strong>${unpaidAngsuran.length} bulan</strong><br/>
         Jasa Periode Belum Berjalan: <strong>Rp 0 (tidak dikenakan)</strong><br/>
         Metode Pembayaran: <strong>${payType.replace(/_/g, ' ')}</strong></p>`
        ).catch(err => console.error('Email pelunasan dipercepat error:', err.message));
      }

      await this.#activityLogHelper.logActivity({
        req,
        activityType: 'PINJAMAN_PELUNASAN_DIPERCEPAT',
        description: `Bendahara mencatat pelunasan dipercepat pinjaman ${pinjaman.nomor_pinjaman} sebesar sisa pokok Rp ${nominalFmt} (${unpaidAngsuran.length} angsuran ditutup, jasa belum berjalan Rp 0)`,
        referenceType: 'pinjaman',
        referenceId: pinjaman.pinjaman_id
      });

      return this._sendSuccess(res, {
        message: `Pelunasan dipercepat pinjaman ${pinjaman.nomor_pinjaman} sebesar sisa pokok Rp ${nominalFmt} berhasil dicatat.`,
        pinjaman,
        ringkasan_pelunasan: {
          pinjaman_id: pinjaman.pinjaman_id,
          nomor_pinjaman: pinjaman.nomor_pinjaman,
          sisa_pokok_dibayar: sisaPokokDibayar,
          jumlah_angsuran_ditutup: unpaidAngsuran.length,
          jasa_tidak_dikenakan: totalJasaDihapus,
          denda: 0,
          metode_pembayaran: payType,
          tanggal_bayar: now
        }
      });
    } catch (error) {
      if (!t.finished) await t.rollback();
      console.error('Pelunasan dipercepat error:', error);
      return this._sendError(res, error, 'Terjadi kesalahan server saat memproses pelunasan dipercepat.');
    }
  }

  async getRiwayatApproval(req, res) {
    try {
      const ketuaUserId = this._getCurrentUserId(req);
      const pinjaman = await Pinjaman.findAll({
        where: { approved_by: ketuaUserId },
        include: [{
          model: Anggota,
          as: 'anggota',
          attributes: ['nama_lengkap', 'no_anggota', 'nip_nik'],
          include: [{ model: User, as: 'user', attributes: ['email'] }]
        }],
        order: [['tanggal_persetujuan', 'DESC']]
      });
      return this._sendSuccess(res, { pinjaman });
    } catch (error) {
      console.error('Get riwayat approval error:', error);
      return this._sendError(res, error);
    }
  }
}

const pinjamanController = new PinjamanController();
pinjamanController.PinjamanController = PinjamanController;

module.exports = pinjamanController;
