/**
 * ============================================================================
 * UNIT TEST: PinjamanController (ajukanPinjaman & cairkanPinjaman)
 * ============================================================================
 * Source file yang diuji : src/controllers/pinjamanController.js
 * Lingkup pengujian      :
 * - ajukanPinjaman() : Validasi input, kelayakan keanggotaan, syarat simpanan
 *                      wajib, batas plafon & tenor per kategori pinjaman dan
 *                      status kepegawaian, aturan pinjaman aktif/perpanjangan,
 *                      pembuatan record pinjaman, notifikasi, activity log,
 *                      dan penanganan error database.
 * - cairkanPinjaman(): Validasi status & bukti transfer, transaksi pencairan,
 *                      pelunasan pinjaman lama pada perpanjangan, pembuatan
 *                      jadwal angsuran, notifikasi, email, activity log, dan
 *                      rollback saat error.
 *
 * Dependency yang di-mock:
 * - src/models (Anggota, Simpanan, Pinjaman, Angsuran, Pencairan,
 *   SystemSettings, User, Notifikasi, sequelize, dll.)
 * - src/services/emailService
 * - src/services/activityLogService
 *
 * Pola Penulisan Test: Arrange – Action – Assert (AAA).
 * ============================================================================
 */

// ----------------------------------------------------------------------------
// Isolasi Dependency: Seluruh mock didaftarkan sebelum controller di-import
// ----------------------------------------------------------------------------
jest.mock('../../src/models', () => ({
  Pinjaman: {
    findOne: jest.fn(),
    findByPk: jest.fn(),
    count: jest.fn(),
    create: jest.fn(),
    update: jest.fn()
  },
  Anggota: {
    findOne: jest.fn()
  },
  Angsuran: {
    count: jest.fn(),
    findAll: jest.fn(),
    create: jest.fn()
  },
  User: {
    findAll: jest.fn()
  },
  Notifikasi: {
    create: jest.fn()
  },
  SystemSettings: {
    findOne: jest.fn()
  },
  Simpanan: {
    count: jest.fn()
  },
  Pencairan: {
    create: jest.fn()
  },
  Transaksi: {},
  sequelize: {
    transaction: jest.fn()
  }
}));

jest.mock('../../src/adapters/emailAdapter', () => ({
  sendNotificationEmail: jest.fn()
}));

jest.mock('../../src/helpers/activityLogHelper', () => ({
  logActivity: jest.fn()
}));

const { Op } = require('sequelize');
const {
  Pinjaman,
  Anggota,
  Angsuran,
  User,
  Notifikasi,
  SystemSettings,
  Simpanan,
  Pencairan,
  sequelize
} = require('../../src/models');
const { sendNotificationEmail } = require('../../src/adapters/emailAdapter');
const { logActivity } = require('../../src/helpers/activityLogHelper');
const pinjamanController = require('../../src/controllers/pinjamanController');

describe('PinjamanController - ajukanPinjaman()', () => {
  // Helper tanggal relatif agar pengujian masa keanggotaan deterministik
  const monthsAgo = (months) => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth() - months, 1);
  };

  // Factory mock request, response, dan entitas sesuai struktur aktual SIMKOP
  const createMockReq = (bodyOverrides = {}, userOverrides = {}) => ({
    body: {
      jumlah_pinjaman: 5000000,
      tenor: 10,
      tujuan: 'Kebutuhan pendidikan',
      persetujuan_pemohon: true,
      ...bodyOverrides
    },
    user: {
      user_id: 10,
      role: 'anggota',
      ...userOverrides
    }
  });

  const createMockRes = () => {
    const res = {};
    res.status = jest.fn().mockReturnValue(res);
    res.json = jest.fn().mockReturnValue(res);
    return res;
  };

  const createMockAnggota = (overrides = {}) => ({
    anggota_id: 1,
    user_id: 10,
    nama_lengkap: 'Budi Santoso',
    status_keanggotaan: 'aktif',
    status_kepegawaian: 'pns',
    tanggal_bergabung: monthsAgo(12),
    ...overrides
  });

  // Helper menyiapkan dependency default untuk alur lolos pengecekan awal hingga create
  const setupDefaultEligibleMember = ({
    anggotaOverrides = {},
    simpananWajibCount = 6,
    pendingLoan = null,
    activeLoan = null,
    completedLoansCount = 0,
    lastPinjaman = { pinjaman_id: 9 }
  } = {}) => {
    const anggota = createMockAnggota(anggotaOverrides);

    Anggota.findOne.mockResolvedValue(anggota);
    Simpanan.count.mockResolvedValue(simpananWajibCount);
    Pinjaman.findOne
      .mockResolvedValueOnce(pendingLoan) // cek pengajuan pending
      .mockResolvedValueOnce(activeLoan) // cek pinjaman aktif (dicairkan)
      .mockResolvedValueOnce(lastPinjaman); // generate nomor pinjaman
    Pinjaman.count.mockResolvedValue(completedLoansCount);

    Pinjaman.create.mockImplementation(async (payload) => ({
      pinjaman_id: (lastPinjaman ? lastPinjaman.pinjaman_id : 0) + 1,
      ...payload
    }));
    User.findAll.mockResolvedValue([{ user_id: 2 }]);
    Notifikasi.create.mockResolvedValue({ notifikasi_id: 1 });
    logActivity.mockResolvedValue(undefined);

    return anggota;
  };

  let consoleErrorSpy;

  beforeEach(() => {
    jest.resetAllMocks();
    consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    consoleErrorSpy.mockRestore();
  });

  // ==========================================================================
  // [P1] Validasi Keanggotaan & Input Pengajuan
  // ==========================================================================

  test('PNJ-AJK-01: menolak pengajuan jika data anggota tidak ditemukan', async () => {
    // Arrange
    const req = createMockReq();
    const res = createMockRes();
    Anggota.findOne.mockResolvedValue(null);

    // Action
    await pinjamanController.ajukanPinjaman(req, res);

    // Assert
    expect(Anggota.findOne).toHaveBeenCalledWith({ where: { user_id: 10 } });
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({ message: 'Anda bukan anggota aktif.' });
    expect(Pinjaman.create).not.toHaveBeenCalled();
  });

  test('PNJ-AJK-02: menolak pengajuan jika status keanggotaan bukan aktif', async () => {
    // Arrange
    const req = createMockReq();
    const res = createMockRes();
    Anggota.findOne.mockResolvedValue(createMockAnggota({ status_keanggotaan: 'nonaktif' }));

    // Action
    await pinjamanController.ajukanPinjaman(req, res);

    // Assert
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({ message: 'Anda bukan anggota aktif.' });
    expect(Simpanan.count).not.toHaveBeenCalled();
  });

  test('PNJ-AJK-03: menolak pengajuan jika persetujuan elektronik pemohon belum dikonfirmasi', async () => {
    // Arrange
    const req = createMockReq({ persetujuan_pemohon: false });
    const res = createMockRes();
    Anggota.findOne.mockResolvedValue(createMockAnggota());

    // Action
    await pinjamanController.ajukanPinjaman(req, res);

    // Assert
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({
      message: 'Persetujuan elektronik pemohon wajib dikonfirmasi.'
    });
  });

  test('PNJ-AJK-04: menolak pengajuan jika nominal pinjaman tidak valid (<= 0 atau bukan angka)', async () => {
    // Arrange
    const req = createMockReq({ jumlah_pinjaman: 0 });
    const res = createMockRes();
    Anggota.findOne.mockResolvedValue(createMockAnggota());

    // Action
    await pinjamanController.ajukanPinjaman(req, res);

    // Assert
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({ message: 'Nominal pinjaman tidak valid.' });
  });

  test('PNJ-AJK-05: menolak pengajuan jika tenor pinjaman tidak valid (<= 0 atau bukan angka)', async () => {
    // Arrange
    const req = createMockReq({ tenor: -3 });
    const res = createMockRes();
    Anggota.findOne.mockResolvedValue(createMockAnggota());

    // Action
    await pinjamanController.ajukanPinjaman(req, res);

    // Assert
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({ message: 'Tenor pinjaman tidak valid.' });
  });

  // ==========================================================================
  // [P2] Syarat Masa Keanggotaan, Simpanan Wajib, & Pengajuan Pending
  // ==========================================================================

  test('PNJ-AJK-06: menolak pengajuan jika data tanggal_bergabung anggota kosong', async () => {
    // Arrange
    const req = createMockReq();
    const res = createMockRes();
    Anggota.findOne.mockResolvedValue(createMockAnggota({ tanggal_bergabung: null }));

    // Action
    await pinjamanController.ajukanPinjaman(req, res);

    // Assert
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({ message: 'Data tanggal bergabung tidak valid.' });
  });

  test('PNJ-AJK-07: menolak pengajuan jika masa keanggotaan kurang dari 6 bulan', async () => {
    // Arrange
    const req = createMockReq();
    const res = createMockRes();
    Anggota.findOne.mockResolvedValue(createMockAnggota({ tanggal_bergabung: monthsAgo(5) }));

    // Action
    await pinjamanController.ajukanPinjaman(req, res);

    // Assert
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({
      message: 'Anda harus menjadi anggota aktif minimal 6 bulan untuk dapat mengajukan pinjaman.'
    });
    expect(Simpanan.count).not.toHaveBeenCalled();
  });

  test('PNJ-AJK-08: menolak pengajuan jika Simpanan Wajib lunas kurang dari 6 kali', async () => {
    // Arrange
    const req = createMockReq();
    const res = createMockRes();
    Anggota.findOne.mockResolvedValue(createMockAnggota({ tanggal_bergabung: monthsAgo(6) }));
    Simpanan.count.mockResolvedValue(5);

    // Action
    await pinjamanController.ajukanPinjaman(req, res);

    // Assert
    expect(Simpanan.count).toHaveBeenCalledWith({
      where: {
        anggota_id: 1,
        jenis: 'wajib',
        status: 'lunas'
      }
    });
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({
      message:
        'Anda baru memiliki 5 simpanan wajib yang lunas. Syarat pengajuan pinjaman adalah minimal 6 bulan simpanan.'
    });
  });

  test('PNJ-AJK-09: menolak pengajuan jika masih ada pengajuan pinjaman dalam proses', async () => {
    // Arrange
    const req = createMockReq();
    const res = createMockRes();
    Anggota.findOne.mockResolvedValue(createMockAnggota());
    Simpanan.count.mockResolvedValue(6);
    Pinjaman.findOne.mockResolvedValueOnce({ pinjaman_id: 5, status: 'ditinjau' });

    // Action
    await pinjamanController.ajukanPinjaman(req, res);

    // Assert
    expect(Pinjaman.findOne).toHaveBeenCalledWith({
      where: {
        anggota_id: 1,
        status: { [Op.in]: ['diajukan', 'ditinjau', 'disetujui_ketua'] }
      }
    });
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({
      message: 'Anda masih memiliki pengajuan pinjaman yang sedang dalam proses verifikasi atau persetujuan.'
    });
  });

  // ==========================================================================
  // [P3] Pinjaman Pertama (Belum Ada Pinjaman Aktif & 0 Pinjaman Selesai)
  // ==========================================================================

  test('PNJ-AJK-10: berhasil mengajukan pinjaman pertama sesuai batas maksimal (Rp 5.000.000, tenor 10 bulan)', async () => {
    // Arrange
    const req = createMockReq({ jumlah_pinjaman: 5000000, tenor: 10 });
    const res = createMockRes();
    setupDefaultEligibleMember({
      completedLoansCount: 0,
      lastPinjaman: null
    });

    const expectedNomor = `PNJ-${new Date().getFullYear()}-00001`;

    // Action
    await pinjamanController.ajukanPinjaman(req, res);

    // Assert
    expect(Pinjaman.create).toHaveBeenCalledWith(
      expect.objectContaining({
        anggota_id: 1,
        nomor_pinjaman: expectedNomor,
        jumlah_pinjaman: 5000000,
        jenis_pinjaman: 'pertama',
        pinjaman_sebelumnya_id: null,
        sisa_pinjaman_lama: 0,
        dana_risiko: 0,
        jumlah_ditransfer: 5000000,
        tenor: 10,
        tujuan: 'Kebutuhan pendidikan',
        status: 'diajukan',
        tanggal_pengajuan: expect.any(Date)
      })
    );
    expect(User.findAll).toHaveBeenCalledWith({ where: { role_id: 2 } });
    expect(Notifikasi.create).toHaveBeenCalledWith(
      expect.objectContaining({
        user_id: 2,
        judul: 'Pengajuan Pinjaman Baru',
        tipe: 'pinjaman',
        link: '/pinjaman/1'
      })
    );
    expect(logActivity).toHaveBeenCalledWith(
      expect.objectContaining({
        req,
        activityType: 'PINJAMAN_AJUKAN',
        referenceType: 'pinjaman',
        referenceId: 1
      })
    );
    expect(res.status).toHaveBeenCalledWith(201);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        message: 'Pengajuan pinjaman berhasil.',
        pinjaman: expect.objectContaining({
          pinjaman_id: 1,
          nomor_pinjaman: expectedNomor,
          jenis_pinjaman: 'pertama'
        })
      })
    );
  });

  test('PNJ-AJK-11: menolak pinjaman pertama jika tenor melebihi 10 bulan', async () => {
    // Arrange
    const req = createMockReq({ jumlah_pinjaman: 5000000, tenor: 11 });
    const res = createMockRes();
    setupDefaultEligibleMember({ completedLoansCount: 0 });

    // Action
    await pinjamanController.ajukanPinjaman(req, res);

    // Assert
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({ message: 'Tenor pinjaman pertama maksimal 10 bulan.' });
    expect(Pinjaman.create).not.toHaveBeenCalled();
  });

  test('PNJ-AJK-12: menolak pinjaman pertama jika nominal melebihi Rp 5.000.000', async () => {
    // Arrange
    const req = createMockReq({ jumlah_pinjaman: 5500000, tenor: 10 });
    const res = createMockRes();
    setupDefaultEligibleMember({ completedLoansCount: 0 });

    // Action
    await pinjamanController.ajukanPinjaman(req, res);

    // Assert
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({ message: 'Jumlah pinjaman pertama maksimal Rp 5.000.000.' });
    expect(Pinjaman.create).not.toHaveBeenCalled();
  });

  // ==========================================================================
  // [P4] Pinjaman Kedua (1 Pinjaman Selesai, Tidak Ada Pinjaman Aktif)
  // ==========================================================================

  test('PNJ-AJK-13: berhasil mengajukan pinjaman kedua sesuai batas maksimal (Rp 10.000.000, tenor 10 bulan)', async () => {
    // Arrange
    const req = createMockReq({ jumlah_pinjaman: 10000000, tenor: 10 });
    const res = createMockRes();
    setupDefaultEligibleMember({ completedLoansCount: 1, lastPinjaman: { pinjaman_id: 14 } });

    // Action
    await pinjamanController.ajukanPinjaman(req, res);

    // Assert
    expect(Pinjaman.create).toHaveBeenCalledWith(
      expect.objectContaining({
        nomor_pinjaman: `PNJ-${new Date().getFullYear()}-00015`,
        jumlah_pinjaman: 10000000,
        jenis_pinjaman: 'berikutnya',
        tenor: 10,
        jumlah_ditransfer: 10000000
      })
    );
    expect(res.status).toHaveBeenCalledWith(201);
  });

  test('PNJ-AJK-14: menolak pinjaman kedua jika tenor melebihi 10 bulan', async () => {
    // Arrange
    const req = createMockReq({ jumlah_pinjaman: 10000000, tenor: 12 });
    const res = createMockRes();
    setupDefaultEligibleMember({ completedLoansCount: 1 });

    // Action
    await pinjamanController.ajukanPinjaman(req, res);

    // Assert
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({ message: 'Tenor pinjaman kedua maksimal 10 bulan.' });
    expect(Pinjaman.create).not.toHaveBeenCalled();
  });

  test('PNJ-AJK-15: menolak pinjaman kedua jika nominal melebihi Rp 10.000.000', async () => {
    // Arrange
    const req = createMockReq({ jumlah_pinjaman: 12000000, tenor: 10 });
    const res = createMockRes();
    setupDefaultEligibleMember({ completedLoansCount: 1 });

    // Action
    await pinjamanController.ajukanPinjaman(req, res);

    // Assert
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({ message: 'Jumlah pinjaman kedua maksimal Rp 10.000.000.' });
    expect(Pinjaman.create).not.toHaveBeenCalled();
  });

  // ==========================================================================
  // [P5] Pinjaman Ketiga dan Seterusnya (>= 2 Selesai) Berdasarkan Kepegawaian
  // ==========================================================================

  test('PNJ-AJK-16: berhasil mengajukan pinjaman ke-3+ untuk PNS sesuai plafon maksimal (Rp 40.000.000, tenor 40 bulan)', async () => {
    // Arrange
    const req = createMockReq({ jumlah_pinjaman: 40000000, tenor: 40 });
    const res = createMockRes();
    setupDefaultEligibleMember({
      anggotaOverrides: { status_kepegawaian: 'pns' },
      completedLoansCount: 2
    });

    // Action
    await pinjamanController.ajukanPinjaman(req, res);

    // Assert
    expect(Pinjaman.create).toHaveBeenCalledWith(
      expect.objectContaining({
        jumlah_pinjaman: 40000000,
        tenor: 40,
        jenis_pinjaman: 'berikutnya'
      })
    );
    expect(res.status).toHaveBeenCalledWith(201);
  });

  test('PNJ-AJK-17: menolak pinjaman ke-3+ untuk PNS jika tenor melebihi 40 bulan', async () => {
    // Arrange
    const req = createMockReq({ jumlah_pinjaman: 20000000, tenor: 41 });
    const res = createMockRes();
    setupDefaultEligibleMember({
      anggotaOverrides: { status_kepegawaian: 'pns' },
      completedLoansCount: 2
    });

    // Action
    await pinjamanController.ajukanPinjaman(req, res);

    // Assert
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({
      message: 'Tenor maksimal untuk pegawai PNS adalah 40 bulan.'
    });
    expect(Pinjaman.create).not.toHaveBeenCalled();
  });

  test('PNJ-AJK-18: menolak pinjaman ke-3+ untuk PNS jika nominal melebihi Rp 40.000.000', async () => {
    // Arrange
    const req = createMockReq({ jumlah_pinjaman: 45000000, tenor: 30 });
    const res = createMockRes();
    setupDefaultEligibleMember({
      anggotaOverrides: { status_kepegawaian: 'pns' },
      completedLoansCount: 2
    });

    // Action
    await pinjamanController.ajukanPinjaman(req, res);

    // Assert
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({
      message: `Jumlah pinjaman maksimal untuk pegawai PNS adalah Rp ${(40000000).toLocaleString('id-ID')}.`
    });
    expect(Pinjaman.create).not.toHaveBeenCalled();
  });

  test('PNJ-AJK-19: berhasil mengajukan pinjaman ke-3+ untuk Non-PNS sesuai plafon maksimal (Rp 20.000.000, tenor 30 bulan)', async () => {
    // Arrange
    const req = createMockReq({ jumlah_pinjaman: 20000000, tenor: 30 });
    const res = createMockRes();
    setupDefaultEligibleMember({
      anggotaOverrides: { status_kepegawaian: 'non_pns' },
      completedLoansCount: 2
    });

    // Action
    await pinjamanController.ajukanPinjaman(req, res);

    // Assert
    expect(Pinjaman.create).toHaveBeenCalledWith(
      expect.objectContaining({
        jumlah_pinjaman: 20000000,
        tenor: 30,
        jenis_pinjaman: 'berikutnya'
      })
    );
    expect(res.status).toHaveBeenCalledWith(201);
  });

  test('PNJ-AJK-20: menolak pinjaman ke-3+ untuk Non-PNS jika tenor melebihi 30 bulan', async () => {
    // Arrange
    const req = createMockReq({ jumlah_pinjaman: 15000000, tenor: 31 });
    const res = createMockRes();
    setupDefaultEligibleMember({
      anggotaOverrides: { status_kepegawaian: 'non_pns' },
      completedLoansCount: 2
    });

    // Action
    await pinjamanController.ajukanPinjaman(req, res);

    // Assert
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({
      message: 'Tenor maksimal untuk pegawai Non-PNS adalah 30 bulan.'
    });
    expect(Pinjaman.create).not.toHaveBeenCalled();
  });

  test('PNJ-AJK-21: menolak pinjaman ke-3+ untuk Non-PNS jika nominal melebihi Rp 20.000.000', async () => {
    // Arrange
    const req = createMockReq({ jumlah_pinjaman: 25000000, tenor: 24 });
    const res = createMockRes();
    setupDefaultEligibleMember({
      anggotaOverrides: { status_kepegawaian: 'non_pns' },
      completedLoansCount: 2
    });

    // Action
    await pinjamanController.ajukanPinjaman(req, res);

    // Assert
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({
      message: `Jumlah pinjaman maksimal untuk pegawai Non-PNS adalah Rp ${(20000000).toLocaleString('id-ID')}.`
    });
    expect(Pinjaman.create).not.toHaveBeenCalled();
  });

  // ==========================================================================
  // [P6] Validasi Pinjaman Aktif & Perpanjangan (Top-Up)
  // ==========================================================================

  test('PNJ-AJK-22: menolak pengajuan jika masih memiliki pinjaman pertama aktif yang belum lunas', async () => {
    // Arrange
    const req = createMockReq({ jumlah_pinjaman: 5000000, tenor: 10 });
    const res = createMockRes();
    setupDefaultEligibleMember({
      activeLoan: { pinjaman_id: 20, jenis_pinjaman: 'pertama', status: 'dicairkan' },
      completedLoansCount: 0
    });

    // Action
    await pinjamanController.ajukanPinjaman(req, res);

    // Assert
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({
      message:
        'Sesuai ketentuan KPRI FT UNAND, pinjaman pertama tidak dapat diperbaharui/diperpanjang sebelum pinjaman lunas.'
    });
    expect(Angsuran.count).not.toHaveBeenCalled();
    expect(Pinjaman.create).not.toHaveBeenCalled();
  });

  test('PNJ-AJK-23: menolak perpanjangan jika angsuran lunas pada pinjaman aktif kurang dari 3 kali', async () => {
    // Arrange
    const req = createMockReq({ jumlah_pinjaman: 15000000, tenor: 20 });
    const res = createMockRes();
    setupDefaultEligibleMember({
      activeLoan: { pinjaman_id: 21, jenis_pinjaman: 'berikutnya', status: 'dicairkan' },
      completedLoansCount: 1
    });
    Angsuran.count.mockResolvedValue(2);

    // Action
    await pinjamanController.ajukanPinjaman(req, res);

    // Assert
    expect(Angsuran.count).toHaveBeenCalledWith({
      where: {
        pinjaman_id: 21,
        status: 'lunas'
      }
    });
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({
      message:
        'Perpanjangan pinjaman hanya dapat diajukan apabila sudah melunasi minimal 3 kali angsuran (saat ini baru 2 kali angsuran lunas).'
    });
    expect(Pinjaman.create).not.toHaveBeenCalled();
  });

  test('PNJ-AJK-24: menolak perpanjangan jika nominal melebihi plafon kepegawaian', async () => {
    // Arrange
    const req = createMockReq({ jumlah_pinjaman: 25000000, tenor: 20 });
    const res = createMockRes();
    setupDefaultEligibleMember({
      anggotaOverrides: { status_kepegawaian: 'non_pns' },
      activeLoan: { pinjaman_id: 22, jenis_pinjaman: 'berikutnya', status: 'dicairkan' },
      completedLoansCount: 2
    });
    Angsuran.count.mockResolvedValue(4);

    // Action
    await pinjamanController.ajukanPinjaman(req, res);

    // Assert
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({
      message: `Jumlah pinjaman maksimal untuk pegawai Non-PNS adalah Rp ${(20000000).toLocaleString('id-ID')}.`
    });
    expect(Pinjaman.create).not.toHaveBeenCalled();
  });

  test('PNJ-AJK-25: menolak perpanjangan jika jumlah ditransfer <= 0 (nominal baru tidak menutup sisa pokok + dana risiko)', async () => {
    // Arrange
    const req = createMockReq({ jumlah_pinjaman: 10000000, tenor: 20 });
    const res = createMockRes();
    setupDefaultEligibleMember({
      activeLoan: { pinjaman_id: 23, jenis_pinjaman: 'berikutnya', status: 'dicairkan' },
      completedLoansCount: 2
    });
    Angsuran.count.mockResolvedValue(3);
    Angsuran.findAll.mockResolvedValue([
      { jumlah_pokok: '5000000' },
      { jumlah_pokok: '4950000' }
    ]);
    SystemSettings.findOne.mockResolvedValue({ setting_value: '1' });

    // Action (sisa = 9.950.000, dana risiko = 100.000 -> jumlah_ditransfer = -50.000)
    await pinjamanController.ajukanPinjaman(req, res);

    // Assert
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({
      message: expect.stringContaining('harus lebih besar dari sisa pinjaman lama')
    });
    expect(Pinjaman.create).not.toHaveBeenCalled();
  });

  test('PNJ-AJK-26: berhasil mengajukan perpanjangan dengan perhitungan sisa pokok, dana risiko (SystemSettings), dan jumlah ditransfer', async () => {
    // Arrange
    const req = createMockReq({ jumlah_pinjaman: 20000000, tenor: 24 });
    const res = createMockRes();
    setupDefaultEligibleMember({
      anggotaOverrides: { status_kepegawaian: 'pns' },
      activeLoan: { pinjaman_id: 24, jenis_pinjaman: 'berikutnya', status: 'dicairkan' },
      completedLoansCount: 2,
      lastPinjaman: { pinjaman_id: 24 }
    });
    Angsuran.count.mockResolvedValue(3);
    Angsuran.findAll.mockResolvedValue([
      { jumlah_pokok: '2500000' },
      { jumlah_pokok: '2500000' }
    ]);
    SystemSettings.findOne.mockResolvedValue({ setting_value: '1.5' });

    // Action (sisa = 5.000.000, dana risiko 1.5% = 300.000 -> ditransfer = 14.700.000)
    await pinjamanController.ajukanPinjaman(req, res);

    // Assert
    expect(Angsuran.findAll).toHaveBeenCalledWith({
      where: {
        pinjaman_id: 24,
        status: { [Op.ne]: 'lunas' }
      }
    });
    expect(SystemSettings.findOne).toHaveBeenCalledWith({
      where: { setting_key: 'dana_risiko_persen' }
    });
    expect(Pinjaman.create).toHaveBeenCalledWith(
      expect.objectContaining({
        jenis_pinjaman: 'perpanjangan',
        pinjaman_sebelumnya_id: 24,
        sisa_pinjaman_lama: 5000000,
        dana_risiko: 300000,
        jumlah_ditransfer: 14700000,
        jumlah_pinjaman: 20000000,
        tenor: 24,
        status: 'diajukan'
      })
    );
    expect(res.status).toHaveBeenCalledWith(201);
  });

  test('PNJ-AJK-27: menggunakan default dana risiko 1% saat SystemSettings tidak ditemukan pada perpanjangan', async () => {
    // Arrange
    const req = createMockReq({ jumlah_pinjaman: 10000000, tenor: 12 });
    const res = createMockRes();
    setupDefaultEligibleMember({
      activeLoan: { pinjaman_id: 25, jenis_pinjaman: 'berikutnya', status: 'dicairkan' },
      completedLoansCount: 1
    });
    Angsuran.count.mockResolvedValue(3);
    Angsuran.findAll.mockResolvedValue([{ jumlah_pokok: '3000000' }]);
    SystemSettings.findOne.mockResolvedValue(null);

    // Action (sisa = 3.000.000, default dana risiko 1% = 100.000 -> ditransfer = 6.900.000)
    await pinjamanController.ajukanPinjaman(req, res);

    // Assert
    expect(Pinjaman.create).toHaveBeenCalledWith(
      expect.objectContaining({
        jenis_pinjaman: 'perpanjangan',
        sisa_pinjaman_lama: 3000000,
        dana_risiko: 100000,
        jumlah_ditransfer: 6900000
      })
    );
    expect(res.status).toHaveBeenCalledWith(201);
  });

  // ==========================================================================
  // [P7] Penanganan Error & Efek Samping Non-Fatal
  // ==========================================================================

  test('PNJ-AJK-28: tetap mengembalikan 201 meskipun pembuatan notifikasi bendahara gagal', async () => {
    // Arrange
    const req = createMockReq({ jumlah_pinjaman: 4000000, tenor: 8 });
    const res = createMockRes();
    setupDefaultEligibleMember({ completedLoansCount: 0 });
    Notifikasi.create.mockRejectedValue(new Error('Notifikasi table locked'));

    // Action
    await pinjamanController.ajukanPinjaman(req, res);

    // Assert
    expect(Pinjaman.create).toHaveBeenCalledTimes(1);
    expect(logActivity).toHaveBeenCalledTimes(1);
    expect(res.status).toHaveBeenCalledWith(201);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ message: 'Pengajuan pinjaman berhasil.' })
    );
  });

  test('PNJ-AJK-29: mengembalikan 500 saat terjadi error database pada proses pengajuan', async () => {
    // Arrange
    const req = createMockReq();
    const res = createMockRes();
    Anggota.findOne.mockRejectedValue(new Error('Database connection lost'));

    // Action
    await pinjamanController.ajukanPinjaman(req, res);

    // Assert
    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({ message: 'Terjadi kesalahan server.' });
  });

  // ==========================================================================
  // [P8] Validasi Masa Keanggotaan 6 Bulan (Calendar Anniversary & Edge Case)
  // ==========================================================================

  describe('Validasi masa keanggotaan minimal 6 bulan (calendar anniversary)', () => {
    beforeEach(() => {
      jest.useFakeTimers();
    });

    afterEach(() => {
      jest.useRealTimers();
    });

    test('PNJ-AJK-30: menolak jika belum genap 6 bulan pada bulan yang sama dengan tanggal batas (2026-06-15 -> 2026-12-14)', async () => {
      // Arrange
      jest.setSystemTime(new Date(2026, 11, 14, 10, 0, 0)); // 14 Des 2026
      const req = createMockReq({ jumlah_pinjaman: 5000000, tenor: 10 });
      const res = createMockRes();
      Anggota.findOne.mockResolvedValue(createMockAnggota({ tanggal_bergabung: '2026-06-15' }));

      // Action
      await pinjamanController.ajukanPinjaman(req, res);

      // Assert
      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({
        message: 'Anda harus menjadi anggota aktif minimal 6 bulan untuk dapat mengajukan pinjaman.'
      });
      expect(Simpanan.count).not.toHaveBeenCalled();
    });

    test('PNJ-AJK-31: menerima jika tepat memenuhi 6 bulan pada tanggal anniversary (2026-06-15 -> 2026-12-15)', async () => {
      // Arrange
      jest.setSystemTime(new Date(2026, 11, 15, 0, 1, 0)); // 15 Des 2026
      const req = createMockReq({ jumlah_pinjaman: 5000000, tenor: 10 });
      const res = createMockRes();
      setupDefaultEligibleMember({
        anggotaOverrides: { tanggal_bergabung: '2026-06-15' },
        completedLoansCount: 0
      });

      // Action
      await pinjamanController.ajukanPinjaman(req, res);

      // Assert
      expect(res.status).toHaveBeenCalledWith(201);
      expect(Pinjaman.create).toHaveBeenCalledTimes(1);
    });

    test('PNJ-AJK-32: menerima jika masa keanggotaan sudah lebih dari 6 bulan (2026-05-10 -> 2026-12-15)', async () => {
      // Arrange
      jest.setSystemTime(new Date(2026, 11, 15, 10, 0, 0)); // 15 Des 2026
      const req = createMockReq({ jumlah_pinjaman: 5000000, tenor: 10 });
      const res = createMockRes();
      setupDefaultEligibleMember({
        anggotaOverrides: { tanggal_bergabung: '2026-05-10' },
        completedLoansCount: 0
      });

      // Action
      await pinjamanController.ajukanPinjaman(req, res);

      // Assert
      expect(res.status).toHaveBeenCalledWith(201);
      expect(Pinjaman.create).toHaveBeenCalledTimes(1);
    });

    test('PNJ-AJK-33: edge case akhir bulan non-kabisat, menolak sehari sebelum batas clamping (2025-08-31 -> 2026-02-27)', async () => {
      // Arrange
      jest.setSystemTime(new Date(2026, 1, 27, 10, 0, 0)); // 27 Feb 2026
      const req = createMockReq({ jumlah_pinjaman: 5000000, tenor: 10 });
      const res = createMockRes();
      Anggota.findOne.mockResolvedValue(createMockAnggota({ tanggal_bergabung: '2025-08-31' }));

      // Action
      await pinjamanController.ajukanPinjaman(req, res);

      // Assert
      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({
        message: 'Anda harus menjadi anggota aktif minimal 6 bulan untuk dapat mengajukan pinjaman.'
      });
    });

    test('PNJ-AJK-34: edge case akhir bulan non-kabisat, menerima tepat di akhir Februari tanpa rollover ke Maret (2025-08-31 -> 2026-02-28)', async () => {
      // Arrange
      jest.setSystemTime(new Date(2026, 1, 28, 10, 0, 0)); // 28 Feb 2026
      const req = createMockReq({ jumlah_pinjaman: 5000000, tenor: 10 });
      const res = createMockRes();
      setupDefaultEligibleMember({
        anggotaOverrides: { tanggal_bergabung: '2025-08-31' },
        completedLoansCount: 0
      });

      // Action
      await pinjamanController.ajukanPinjaman(req, res);

      // Assert
      expect(res.status).toHaveBeenCalledWith(201);
      expect(Pinjaman.create).toHaveBeenCalledTimes(1);
    });

    test('PNJ-AJK-35: edge case akhir bulan tahun kabisat, menolak sehari sebelum 29 Feb (2023-08-31 -> 2024-02-28)', async () => {
      // Arrange
      jest.setSystemTime(new Date(2024, 1, 28, 10, 0, 0)); // 28 Feb 2024 (kabisat)
      const req = createMockReq({ jumlah_pinjaman: 5000000, tenor: 10 });
      const res = createMockRes();
      Anggota.findOne.mockResolvedValue(createMockAnggota({ tanggal_bergabung: '2023-08-31' }));

      // Action
      await pinjamanController.ajukanPinjaman(req, res);

      // Assert
      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({
        message: 'Anda harus menjadi anggota aktif minimal 6 bulan untuk dapat mengajukan pinjaman.'
      });
    });

    test('PNJ-AJK-36: edge case akhir bulan tahun kabisat, menerima tepat pada 29 Feb (2023-08-31 -> 2024-02-29)', async () => {
      // Arrange
      jest.setSystemTime(new Date(2024, 1, 29, 10, 0, 0)); // 29 Feb 2024 (kabisat)
      const req = createMockReq({ jumlah_pinjaman: 5000000, tenor: 10 });
      const res = createMockRes();
      setupDefaultEligibleMember({
        anggotaOverrides: { tanggal_bergabung: '2023-08-31' },
        completedLoansCount: 0
      });

      // Action
      await pinjamanController.ajukanPinjaman(req, res);

      // Assert
      expect(res.status).toHaveBeenCalledWith(201);
      expect(Pinjaman.create).toHaveBeenCalledTimes(1);
    });

    test('PNJ-AJK-37: edge case pergantian tahun, menolak sehari sebelum tanggal batas (2025-10-15 -> 2026-04-14)', async () => {
      // Arrange
      jest.setSystemTime(new Date(2026, 3, 14, 10, 0, 0)); // 14 Apr 2026
      const req = createMockReq({ jumlah_pinjaman: 5000000, tenor: 10 });
      const res = createMockRes();
      Anggota.findOne.mockResolvedValue(createMockAnggota({ tanggal_bergabung: '2025-10-15' }));

      // Action
      await pinjamanController.ajukanPinjaman(req, res);

      // Assert
      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({
        message: 'Anda harus menjadi anggota aktif minimal 6 bulan untuk dapat mengajukan pinjaman.'
      });
    });

    test('PNJ-AJK-38: edge case pergantian tahun, menerima tepat pada tanggal batas (2025-10-15 -> 2026-04-15)', async () => {
      // Arrange
      jest.setSystemTime(new Date(2026, 3, 15, 10, 0, 0)); // 15 Apr 2026
      const req = createMockReq({ jumlah_pinjaman: 5000000, tenor: 10 });
      const res = createMockRes();
      setupDefaultEligibleMember({
        anggotaOverrides: { tanggal_bergabung: '2025-10-15' },
        completedLoansCount: 0
      });

      // Action
      await pinjamanController.ajukanPinjaman(req, res);

      // Assert
      expect(res.status).toHaveBeenCalledWith(201);
      expect(Pinjaman.create).toHaveBeenCalledTimes(1);
    });

    test('PNJ-AJK-39: menolak jika nilai tanggal_bergabung bukan tanggal kalender valid (2026-02-31)', async () => {
      // Arrange
      jest.setSystemTime(new Date(2026, 11, 15, 10, 0, 0));
      const req = createMockReq({ jumlah_pinjaman: 5000000, tenor: 10 });
      const res = createMockRes();
      Anggota.findOne.mockResolvedValue(createMockAnggota({ tanggal_bergabung: '2026-02-31' }));

      // Action
      await pinjamanController.ajukanPinjaman(req, res);

      // Assert
      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({ message: 'Data tanggal bergabung tidak valid.' });
    });
  });
});

// ============================================================================
// UNIT TEST: PinjamanController - cairkanPinjaman()
// ============================================================================
describe('PinjamanController - cairkanPinjaman()', () => {
  const createMockTransaction = () => ({
    commit: jest.fn().mockResolvedValue(undefined),
    rollback: jest.fn().mockResolvedValue(undefined)
  });

  const createMockRes = () => {
    const res = {};
    res.status = jest.fn().mockReturnValue(res);
    res.json = jest.fn().mockReturnValue(res);
    return res;
  };

  const createMockReq = ({ params = {}, body = {}, user = {}, file = { filename: 'bukti-transfer-01.jpg' } } = {}) => ({
    params: { id: '10', ...params },
    body: {
      bank_tujuan: 'Bank Nagari',
      no_rekening_tujuan: '21000210123456',
      keterangan: 'Pencairan tahap 1',
      ...body
    },
    user: {
      user_id: 2,
      role: 'bendahara',
      ...user
    },
    file
  });

  const createMockPinjaman = (overrides = {}) => {
    const pinjaman = {
      pinjaman_id: 10,
      anggota_id: 1,
      nomor_pinjaman: 'PNJ-2026-00010',
      jenis_pinjaman: 'pertama',
      pinjaman_sebelumnya_id: null,
      jumlah_pinjaman: '5000000.00',
      sisa_pinjaman_lama: '0.00',
      dana_risiko: '0.00',
      jumlah_ditransfer: '5000000.00',
      tenor: 5,
      status: 'disetujui_ketua',
      anggota: {
        anggota_id: 1,
        user_id: 100,
        nama_lengkap: 'Budi Santoso',
        bank: 'BNI',
        no_rekening: '0123456789',
        user: {
          user_id: 100,
          email: 'budi@unand.ac.id'
        }
      },
      ...overrides
    };

    pinjaman.update = jest.fn().mockImplementation(async (fields) => {
      Object.assign(pinjaman, fields);
      return pinjaman;
    });

    return pinjaman;
  };

  let mockTx;
  let consoleErrorSpy;

  beforeEach(() => {
    jest.resetAllMocks();
    mockTx = createMockTransaction();
    sequelize.transaction.mockResolvedValue(mockTx);
    Pencairan.create.mockResolvedValue({ pencairan_id: 1 });
    Pinjaman.update.mockResolvedValue([1]);
    Angsuran.create.mockResolvedValue({ angsuran_id: 1 });
    Notifikasi.create.mockResolvedValue({ notifikasi_id: 1 });
    sendNotificationEmail.mockResolvedValue(undefined);
    logActivity.mockResolvedValue(undefined);
    consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    consoleErrorSpy.mockRestore();
  });

  // ==========================================================================
  // [A] Validasi & Kondisi Awal
  // ==========================================================================

  test('PNJ-CAIR-01: menolak dengan 404 dan rollback jika data pinjaman tidak ditemukan', async () => {
    // Arrange
    const req = createMockReq();
    const res = createMockRes();
    Pinjaman.findByPk.mockResolvedValue(null);

    // Action
    await pinjamanController.cairkanPinjaman(req, res);

    // Assert
    expect(Pinjaman.findByPk).toHaveBeenCalledWith(
      '10',
      expect.objectContaining({ transaction: mockTx })
    );
    expect(mockTx.rollback).toHaveBeenCalledTimes(1);
    expect(mockTx.commit).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith({ message: 'Data pinjaman tidak ditemukan.' });
    expect(Pencairan.create).not.toHaveBeenCalled();
  });

  test('PNJ-CAIR-02: menolak dengan 400 dan rollback jika pinjaman sudah berstatus dicairkan (cegah pencairan ganda)', async () => {
    // Arrange
    const req = createMockReq();
    const res = createMockRes();
    Pinjaman.findByPk.mockResolvedValue(createMockPinjaman({ status: 'dicairkan' }));

    // Action
    await pinjamanController.cairkanPinjaman(req, res);

    // Assert
    expect(mockTx.rollback).toHaveBeenCalledTimes(1);
    expect(mockTx.commit).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({ message: 'Pinjaman sudah dicairkan sebelumnya.' });
    expect(Pencairan.create).not.toHaveBeenCalled();
    expect(Angsuran.create).not.toHaveBeenCalled();
  });

  test('PNJ-CAIR-03: menolak dengan 400 dan rollback jika pinjaman belum berstatus disetujui_ketua', async () => {
    // Arrange
    const req = createMockReq();
    const res = createMockRes();
    Pinjaman.findByPk.mockResolvedValue(createMockPinjaman({ status: 'ditinjau' }));

    // Action
    await pinjamanController.cairkanPinjaman(req, res);

    // Assert
    expect(mockTx.rollback).toHaveBeenCalledTimes(1);
    expect(mockTx.commit).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({
      message: 'Pinjaman belum disetujui ketua (status saat ini: ditinjau).'
    });
    expect(Pencairan.create).not.toHaveBeenCalled();
  });

  test('PNJ-CAIR-04: menolak dengan 400 dan rollback jika bukti transfer (req.file) tidak diunggah', async () => {
    // Arrange
    const req = createMockReq({ file: null });
    const res = createMockRes();
    Pinjaman.findByPk.mockResolvedValue(createMockPinjaman());

    // Action
    await pinjamanController.cairkanPinjaman(req, res);

    // Assert
    expect(mockTx.rollback).toHaveBeenCalledTimes(1);
    expect(mockTx.commit).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({
      message: 'Bukti transfer wajib diunggah sebelum pencairan.'
    });
    expect(Pencairan.create).not.toHaveBeenCalled();
  });

  // ==========================================================================
  // [B] Proses Pencairan Berhasil (Reguler, Perpanjangan, & Jadwal Angsuran)
  // ==========================================================================

  test('PNJ-CAIR-05: berhasil mencairkan pinjaman reguler, membuat Pencairan & jadwal Angsuran, commit transaksi, notifikasi, email, dan logActivity', async () => {
    // Arrange
    const req = createMockReq();
    const res = createMockRes();
    const mockPinjaman = createMockPinjaman({
      jumlah_pinjaman: '5000000.00',
      tenor: 5
    });
    Pinjaman.findByPk.mockResolvedValue(mockPinjaman);
    SystemSettings.findOne.mockResolvedValue({ setting_value: '1.0' }); // jasa 1% -> Rp 50.000/bln

    // Action
    await pinjamanController.cairkanPinjaman(req, res);

    // Assert: record pencairan & perubahan status pinjaman di dalam transaksi
    expect(Pencairan.create).toHaveBeenCalledWith(
      expect.objectContaining({
        pinjaman_id: 10,
        jumlah_pencairan: 5000000,
        bank_tujuan: 'Bank Nagari',
        no_rekening_tujuan: '21000210123456',
        bukti_pencairan: '/uploads/pencairan/bukti-transfer-01.jpg',
        status: 'dicairkan',
        dicairkan_oleh: 2,
        keterangan: 'Pencairan tahap 1',
        tanggal_pencairan: expect.any(Date)
      }),
      { transaction: mockTx }
    );
    expect(mockPinjaman.update).toHaveBeenCalledWith({ status: 'dicairkan' }, { transaction: mockTx });
    expect(mockPinjaman.status).toBe('dicairkan');

    // Assert: 5 jadwal angsuran (pokok 1.000.000, jasa 50.000, total 1.050.000)
    expect(SystemSettings.findOne).toHaveBeenCalledWith({
      where: { setting_key: 'jasa_pinjaman_persen' },
      transaction: mockTx
    });
    expect(Angsuran.create).toHaveBeenCalledTimes(5);
    expect(Angsuran.create).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        pinjaman_id: 10,
        anggota_id: 1,
        angsuran_ke: 1,
        jumlah_pokok: 1000000,
        jumlah_jasa: 50000,
        total_angsuran: 1050000,
        status: 'belum_bayar'
      }),
      { transaction: mockTx }
    );
    expect(Angsuran.create).toHaveBeenNthCalledWith(
      5,
      expect.objectContaining({
        angsuran_ke: 5,
        jumlah_pokok: 1000000,
        jumlah_jasa: 50000,
        total_angsuran: 1050000
      }),
      { transaction: mockTx }
    );

    // Assert: commit & side effect pasca-commit
    expect(mockTx.commit).toHaveBeenCalledTimes(1);
    expect(mockTx.rollback).not.toHaveBeenCalled();
    expect(Notifikasi.create).toHaveBeenCalledWith(
      expect.objectContaining({
        user_id: 100,
        judul: 'Pinjaman Dicairkan',
        tipe: 'pinjaman',
        link: '/pinjaman/10'
      })
    );
    expect(sendNotificationEmail).toHaveBeenCalledWith(
      'budi@unand.ac.id',
      'Pinjaman Dicairkan',
      expect.stringContaining('PNJ-2026-00010')
    );
    expect(logActivity).toHaveBeenCalledWith(
      expect.objectContaining({
        req,
        activityType: 'PINJAMAN_CAIRKAN',
        referenceType: 'pinjaman',
        referenceId: 10
      })
    );
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        message: 'Pinjaman berhasil dicairkan.',
        pinjaman: mockPinjaman,
        ringkasan_pencairan: expect.any(Object)
      })
    );
  });

  test('PNJ-CAIR-06: menggunakan fallback bank/rekening dari anggota dan default jasa 0.8% saat SystemSettings tidak ditemukan', async () => {
    // Arrange
    const req = createMockReq({
      body: { bank_tujuan: '', no_rekening_tujuan: '', keterangan: 'Auto rekening anggota' }
    });
    const res = createMockRes();
    const mockPinjaman = createMockPinjaman({
      jumlah_pinjaman: '10000000.00',
      tenor: 4
    });
    Pinjaman.findByPk.mockResolvedValue(mockPinjaman);
    SystemSettings.findOne.mockResolvedValue(null); // fallback 0.8% -> Rp 80.000/bln

    // Action
    await pinjamanController.cairkanPinjaman(req, res);

    // Assert
    expect(Pencairan.create).toHaveBeenCalledWith(
      expect.objectContaining({
        bank_tujuan: 'BNI',
        no_rekening_tujuan: '0123456789'
      }),
      { transaction: mockTx }
    );
    expect(Angsuran.create).toHaveBeenCalledTimes(4);
    expect(Angsuran.create).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        jumlah_pokok: 2500000,
        jumlah_jasa: 80000,
        total_angsuran: 2580000
      }),
      { transaction: mockTx }
    );
    expect(mockTx.commit).toHaveBeenCalledTimes(1);
  });

  test('PNJ-CAIR-07: mendistribusikan sisa pembulatan pokok ke angsuran ke-1 dan melakukan clamping jatuh_tempo akhir bulan', async () => {
    // Arrange: tanggal cair 31 Jan 2026, pokok 1.000.000 / 3 bulan = 333.333 sisa 1 -> angsuran ke-1 = 333.334
    jest.useFakeTimers();
    jest.setSystemTime(new Date(2026, 0, 31, 9, 0, 0)); // 31 Jan 2026

    try {
      const req = createMockReq();
      const res = createMockRes();
      const mockPinjaman = createMockPinjaman({
        jumlah_pinjaman: '1000000.00',
        tenor: 3
      });
      Pinjaman.findByPk.mockResolvedValue(mockPinjaman);
      SystemSettings.findOne.mockResolvedValue({ setting_value: '0.8' }); // jasa = 8.000/bln

      // Action
      await pinjamanController.cairkanPinjaman(req, res);

      // Assert: total pokok = 333.334 + 333.333 + 333.333 = 1.000.000 & clamping Feb 28
      const createdInstallments = Angsuran.create.mock.calls.map(([payload]) => payload);
      expect(createdInstallments).toHaveLength(3);
      expect(createdInstallments[0]).toMatchObject({
        angsuran_ke: 1,
        jumlah_pokok: 333334,
        jumlah_jasa: 8000,
        total_angsuran: 341334,
        jatuh_tempo: '2026-02-28'
      });
      expect(createdInstallments[1]).toMatchObject({
        angsuran_ke: 2,
        jumlah_pokok: 333333,
        jumlah_jasa: 8000,
        total_angsuran: 341333,
        jatuh_tempo: '2026-03-31'
      });
      expect(createdInstallments[2]).toMatchObject({
        angsuran_ke: 3,
        jumlah_pokok: 333333,
        jumlah_jasa: 8000,
        total_angsuran: 341333,
        jatuh_tempo: '2026-04-30'
      });

      const sumPokok = createdInstallments.reduce((acc, item) => acc + item.jumlah_pokok, 0);
      expect(sumPokok).toBe(1000000);
      expect(mockTx.commit).toHaveBeenCalledTimes(1);
    } finally {
      jest.useRealTimers();
    }
  });

  test('PNJ-CAIR-08: mencairkan pinjaman perpanjangan dengan nominal jumlah_ditransfer, melunasi pinjaman & angsuran lama, dan membuat angsuran baru dari pokok gross', async () => {
    // Arrange
    const req = createMockReq();
    const res = createMockRes();
    const mockPinjaman = createMockPinjaman({
      pinjaman_id: 25,
      nomor_pinjaman: 'PNJ-2026-00025',
      jenis_pinjaman: 'perpanjangan',
      pinjaman_sebelumnya_id: 18,
      jumlah_pinjaman: '20000000.00',
      sisa_pinjaman_lama: '5000000.00',
      dana_risiko: '200000.00',
      jumlah_ditransfer: '14800000.00',
      tenor: 4
    });

    const oldInstallment1 = {
      angsuran_id: 101,
      jumlah_pokok: '2500000.00',
      jumlah_jasa: '100000.00',
      total_angsuran: '2600000.00',
      jumlah_dibayar: '0.00',
      status: 'belum_bayar',
      update: jest.fn().mockResolvedValue(undefined)
    };
    const oldInstallment2 = {
      angsuran_id: 102,
      jumlah_pokok: '2500000.00',
      jumlah_jasa: '100000.00',
      total_angsuran: '2600000.00',
      jumlah_dibayar: '0.00',
      status: 'terlambat',
      update: jest.fn().mockResolvedValue(undefined)
    };

    Pinjaman.findByPk.mockResolvedValue(mockPinjaman);
    Angsuran.findAll.mockResolvedValue([oldInstallment1, oldInstallment2]);
    SystemSettings.findOne.mockImplementation(async ({ where }) => {
      if (where?.setting_key === 'dana_risiko_persen') return { setting_value: '1' };
      return { setting_value: '0.8' };
    });

    // Action
    await pinjamanController.cairkanPinjaman(req, res);

    // Assert: pencairan menggunakan nominal bersih (jumlah_ditransfer = 14.800.000)
    expect(Pencairan.create).toHaveBeenCalledWith(
      expect.objectContaining({
        pinjaman_id: 25,
        jumlah_pencairan: 14800000
      }),
      { transaction: mockTx }
    );

    // Assert: pinjaman lama ditutup ('selesai') dan angsuran lama yang belum lunas dilunasi hanya pokoknya (jasa periode belum berjalan = 0)
    expect(Pinjaman.update).toHaveBeenCalledWith(
      { status: 'selesai' },
      { where: { pinjaman_id: 18 }, transaction: mockTx }
    );
    expect(Angsuran.findAll).toHaveBeenCalledWith({
      where: {
        pinjaman_id: 18,
        status: { [Op.ne]: 'lunas' }
      },
      transaction: mockTx
    });
    expect(oldInstallment1.update).toHaveBeenCalledWith(
      expect.objectContaining({
        status: 'lunas',
        jumlah_jasa: 0,
        total_angsuran: 2500000,
        jumlah_dibayar: 2500000,
        denda: 0,
        tanggal_bayar: expect.any(Date),
        keterangan: 'Pelunasan sisa pokok via perpanjangan pinjaman PNJ-2026-00025 (tanpa jasa periode belum berjalan)'
      }),
      { transaction: mockTx }
    );
    expect(oldInstallment2.update).toHaveBeenCalledWith(
      expect.objectContaining({
        status: 'lunas',
        jumlah_jasa: 0,
        total_angsuran: 2500000,
        jumlah_dibayar: 2500000,
        denda: 0
      }),
      { transaction: mockTx }
    );

    // Assert: jadwal angsuran baru tetap dihitung dari pokok gross (20.000.000 / 4 = 5.000.000; jasa 0.8% = 160.000)
    expect(Angsuran.create).toHaveBeenCalledTimes(4);
    expect(Angsuran.create).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        pinjaman_id: 25,
        jumlah_pokok: 5000000,
        jumlah_jasa: 160000,
        total_angsuran: 5160000
      }),
      { transaction: mockTx }
    );
    expect(mockTx.commit).toHaveBeenCalledTimes(1);
    expect(Notifikasi.create).toHaveBeenCalledWith(
      expect.objectContaining({
        pesan: expect.stringContaining((14800000).toLocaleString('id-ID'))
      })
    );
  });

  // ==========================================================================
  // [C] Integritas Data & Side Effect Pasca-Commit
  // ==========================================================================

  test('PNJ-CAIR-09: tetap berhasil mencairkan jika relasi anggota/user null (notifikasi & email dilewati tanpa crash)', async () => {
    // Arrange
    const req = createMockReq();
    const res = createMockRes();
    const mockPinjaman = createMockPinjaman({ anggota: null, tenor: 2 });
    Pinjaman.findByPk.mockResolvedValue(mockPinjaman);
    SystemSettings.findOne.mockResolvedValue({ setting_value: '0.8' });

    // Action
    await pinjamanController.cairkanPinjaman(req, res);

    // Assert
    expect(mockTx.commit).toHaveBeenCalledTimes(1);
    expect(Notifikasi.create).not.toHaveBeenCalled();
    expect(sendNotificationEmail).not.toHaveBeenCalled();
    expect(logActivity).toHaveBeenCalledTimes(1);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        message: 'Pinjaman berhasil dicairkan.',
        pinjaman: mockPinjaman,
        ringkasan_pencairan: expect.any(Object)
      })
    );
  });

  test('PNJ-CAIR-10: tetap berhasil mencairkan meskipun Notifikasi.create dan sendNotificationEmail gagal (non-blocking)', async () => {
    // Arrange
    const req = createMockReq();
    const res = createMockRes();
    const mockPinjaman = createMockPinjaman({ tenor: 2 });
    Pinjaman.findByPk.mockResolvedValue(mockPinjaman);
    SystemSettings.findOne.mockResolvedValue({ setting_value: '0.8' });
    Notifikasi.create.mockRejectedValue(new Error('Notifikasi error'));
    sendNotificationEmail.mockRejectedValue(new Error('SMTP timeout'));

    // Action
    await pinjamanController.cairkanPinjaman(req, res);

    // Assert
    expect(mockTx.commit).toHaveBeenCalledTimes(1);
    expect(mockTx.rollback).not.toHaveBeenCalled();
    expect(logActivity).toHaveBeenCalledTimes(1);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        message: 'Pinjaman berhasil dicairkan.',
        pinjaman: mockPinjaman,
        ringkasan_pencairan: expect.any(Object)
      })
    );
  });

  // ==========================================================================
  // [D] Error Handling & Transaction Rollback
  // ==========================================================================

  test('PNJ-CAIR-11: melakukan rollback dan mengembalikan 500 jika Pinjaman.findByPk gagal (database error)', async () => {
    // Arrange
    const req = createMockReq();
    const res = createMockRes();
    Pinjaman.findByPk.mockRejectedValue(new Error('DB connection dropped'));

    // Action
    await pinjamanController.cairkanPinjaman(req, res);

    // Assert
    expect(mockTx.rollback).toHaveBeenCalledTimes(1);
    expect(mockTx.commit).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({
      message: 'Terjadi kesalahan server saat mencairkan pinjaman.'
    });
  });

  test('PNJ-CAIR-12: melakukan rollback dan mengembalikan 500 jika Pencairan.create gagal tanpa membuat jadwal angsuran', async () => {
    // Arrange
    const req = createMockReq();
    const res = createMockRes();
    const mockPinjaman = createMockPinjaman();
    Pinjaman.findByPk.mockResolvedValue(mockPinjaman);
    Pencairan.create.mockRejectedValue(new Error('Unique constraint violation on pinjaman_id'));

    // Action
    await pinjamanController.cairkanPinjaman(req, res);

    // Assert
    expect(mockPinjaman.update).not.toHaveBeenCalled();
    expect(Angsuran.create).not.toHaveBeenCalled();
    expect(mockTx.commit).not.toHaveBeenCalled();
    expect(mockTx.rollback).toHaveBeenCalledTimes(1);
    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({
      message: 'Terjadi kesalahan server saat mencairkan pinjaman.'
    });
  });

  test('PNJ-CAIR-13: melakukan rollback dan mengembalikan 500 jika Angsuran.create gagal di tengah pembuatan jadwal', async () => {
    // Arrange
    const req = createMockReq();
    const res = createMockRes();
    const mockPinjaman = createMockPinjaman({ tenor: 3 });
    Pinjaman.findByPk.mockResolvedValue(mockPinjaman);
    SystemSettings.findOne.mockResolvedValue({ setting_value: '0.8' });
    Angsuran.create
      .mockResolvedValueOnce({ angsuran_id: 1 })
      .mockRejectedValueOnce(new Error('Insert angsuran failed'));

    // Action
    await pinjamanController.cairkanPinjaman(req, res);

    // Assert
    expect(Angsuran.create).toHaveBeenCalledTimes(2);
    expect(mockTx.commit).not.toHaveBeenCalled();
    expect(mockTx.rollback).toHaveBeenCalledTimes(1);
    expect(logActivity).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({
      message: 'Terjadi kesalahan server saat mencairkan pinjaman.'
    });
  });

  test('PNJ-CAIR-14: mengembalikan 500 jika logActivity gagal pasca-commit (sesuai perilaku catch aktual)', async () => {
    // Arrange
    const req = createMockReq();
    const res = createMockRes();
    const mockPinjaman = createMockPinjaman({ tenor: 2 });
    Pinjaman.findByPk.mockResolvedValue(mockPinjaman);
    SystemSettings.findOne.mockResolvedValue({ setting_value: '0.8' });
    logActivity.mockRejectedValue(new Error('Activity log DB error'));

    // Action
    await pinjamanController.cairkanPinjaman(req, res);

    // Assert
    expect(mockTx.commit).toHaveBeenCalledTimes(1);
    expect(mockTx.rollback).toHaveBeenCalledTimes(1); // perilaku aktual catch memanggil rollback pasca-commit
    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({
      message: 'Terjadi kesalahan server saat mencairkan pinjaman.'
    });
  });

  test('PNJ-CAIR-15: mengembalikan 409 informatif dan rollback saat terjadi SequelizeUniqueConstraintError pada pencairan.pinjaman_id', async () => {
    // Arrange
    const req = createMockReq();
    const res = createMockRes();
    const mockPinjaman = createMockPinjaman();
    Pinjaman.findByPk.mockResolvedValue(mockPinjaman);

    const uniqueError = new Error('Validation error');
    uniqueError.name = 'SequelizeUniqueConstraintError';
    uniqueError.fields = { pinjaman_id: '10' };
    uniqueError.errors = [{ path: 'pinjaman_id', message: 'pinjaman_id must be unique' }];
    uniqueError.original = {
      code: 'ER_DUP_ENTRY',
      sqlMessage: "Duplicate entry '10' for key 'pencairan.pinjaman_id'"
    };
    Pencairan.create.mockRejectedValue(uniqueError);

    // Action
    await pinjamanController.cairkanPinjaman(req, res);

    // Assert: rollback penuh, tidak ada update pinjaman/angsuran, respons 409 informatif
    expect(mockPinjaman.update).not.toHaveBeenCalled();
    expect(mockPinjaman.status).toBe('disetujui_ketua');
    expect(Angsuran.create).not.toHaveBeenCalled();
    expect(mockTx.commit).not.toHaveBeenCalled();
    expect(mockTx.rollback).toHaveBeenCalledTimes(1);
    expect(logActivity).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(409);
    expect(res.json).toHaveBeenCalledWith({
      message: 'Pencairan pinjaman ini sudah dilakukan sebelumnya.'
    });
  });

  test('PNJ-CAIR-16: mengembalikan 409 informatif saat terjadi raw MySQL ER_DUP_ENTRY pada tabel pencairan', async () => {
    // Arrange
    const req = createMockReq();
    const res = createMockRes();
    const mockPinjaman = createMockPinjaman();
    Pinjaman.findByPk.mockResolvedValue(mockPinjaman);

    const dupError = new Error('Duplicate entry');
    dupError.parent = {
      code: 'ER_DUP_ENTRY',
      sqlMessage: "Duplicate entry '10' for key 'pencairan.pinjaman_id'"
    };
    Pencairan.create.mockRejectedValue(dupError);

    // Action
    await pinjamanController.cairkanPinjaman(req, res);

    // Assert
    expect(mockPinjaman.update).not.toHaveBeenCalled();
    expect(Angsuran.create).not.toHaveBeenCalled();
    expect(mockTx.rollback).toHaveBeenCalledTimes(1);
    expect(res.status).toHaveBeenCalledWith(409);
    expect(res.json).toHaveBeenCalledWith({
      message: 'Pencairan pinjaman ini sudah dilakukan sebelumnya.'
    });
  });

  test('PNJ-CAIR-17: tetap mengembalikan 500 jika SequelizeUniqueConstraintError bukan berasal dari pencairan (mis. angsuran_pinjaman_id_ke_unique)', async () => {
    // Arrange
    const req = createMockReq();
    const res = createMockRes();
    const mockPinjaman = createMockPinjaman({ tenor: 2 });
    Pinjaman.findByPk.mockResolvedValue(mockPinjaman);
    SystemSettings.findOne.mockResolvedValue({ setting_value: '0.8' });

    const angsuranUniqueError = new Error('Validation error');
    angsuranUniqueError.name = 'SequelizeUniqueConstraintError';
    angsuranUniqueError.fields = { pinjaman_id: '10', angsuran_ke: '1' };
    angsuranUniqueError.errors = [{ path: 'pinjaman_id' }, { path: 'angsuran_ke' }];
    angsuranUniqueError.original = {
      code: 'ER_DUP_ENTRY',
      sqlMessage: "Duplicate entry '10-1' for key 'angsuran.angsuran_pinjaman_id_ke_unique'"
    };
    Angsuran.create.mockRejectedValue(angsuranUniqueError);

    // Action
    await pinjamanController.cairkanPinjaman(req, res);

    // Assert
    expect(mockTx.commit).not.toHaveBeenCalled();
    expect(mockTx.rollback).toHaveBeenCalledTimes(1);
    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({
      message: 'Terjadi kesalahan server saat mencairkan pinjaman.'
    });
  });

  // ==========================================================================
  // [E] Validasi Bank Tujuan & Nomor Rekening Tujuan (Finding 4)
  // ==========================================================================

  test('PNJ-CAIR-18: menolak dengan 400 dan rollback jika bank tujuan kosong di request maupun data anggota', async () => {
    // Arrange
    const req = createMockReq({
      body: { bank_tujuan: '', no_rekening_tujuan: '21000210123456' }
    });
    const res = createMockRes();
    const mockPinjaman = createMockPinjaman({
      anggota: {
        anggota_id: 1,
        user_id: 100,
        bank: null,
        no_rekening: '0123456789'
      }
    });
    Pinjaman.findByPk.mockResolvedValue(mockPinjaman);

    // Action
    await pinjamanController.cairkanPinjaman(req, res);

    // Assert
    expect(mockTx.rollback).toHaveBeenCalledTimes(1);
    expect(mockTx.commit).not.toHaveBeenCalled();
    expect(Pencairan.create).not.toHaveBeenCalled();
    expect(mockPinjaman.update).not.toHaveBeenCalled();
    expect(Angsuran.create).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({
      message: 'Bank tujuan dan nomor rekening tujuan wajib diisi sebelum pencairan.'
    });
  });

  test('PNJ-CAIR-19: menolak dengan 400 dan rollback jika nomor rekening tujuan kosong di request maupun data anggota', async () => {
    // Arrange
    const req = createMockReq({
      body: { bank_tujuan: 'Bank Nagari', no_rekening_tujuan: '' }
    });
    const res = createMockRes();
    const mockPinjaman = createMockPinjaman({
      anggota: {
        anggota_id: 1,
        user_id: 100,
        bank: 'BNI',
        no_rekening: null
      }
    });
    Pinjaman.findByPk.mockResolvedValue(mockPinjaman);

    // Action
    await pinjamanController.cairkanPinjaman(req, res);

    // Assert
    expect(mockTx.rollback).toHaveBeenCalledTimes(1);
    expect(mockTx.commit).not.toHaveBeenCalled();
    expect(Pencairan.create).not.toHaveBeenCalled();
    expect(mockPinjaman.update).not.toHaveBeenCalled();
    expect(Angsuran.create).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({
      message: 'Bank tujuan dan nomor rekening tujuan wajib diisi sebelum pencairan.'
    });
  });

  test('PNJ-CAIR-20: menolak dengan 400 dan rollback jika bank dan nomor rekening keduanya kosong di request maupun anggota', async () => {
    // Arrange
    const req = createMockReq({
      body: { bank_tujuan: undefined, no_rekening_tujuan: undefined }
    });
    const res = createMockRes();
    const mockPinjaman = createMockPinjaman({
      anggota: {
        anggota_id: 1,
        user_id: 100,
        bank: null,
        no_rekening: null
      }
    });
    Pinjaman.findByPk.mockResolvedValue(mockPinjaman);

    // Action
    await pinjamanController.cairkanPinjaman(req, res);

    // Assert
    expect(mockTx.rollback).toHaveBeenCalledTimes(1);
    expect(mockTx.commit).not.toHaveBeenCalled();
    expect(Pencairan.create).not.toHaveBeenCalled();
    expect(mockPinjaman.update).not.toHaveBeenCalled();
    expect(Angsuran.create).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({
      message: 'Bank tujuan dan nomor rekening tujuan wajib diisi sebelum pencairan.'
    });
  });

  test('PNJ-CAIR-21: menolak dengan 400 dan rollback jika bank dan rekening hanya berisi whitespace di request dan anggota', async () => {
    // Arrange
    const req = createMockReq({
      body: { bank_tujuan: '   ', no_rekening_tujuan: '   ' }
    });
    const res = createMockRes();
    const mockPinjaman = createMockPinjaman({
      anggota: {
        anggota_id: 1,
        user_id: 100,
        bank: '  ',
        no_rekening: ''
      }
    });
    Pinjaman.findByPk.mockResolvedValue(mockPinjaman);

    // Action
    await pinjamanController.cairkanPinjaman(req, res);

    // Assert
    expect(mockTx.rollback).toHaveBeenCalledTimes(1);
    expect(mockTx.commit).not.toHaveBeenCalled();
    expect(Pencairan.create).not.toHaveBeenCalled();
    expect(mockPinjaman.update).not.toHaveBeenCalled();
    expect(Angsuran.create).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({
      message: 'Bank tujuan dan nomor rekening tujuan wajib diisi sebelum pencairan.'
    });
  });

  test('PNJ-CAIR-22: menggunakan fallback data anggota yang di-trim saat request hanya mengirim whitespace', async () => {
    // Arrange
    const req = createMockReq({
      body: { bank_tujuan: '   ', no_rekening_tujuan: '  \t ' }
    });
    const res = createMockRes();
    const mockPinjaman = createMockPinjaman({
      tenor: 2,
      anggota: {
        anggota_id: 1,
        user_id: 100,
        bank: '  BNI Syariah  ',
        no_rekening: ' 0123456789 ',
        user: { user_id: 100, email: 'budi@unand.ac.id' }
      }
    });
    Pinjaman.findByPk.mockResolvedValue(mockPinjaman);
    SystemSettings.findOne.mockResolvedValue({ setting_value: '0.8' });

    // Action
    await pinjamanController.cairkanPinjaman(req, res);

    // Assert
    expect(Pencairan.create).toHaveBeenCalledWith(
      expect.objectContaining({
        bank_tujuan: 'BNI Syariah',
        no_rekening_tujuan: '0123456789'
      }),
      { transaction: mockTx }
    );
    expect(mockTx.commit).toHaveBeenCalledTimes(1);
    expect(mockTx.rollback).not.toHaveBeenCalled();
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        message: 'Pinjaman berhasil dicairkan.',
        pinjaman: mockPinjaman,
        ringkasan_pencairan: expect.any(Object)
      })
    );
  });

  test('PNJ-CAIR-23: pencairan normal tetap berhasil dan menyimpan data bank serta rekening dari request setelah trim', async () => {
    // Arrange
    const req = createMockReq({
      body: { bank_tujuan: '  Bank Nagari  ', no_rekening_tujuan: ' 21000210123456 ' }
    });
    const res = createMockRes();
    const mockPinjaman = createMockPinjaman({ tenor: 2 });
    Pinjaman.findByPk.mockResolvedValue(mockPinjaman);
    SystemSettings.findOne.mockResolvedValue({ setting_value: '0.8' });

    // Action
    await pinjamanController.cairkanPinjaman(req, res);

    // Assert
    expect(Pencairan.create).toHaveBeenCalledWith(
      expect.objectContaining({
        bank_tujuan: 'Bank Nagari',
        no_rekening_tujuan: '21000210123456'
      }),
      { transaction: mockTx }
    );
    expect(mockTx.commit).toHaveBeenCalledTimes(1);
    expect(mockTx.rollback).not.toHaveBeenCalled();
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        message: 'Pinjaman berhasil dicairkan.',
        pinjaman: mockPinjaman,
        ringkasan_pencairan: expect.any(Object)
      })
    );
  });
});
