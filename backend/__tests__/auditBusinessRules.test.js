/**
 * ============================================================================
 * UNIT TEST: Validasi Aturan Bisnis Aktual KPRI FT UNAND (Audit SIMKOP)
 * ============================================================================
 * Menguji seluruh skenario wajib hasil validasi proses bisnis aktual:
 * 1. Angsuran Rp10.000.000 tenor 10 bulan -> pokok Rp1.000.000 + jasa Rp80.000
 * 2. Pelunasan dipercepat setelah 3 angsuran -> sisa pokok Rp7.000.000, jasa=0, denda=0
 * 3. Pengaman angsuran parsial pada pelunasan dipercepat
 * 4. Perpanjangan pinjaman -> potongan hanya sisa pokok, jasa periode belum berjalan = 0
 * 5. Laporan pendapatan jasa -> hanya menghitung jasa aktual yang diterima
 * 6. Pembayaran awal pendaftaran Rp150.000 (Pokok Rp100.000 + Wajib Rp50.000) & settlement atomik
 * 7. Cron tidak lagi otomatis menandai angsuran menjadi terlambat & default Simpanan Wajib Rp50.000
 * 8. Pengunduran diri anggota sebelum 6 bulan -> tetap dapat diproses (Pokok + seluruh Wajib)
 * 9. Buku Anggota -> tidak ada referensi Simpanan Sukarela
 */

jest.mock('../src/models', () => ({
  Pinjaman: {
    findOne: jest.fn(),
    findByPk: jest.fn(),
    findAll: jest.fn(),
    count: jest.fn(),
    create: jest.fn(),
    update: jest.fn()
  },
  Anggota: {
    findOne: jest.fn(),
    findByPk: jest.fn(),
    findAll: jest.fn()
  },
  Angsuran: {
    count: jest.fn(),
    findAll: jest.fn(),
    create: jest.fn(),
    update: jest.fn()
  },
  Pencairan: {
    create: jest.fn()
  },
  Simpanan: {
    findOne: jest.fn(),
    findByPk: jest.fn(),
    findAll: jest.fn(),
    sum: jest.fn(),
    count: jest.fn(),
    create: jest.fn()
  },
  Pendaftaran: {
    findOne: jest.fn()
  },
  PengunduranDiri: {
    findOne: jest.fn(),
    create: jest.fn()
  },
  Transaksi: {
    findOne: jest.fn(),
    create: jest.fn()
  },
  User: {
    findByPk: jest.fn(),
    findAll: jest.fn()
  },
  Notifikasi: {
    create: jest.fn()
  },
  SystemSettings: {
    findOne: jest.fn()
  },
  sequelize: {
    transaction: jest.fn()
  }
}));

jest.mock('../src/adapters/emailAdapter', () => ({
  sendNotificationEmail: jest.fn().mockResolvedValue(true),
  sendTrackingLinkEmail: jest.fn().mockResolvedValue(true)
}));

jest.mock('../src/helpers/activityLogHelper', () => ({
  logActivity: jest.fn().mockResolvedValue(undefined)
}));

jest.mock('../src/adapters/midtransAdapter', () => ({
  createTransaction: jest.fn(),
  verifyNotification: jest.fn(),
  getTransactionStatus: jest.fn()
}));

jest.mock('../src/config/midtrans', () => ({
  coreApi: {
    transaction: {
      status: jest.fn()
    }
  }
}));

jest.mock('node-cron', () => ({
  schedule: jest.fn()
}));

const cron = require('node-cron');
const {
  Pinjaman,
  Anggota,
  Angsuran,
  Pencairan,
  Simpanan,
  Pendaftaran,
  PengunduranDiri,
  Transaksi,
  User,
  Notifikasi,
  SystemSettings,
  sequelize
} = require('../src/models');
const { createTransaction } = require('../src/adapters/midtransAdapter');
const pinjamanController = require('../src/controllers/pinjamanController');
const laporanController = require('../src/controllers/laporanController');
const pembayaranController = require('../src/controllers/pembayaranController');
const pengunduranDiriController = require('../src/controllers/pengunduranDiriController');
const anggotaController = require('../src/controllers/anggotaController');
const pendaftaranController = require('../src/controllers/pendaftaranController');
const { startCronJobs, generateMonthlySimpananWajib } = require('../src/helpers/cronHelper');

const createMockRes = () => {
  const res = {};
  res.status = jest.fn().mockReturnValue(res);
  res.json = jest.fn().mockReturnValue(res);
  return res;
};

describe('Audit Aturan Bisnis Aktual KPRI FT UNAND', () => {
  let mockTx;

  beforeEach(() => {
    jest.clearAllMocks();
    mockTx = {
      commit: jest.fn().mockResolvedValue(undefined),
      rollback: jest.fn().mockResolvedValue(undefined),
      finished: false
    };
    sequelize.transaction.mockResolvedValue(mockTx);
    Notifikasi.create.mockResolvedValue({});
  });

  test('1. Perhitungan angsuran Rp10.000.000 tenor 10 bulan -> pokok Rp1.000.000, jasa Rp80.000, total Rp1.080.000', async () => {
    const mockPinjaman = {
      pinjaman_id: 101,
      anggota_id: 5,
      nomor_pinjaman: 'PNJ-2026-00101',
      jenis_pinjaman: 'berikutnya',
      jumlah_pinjaman: '10000000.00',
      tenor: 10,
      status: 'disetujui_ketua',
      anggota: { user_id: 50, nama_lengkap: 'Budi Santoso', bank: 'BNI', no_rekening: '123456', user: { user_id: 50, email: 'budi@unand.ac.id' } },
      update: jest.fn().mockResolvedValue(undefined)
    };

    Pinjaman.findByPk.mockResolvedValue(mockPinjaman);
    SystemSettings.findOne.mockResolvedValue({ setting_value: '0.8' });
    Pencairan.create.mockResolvedValue({});
    Angsuran.create.mockResolvedValue({});

    const req = {
      params: { id: 101 },
      body: { bank_tujuan: 'BNI', no_rekening_tujuan: '123456' },
      file: { filename: 'bukti.png' },
      user: { user_id: 2, role: 'bendahara' }
    };
    const res = createMockRes();

    await pinjamanController.cairkanPinjaman(req, res);

    expect(Angsuran.create).toHaveBeenCalledTimes(10);
    for (let i = 1; i <= 10; i++) {
      expect(Angsuran.create).toHaveBeenNthCalledWith(
        i,
        expect.objectContaining({
          angsuran_ke: i,
          jumlah_pokok: 1000000,
          jumlah_jasa: 80000,
          total_angsuran: 1080000,
          status: 'belum_bayar'
        }),
        { transaction: mockTx }
      );
    }
    expect(mockTx.commit).toHaveBeenCalledTimes(1);
  });

  test('2. Pelunasan dipercepat setelah 3 angsuran penuh -> bayar sisa pokok Rp7.000.000, jasa bulan 4-10 = Rp0, denda = 0', async () => {
    const mockPinjaman = {
      pinjaman_id: 101,
      nomor_pinjaman: 'PNJ-2026-00101',
      jumlah_pinjaman: '10000000.00',
      tenor: 10,
      status: 'dicairkan',
      anggota: { user_id: 50, nama_lengkap: 'Budi Santoso', user: { user_id: 50, email: 'budi@unand.ac.id' } },
      update: jest.fn().mockResolvedValue(undefined)
    };

    // 7 angsuran belum lunas (bulan 4 s.d. 10)
    const unpaid7 = Array.from({ length: 7 }, (_, idx) => ({
      angsuran_id: 200 + idx,
      angsuran_ke: idx + 4,
      jumlah_pokok: '1000000.00',
      jumlah_jasa: '80000.00',
      total_angsuran: '1080000.00',
      jumlah_dibayar: '0.00',
      status: 'belum_bayar',
      update: jest.fn().mockResolvedValue(undefined)
    }));

    Pinjaman.findByPk.mockResolvedValue(mockPinjaman);
    Angsuran.findAll.mockResolvedValue(unpaid7);

    const req = {
      params: { id: 101 },
      body: { payment_type: 'transfer_manual', tanggal_bayar: '2026-12-01' },
      user: { user_id: 2, role: 'bendahara' }
    };
    const res = createMockRes();

    await pinjamanController.pelunasanDipercepat(req, res);

    expect(mockTx.commit).toHaveBeenCalledTimes(1);
    expect(mockPinjaman.update).toHaveBeenCalledWith({ status: 'selesai' }, { transaction: mockTx });

    for (const ang of unpaid7) {
      expect(ang.update).toHaveBeenCalledWith(
        expect.objectContaining({
          jumlah_jasa: 0,
          total_angsuran: 1000000,
          jumlah_dibayar: 1000000,
          denda: 0,
          status: 'lunas',
          metode_pembayaran: 'transfer_manual'
        }),
        { transaction: mockTx }
      );
    }

    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        ringkasan_pelunasan: expect.objectContaining({
          sisa_pokok_dibayar: 7000000,
          jumlah_angsuran_ditutup: 7,
          jasa_tidak_dikenakan: 560000,
          denda: 0
        })
      })
    );
  });

  test('3. Pelunasan dipercepat menolak jika masih ada angsuran parsial (sebagian) agar tidak mengarang alokasi', async () => {
    const mockPinjaman = {
      pinjaman_id: 102,
      nomor_pinjaman: 'PNJ-2026-00102',
      status: 'dicairkan',
      anggota: { user_id: 50, nama_lengkap: 'Budi' }
    };
    Pinjaman.findByPk.mockResolvedValue(mockPinjaman);
    Angsuran.findAll.mockResolvedValue([
      { angsuran_id: 301, angsuran_ke: 4, jumlah_pokok: '1000000', jumlah_jasa: '80000', jumlah_dibayar: '500000', status: 'sebagian' }
    ]);

    const req = { params: { id: 102 }, body: {}, user: { user_id: 2, role: 'bendahara' } };
    const res = createMockRes();

    await pinjamanController.pelunasanDipercepat(req, res);

    expect(mockTx.rollback).toHaveBeenCalledTimes(1);
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        message: expect.stringContaining('berstatus sebagian')
      })
    );
  });

  test('4. Laporan pendapatan jasa hanya menghitung jasa aktual (jasa bulan belum berjalan = 0 tidak masuk pendapatan)', async () => {
    // 3 angsuran normal lunas (jasa 80.000 x 3 = 240.000) + 7 angsuran ditutup pelunasan dipercepat (jasa = 0)
    const angsuranData = [
      ...Array.from({ length: 3 }, (_, i) => ({
        angsuran_id: i + 1,
        jumlah_pokok: '1000000.00',
        jumlah_jasa: '80000.00',
        total_angsuran: '1080000.00',
        jumlah_dibayar: '1080000.00',
        status: 'lunas',
        tanggal_bayar: '2026-06-01'
      })),
      ...Array.from({ length: 7 }, (_, i) => ({
        angsuran_id: i + 4,
        jumlah_pokok: '1000000.00',
        jumlah_jasa: '0.00',
        total_angsuran: '1000000.00',
        jumlah_dibayar: '1000000.00',
        status: 'lunas',
        tanggal_bayar: '2026-07-01'
      }))
    ];

    Angsuran.findAll.mockResolvedValue(angsuranData);

    const req = { query: {} };
    const res = createMockRes();
    await laporanController.laporanAngsuran(req, res);

    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        summary: expect.objectContaining({
          totalPokokDiterima: 10000000,
          totalJasaDiterima: 240000,
          totalDiterima: 10240000,
          totalBelumBayar: 0,
          totalTerlambat: 0
        })
      })
    );
  });

  test('5. Pendaftaran membuat order Midtrans Rp150.000 (Simpanan Pokok Rp100.000 + Simpanan Wajib Rp50.000)', async () => {
    SystemSettings.findOne
      .mockResolvedValueOnce({ setting_value: '100000' }) // simpanan_pokok
      .mockResolvedValueOnce({ setting_value: '50000' }); // simpanan_wajib

    // Simpanan pokok belum lunas & belum pending; Simpanan wajib awal belum ada
    Simpanan.findOne
      .mockResolvedValueOnce(null) // pokok lunas
      .mockResolvedValueOnce(null) // pokok pending
      .mockResolvedValueOnce(null) // wajib periode
      .mockResolvedValueOnce(null); // wajib pending

    Simpanan.create
      .mockResolvedValueOnce({ simpanan_id: 701, anggota_id: 20, jenis: 'pokok', jumlah: 100000, status: 'pending' })
      .mockResolvedValueOnce({ simpanan_id: 702, anggota_id: 20, jenis: 'wajib', jumlah: 50000, periode: '2026-12', status: 'pending' });

    Transaksi.findOne.mockResolvedValue(null);
    createTransaction.mockResolvedValue({ token: 'snap-150k', redirect_url: 'https://midtrans/150k' });
    Transaksi.create.mockResolvedValue({ transaksi_id: 901 });

    const result = await pendaftaranController._processBayarSimpananPokok({
      anggota: { anggota_id: 20, nama_lengkap: 'Calon Baru' },
      userEmail: 'calon@unand.ac.id',
      userId: 88
    });

    expect(createTransaction).toHaveBeenCalledWith(
      expect.stringMatching(/^SIMPKOK-20-/),
      150000,
      expect.arrayContaining([
        expect.objectContaining({ price: 100000, name: 'Simpanan Pokok' }),
        expect.objectContaining({ price: 50000, name: expect.stringContaining('Simpanan Wajib Bulan Pertama') })
      ]),
      expect.any(Object)
    );
    expect(Transaksi.create).toHaveBeenCalledWith(
      expect.objectContaining({
        simpanan_id: 701,
        tipe: 'simpanan_pokok',
        jumlah: 150000
      }),
      { transaction: null }
    );
    expect(result.totalPembayaranAwal).toBe(150000);
  });

  test('6. Settlement pendaftaran Rp150.000 melunaskan Simpanan Pokok & Simpanan Wajib bulan pertama secara atomik (idempotent)', async () => {
    const mockTransaksi = {
      transaksi_id: 901,
      user_id: 88,
      simpanan_id: 701,
      tipe: 'simpanan_pokok',
      jumlah: '150000.00',
      midtrans_order_id: 'SIMPKOK-20-12345',
      status: 'pending',
      payment_type: 'qris',
      update: jest.fn().mockImplementation(async (data) => {
        mockTransaksi.status = data.status;
      })
    };
    const mockSimpananPokok = {
      simpanan_id: 701,
      anggota_id: 20,
      jenis: 'pokok',
      jumlah: '100000.00',
      status: 'pending',
      update: jest.fn().mockResolvedValue(undefined)
    };
    const mockSimpananWajib = {
      simpanan_id: 702,
      anggota_id: 20,
      jenis: 'wajib',
      jumlah: '50000.00',
      periode: '2026-12',
      status: 'pending',
      update: jest.fn().mockResolvedValue(undefined)
    };
    const mockPendaftaran = {
      pendaftaran_id: 30,
      anggota_id: 20,
      status_pendaftaran: 'menunggu_pembayaran',
      update: jest.fn().mockResolvedValue(undefined)
    };

    Transaksi.findOne.mockResolvedValue(mockTransaksi);
    Simpanan.findByPk.mockResolvedValue(mockSimpananPokok);
    Simpanan.findOne.mockResolvedValue(mockSimpananWajib);
    Anggota.findByPk.mockResolvedValue({ anggota_id: 20 });
    Pendaftaran.findOne.mockResolvedValue(mockPendaftaran);
    User.findByPk.mockResolvedValue({ user_id: 88, email: 'calon@unand.ac.id' });

    const payload = {
      order_id: 'SIMPKOK-20-12345',
      transaction_id: 'trx-mid-1',
      transaction_status: 'settlement',
      payment_type: 'qris',
      status_code: '200',
      gross_amount: '150000.00'
    };

    await pembayaranController.processPaymentStatus(payload);

    expect(mockSimpananPokok.update).toHaveBeenCalledWith(
      expect.objectContaining({ status: 'lunas' }),
      { transaction: mockTx }
    );
    expect(mockSimpananWajib.update).toHaveBeenCalledWith(
      expect.objectContaining({ status: 'lunas', periode: '2026-12' }),
      { transaction: mockTx }
    );
    expect(mockPendaftaran.update).toHaveBeenCalledWith(
      { status_pendaftaran: 'menunggu_verifikasi' },
      { transaction: mockTx }
    );
    expect(mockTx.commit).toHaveBeenCalledTimes(1);

    // Panggilan webhook kedua (idempotency): tidak boleh memproses ulang
    await pembayaranController.processPaymentStatus(payload);
    expect(mockSimpananPokok.update).toHaveBeenCalledTimes(1);
    expect(mockSimpananWajib.update).toHaveBeenCalledTimes(1);
  });

  test('7. Cron tidak lagi mendaftarkan job otomatis status terlambat & default Simpanan Wajib = Rp50.000', async () => {
    startCronJobs();
    // Hanya 2 cron aktif (Simpanan Wajib bulanan + pengingat jatuh tempo H-7/H-3), bukan 3 (overdue terlambat dinonaktifkan)
    expect(cron.schedule).toHaveBeenCalledTimes(2);
    const schedules = cron.schedule.mock.calls.map(c => c[0]);
    expect(schedules).not.toContain('0 1 * * *');

    // Uji default nominal Simpanan Wajib = 50000 saat setting kosong
    SystemSettings.findOne.mockResolvedValue(null);
    Anggota.findAll.mockResolvedValue([{ anggota_id: 1, user_id: 10 }]);
    Simpanan.findOne.mockResolvedValue(null);
    Simpanan.create.mockResolvedValue({});

    const resCron = await generateMonthlySimpananWajib('2026-12');
    expect(resCron.nominal).toBe(50000);
    expect(Simpanan.create).toHaveBeenCalledWith(
      expect.objectContaining({
        jenis: 'wajib',
        jumlah: 50000,
        periode: '2026-12'
      })
    );
  });

  test('8. Pengunduran diri anggota sebelum 6 bulan tetap dapat diproses dan mengembalikan Pokok + seluruh Wajib', async () => {
    // Anggota baru bergabung 2 bulan yang lalu
    const twoMonthsAgo = new Date();
    twoMonthsAgo.setMonth(twoMonthsAgo.getMonth() - 2);

    Anggota.findOne.mockResolvedValue({
      anggota_id: 33,
      user_id: 330,
      nama_lengkap: 'Anggota Baru 2 Bulan',
      no_anggota: 'A0033',
      status_keanggotaan: 'aktif',
      isAktif: () => true,
      tanggal_bergabung: twoMonthsAgo,
      bank: 'Bank Nagari',
      no_rekening: '99887766'
    });
    PengunduranDiri.findOne.mockResolvedValue(null);
    Pinjaman.findAll.mockResolvedValue([]);
    Angsuran.findAll.mockResolvedValue([]);
    PengunduranDiri.create.mockResolvedValue({
      pengunduran_diri_id: 55,
      anggota_id: 33,
      alasan: 'Pindah tugas',
      status: 'diajukan',
      toJSON: () => ({ pengunduran_diri_id: 55, anggota_id: 33, alasan: 'Pindah tugas', status: 'diajukan' })
    });
    Simpanan.sum
      .mockResolvedValueOnce(100000) // pokok lunas
      .mockResolvedValueOnce(100000); // wajib lunas (2 bulan x 50.000)
    User.findAll.mockResolvedValue([]);

    const req = {
      body: {
        alasan: 'Pindah tugas',
        bank_pengembalian: 'Bank Nagari',
        no_rekening_pengembalian: '99887766',
        persetujuan_pemohon: true
      },
      user: { user_id: 330, role: 'anggota' }
    };
    const res = createMockRes();

    await pengunduranDiriController.ajukan(req, res);

    expect(res.status).toHaveBeenCalledWith(201);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        hak_pengembalian: expect.objectContaining({
          simpanan_pokok_lunas: 100000,
          simpanan_wajib_lunas: 100000,
          total_pengembalian: 200000
        })
      })
    );
  });

  test('9. Buku Anggota tidak lagi memuat field totalSimpananSukarela', async () => {
    Anggota.findOne.mockResolvedValue({ anggota_id: 12 });
    Anggota.findByPk.mockResolvedValue({ anggota_id: 12, nama_lengkap: 'Siti' });
    Simpanan.findAll.mockResolvedValue([
      { toJSON: () => ({ simpanan_id: 1, jenis: 'pokok', jumlah: '100000', status: 'lunas', transaksi: [] }) },
      { toJSON: () => ({ simpanan_id: 2, jenis: 'wajib', jumlah: '50000', status: 'lunas', transaksi: [] }) }
    ]);
    Pinjaman.findAll.mockResolvedValue([]);
    Angsuran.findAll.mockResolvedValue([]);

    const req = { user: { user_id: 120, role: 'anggota' }, query: {} };
    const res = createMockRes();

    await anggotaController.getBukuAnggotaSaya(req, res);

    const payload = res.json.mock.calls[0][0];
    expect(payload.ringkasan.totalSimpananPokok).toBe(100000);
    expect(payload.ringkasan.totalSimpananWajib).toBe(50000);
    expect(payload.ringkasan.totalSimpananLunas).toBe(150000);
    expect(payload.ringkasan).not.toHaveProperty('totalSimpananSukarela');
  });

  describe('Targeted Bug Fix — Final Validation (6 Skenario Wajib)', () => {
    test('Skenario 1 — Perpanjangan normal: Pinjaman baru Rp10.000.000, sisa pokok lama Rp7.000.000, dana risiko Rp100.000 -> transfer Rp2.900.000', async () => {
      const mockPinjaman = {
        pinjaman_id: 201,
        anggota_id: 5,
        nomor_pinjaman: 'PNJ-2026-00201',
        jenis_pinjaman: 'perpanjangan',
        pinjaman_sebelumnya_id: 101,
        jumlah_pinjaman: '10000000.00',
        sisa_pinjaman_lama: '7000000.00',
        dana_risiko: '100000.00',
        jumlah_ditransfer: '2900000.00',
        tenor: 10,
        status: 'disetujui_ketua',
        anggota: { user_id: 50, nama_lengkap: 'Budi', bank: 'BNI', no_rekening: '111222', user: { user_id: 50, email: 'budi@unand.ac.id' } },
        update: jest.fn().mockResolvedValue(undefined)
      };

      const unpaid7 = Array.from({ length: 7 }, (_, i) => ({
        angsuran_id: 500 + i,
        angsuran_ke: i + 4,
        jumlah_pokok: '1000000.00',
        jumlah_jasa: '80000.00',
        total_angsuran: '1080000.00',
        jumlah_dibayar: '0.00',
        status: 'belum_bayar',
        update: jest.fn().mockResolvedValue(undefined)
      }));

      Pinjaman.findByPk.mockResolvedValue(mockPinjaman);
      Angsuran.findAll.mockResolvedValue(unpaid7);
      SystemSettings.findOne.mockImplementation(async ({ where }) => {
        if (where?.setting_key === 'dana_risiko_persen') return { setting_value: '1' };
        return { setting_value: '0.8' };
      });
      Pencairan.create.mockResolvedValue({});
      Pinjaman.update.mockResolvedValue([1]);
      Angsuran.create.mockResolvedValue({});

      const req = {
        params: { id: 201 },
        body: { bank_tujuan: 'BNI', no_rekening_tujuan: '111222' },
        file: { filename: 'bukti-perpanjangan.png' },
        user: { user_id: 2, role: 'bendahara' }
      };
      const res = createMockRes();

      await pinjamanController.cairkanPinjaman(req, res);

      expect(Pencairan.create).toHaveBeenCalledWith(
        expect.objectContaining({
          pinjaman_id: 201,
          jumlah_pencairan: 2900000
        }),
        { transaction: mockTx }
      );
      expect(mockPinjaman.update).toHaveBeenCalledWith(
        expect.objectContaining({
          status: 'dicairkan',
          sisa_pinjaman_lama: 7000000,
          dana_risiko: 100000,
          jumlah_ditransfer: 2900000
        }),
        { transaction: mockTx }
      );
      for (const ang of unpaid7) {
        expect(ang.update).toHaveBeenCalledWith(
          expect.objectContaining({
            status: 'lunas',
            jumlah_jasa: 0,
            total_angsuran: 1000000,
            jumlah_dibayar: 1000000,
            denda: 0
          }),
          { transaction: mockTx }
        );
      }
      expect(mockTx.commit).toHaveBeenCalledTimes(1);
    });

    test('Skenario 2 — Pembayaran tambahan sebelum pencairan: snapshot lama Rp7.000.000, sisa pokok aktual Rp6.000.000, dana risiko Rp100.000 -> transfer Rp3.900.000', async () => {
      const mockPinjaman = {
        pinjaman_id: 202,
        anggota_id: 5,
        nomor_pinjaman: 'PNJ-2026-00202',
        jenis_pinjaman: 'perpanjangan',
        pinjaman_sebelumnya_id: 101,
        jumlah_pinjaman: '10000000.00',
        // Snapshot saat pengajuan (sebelum anggota bayar 1 angsuran tambahan Rp1.000.000)
        sisa_pinjaman_lama: '7000000.00',
        dana_risiko: '100000.00',
        jumlah_ditransfer: '2900000.00',
        tenor: 10,
        status: 'disetujui_ketua',
        anggota: { user_id: 50, nama_lengkap: 'Budi', bank: 'BNI', no_rekening: '111222', user: { user_id: 50, email: 'budi@unand.ac.id' } },
        update: jest.fn().mockResolvedValue(undefined)
      };

      // Kondisi aktual di DB saat pencairan: hanya 6 angsuran tersisa (Rp6.000.000 pokok)
      const unpaid6 = Array.from({ length: 6 }, (_, i) => ({
        angsuran_id: 600 + i,
        angsuran_ke: i + 5,
        jumlah_pokok: '1000000.00',
        jumlah_jasa: '80000.00',
        total_angsuran: '1080000.00',
        jumlah_dibayar: '0.00',
        status: 'belum_bayar',
        update: jest.fn().mockResolvedValue(undefined)
      }));

      Pinjaman.findByPk.mockResolvedValue(mockPinjaman);
      Angsuran.findAll.mockResolvedValue(unpaid6);
      SystemSettings.findOne.mockImplementation(async ({ where }) => {
        if (where?.setting_key === 'dana_risiko_persen') return { setting_value: '1' };
        return { setting_value: '0.8' };
      });
      Pencairan.create.mockResolvedValue({});
      Pinjaman.update.mockResolvedValue([1]);
      Angsuran.create.mockResolvedValue({});

      const req = {
        params: { id: 202 },
        body: { bank_tujuan: 'BNI', no_rekening_tujuan: '111222' },
        file: { filename: 'bukti-perpanjangan-2.png' },
        user: { user_id: 2, role: 'bendahara' }
      };
      const res = createMockRes();

      await pinjamanController.cairkanPinjaman(req, res);

      // Harus memakai kondisi aktual: 10.000.000 - 6.000.000 - 100.000 = 3.900.000
      expect(Pencairan.create).toHaveBeenCalledWith(
        expect.objectContaining({
          pinjaman_id: 202,
          jumlah_pencairan: 3900000
        }),
        { transaction: mockTx }
      );
      expect(mockPinjaman.update).toHaveBeenCalledWith(
        expect.objectContaining({
          status: 'dicairkan',
          sisa_pinjaman_lama: 6000000,
          dana_risiko: 100000,
          jumlah_ditransfer: 3900000
        }),
        { transaction: mockTx }
      );
      expect(mockTx.commit).toHaveBeenCalledTimes(1);
    });

    test('Skenario 3 — Angsuran berstatus sebagian saat pengajuan perpanjangan -> ditolak HTTP 400', async () => {
      const oldJoinDate = new Date();
      oldJoinDate.setFullYear(oldJoinDate.getFullYear() - 2);

      Anggota.findOne.mockResolvedValue({
        anggota_id: 5,
        nama_lengkap: 'Budi',
        status_keanggotaan: 'aktif',
        status_kepegawaian: 'pns',
        tanggal_bergabung: oldJoinDate
      });
      Simpanan.count.mockResolvedValue(12);
      Pinjaman.findOne
        .mockResolvedValueOnce(null) // pendingLoan
        .mockResolvedValueOnce({ pinjaman_id: 101, jenis_pinjaman: 'berikutnya', status: 'dicairkan' }); // activeLoan
      Pinjaman.count.mockResolvedValue(1); // completedLoansCount
      Angsuran.count.mockResolvedValue(3); // minimal 3 lunas terpenuhi
      Angsuran.findAll.mockResolvedValue([
        { angsuran_id: 701, angsuran_ke: 4, jumlah_pokok: '1000000', jumlah_jasa: '80000', jumlah_dibayar: '500000', status: 'sebagian' },
        { angsuran_id: 702, angsuran_ke: 5, jumlah_pokok: '1000000', jumlah_jasa: '80000', jumlah_dibayar: '0', status: 'belum_bayar' }
      ]);

      const req = {
        body: { jumlah_pinjaman: 10000000, tenor: 10, tujuan: 'Perpanjangan', persetujuan_pemohon: true },
        user: { user_id: 50, role: 'anggota' }
      };
      const res = createMockRes();

      await pinjamanController.ajukanPinjaman(req, res);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          message: expect.stringContaining('berstatus sebagian')
        })
      );
      expect(Pinjaman.create).not.toHaveBeenCalled();
    });

    test('Skenario 4 — Angsuran berubah menjadi sebagian setelah pengajuan -> pencairan ditolak & tidak ada perubahan data', async () => {
      const mockPinjaman = {
        pinjaman_id: 203,
        anggota_id: 5,
        nomor_pinjaman: 'PNJ-2026-00203',
        jenis_pinjaman: 'perpanjangan',
        pinjaman_sebelumnya_id: 101,
        jumlah_pinjaman: '10000000.00',
        sisa_pinjaman_lama: '7000000.00',
        dana_risiko: '100000.00',
        jumlah_ditransfer: '2900000.00',
        tenor: 10,
        status: 'disetujui_ketua',
        anggota: { user_id: 50, nama_lengkap: 'Budi', bank: 'BNI', no_rekening: '111222' },
        update: jest.fn().mockResolvedValue(undefined)
      };

      const partialAngsuran = {
        angsuran_id: 801,
        angsuran_ke: 4,
        jumlah_pokok: '1000000.00',
        jumlah_jasa: '80000.00',
        total_angsuran: '1080000.00',
        jumlah_dibayar: '500000.00',
        status: 'sebagian',
        update: jest.fn().mockResolvedValue(undefined)
      };

      Pinjaman.findByPk.mockResolvedValue(mockPinjaman);
      Angsuran.findAll.mockResolvedValue([partialAngsuran]);

      const req = {
        params: { id: 203 },
        body: { bank_tujuan: 'BNI', no_rekening_tujuan: '111222' },
        file: { filename: 'bukti-perpanjangan-3.png' },
        user: { user_id: 2, role: 'bendahara' }
      };
      const res = createMockRes();

      await pinjamanController.cairkanPinjaman(req, res);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          message: expect.stringContaining('berstatus sebagian')
        })
      );
      expect(mockTx.rollback).toHaveBeenCalledTimes(1);
      expect(mockTx.commit).not.toHaveBeenCalled();
      expect(Pencairan.create).not.toHaveBeenCalled();
      expect(mockPinjaman.update).not.toHaveBeenCalled();
      expect(Pinjaman.update).not.toHaveBeenCalled();
      expect(partialAngsuran.update).not.toHaveBeenCalled();
    });

    test('Skenario 5 — Laporan pembayaran sebagian: total Rp1.080.000, dibayar Rp500.000 -> totalDiterima +Rp500.000, totalBelumBayar +Rp580.000, pokok/jasa tetap 0', async () => {
      Angsuran.findAll.mockResolvedValue([
        {
          angsuran_id: 901,
          jumlah_pokok: '1000000.00',
          jumlah_jasa: '80000.00',
          total_angsuran: '1080000.00',
          jumlah_dibayar: '500000.00',
          status: 'sebagian'
        }
      ]);

      const req = { query: {} };
      const res = createMockRes();
      await laporanController.laporanAngsuran(req, res);

      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          summary: expect.objectContaining({
            totalDiterima: 500000,
            totalBelumBayar: 580000,
            totalPokokDiterima: 0,
            totalJasaDiterima: 0,
            totalTerlambat: 0
          })
        })
      );
    });

    test('Skenario 6 — Pencairan ganda: pengajuan yang sudah dicairkan tidak dapat dicairkan dua kali', async () => {
      const mockPinjaman = {
        pinjaman_id: 204,
        nomor_pinjaman: 'PNJ-2026-00204',
        status: 'dicairkan',
        update: jest.fn()
      };

      Pinjaman.findByPk.mockResolvedValue(mockPinjaman);

      const req = {
        params: { id: 204 },
        body: { bank_tujuan: 'BNI', no_rekening_tujuan: '111222' },
        file: { filename: 'bukti-dup.png' },
        user: { user_id: 2, role: 'bendahara' }
      };
      const res = createMockRes();

      await pinjamanController.cairkanPinjaman(req, res);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          message: expect.stringContaining('sudah dicairkan')
        })
      );
      expect(mockTx.rollback).toHaveBeenCalledTimes(1);
      expect(Pencairan.create).not.toHaveBeenCalled();
    });
  });

  describe('Final UI Consistency Fix — Preview & Pencairan Perpanjangan Aktual', () => {
    test('Preview normal: getPreviewPencairan mengembalikan kalkulasi server (Rp10.000.000 - Rp7.000.000 - Rp100.000 = Rp2.900.000)', async () => {
      Pinjaman.findByPk.mockResolvedValue({
        pinjaman_id: 301,
        nomor_pinjaman: 'PNJ-2026-00301',
        jenis_pinjaman: 'perpanjangan',
        pinjaman_sebelumnya_id: 101,
        jumlah_pinjaman: '10000000.00',
        sisa_pinjaman_lama: '7000000.00',
        dana_risiko: '100000.00',
        jumlah_ditransfer: '2900000.00',
        status: 'disetujui_ketua'
      });

      const unpaid7 = Array.from({ length: 7 }, (_, i) => ({
        angsuran_id: 1000 + i,
        angsuran_ke: i + 4,
        jumlah_pokok: '1000000.00',
        jumlah_jasa: '80000.00',
        jumlah_dibayar: '0.00',
        status: 'belum_bayar'
      }));
      Angsuran.findAll.mockResolvedValue(unpaid7);
      SystemSettings.findOne.mockResolvedValue({ setting_value: '1' });

      const req = { params: { id: 301 }, user: { user_id: 2, role: 'bendahara' } };
      const res = createMockRes();

      await pinjamanController.getPreviewPencairan(req, res);

      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          preview_pencairan: expect.objectContaining({
            jumlah_pinjaman_baru: 10000000,
            sisa_pokok_lama_aktual: 7000000,
            dana_risiko: 100000,
            jumlah_ditransfer_aktual: 2900000,
            has_partial_angsuran: false,
            snapshot_berubah: false
          })
        })
      );
    });

    test('Preview setelah anggota membayar angsuran tambahan: sisa pokok aktual Rp6.000.000, transfer Rp3.900.000, snapshot_berubah = true', async () => {
      Pinjaman.findByPk.mockResolvedValue({
        pinjaman_id: 302,
        nomor_pinjaman: 'PNJ-2026-00302',
        jenis_pinjaman: 'perpanjangan',
        pinjaman_sebelumnya_id: 101,
        jumlah_pinjaman: '10000000.00',
        sisa_pinjaman_lama: '7000000.00',
        dana_risiko: '100000.00',
        jumlah_ditransfer: '2900000.00',
        status: 'disetujui_ketua'
      });

      const unpaid6 = Array.from({ length: 6 }, (_, i) => ({
        angsuran_id: 1100 + i,
        angsuran_ke: i + 5,
        jumlah_pokok: '1000000.00',
        jumlah_jasa: '80000.00',
        jumlah_dibayar: '0.00',
        status: 'belum_bayar'
      }));
      Angsuran.findAll.mockResolvedValue(unpaid6);
      SystemSettings.findOne.mockResolvedValue({ setting_value: '1' });

      const req = { params: { id: 302 }, user: { user_id: 2, role: 'bendahara' } };
      const res = createMockRes();

      await pinjamanController.getPreviewPencairan(req, res);

      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          preview_pencairan: expect.objectContaining({
            jumlah_pinjaman_baru: 10000000,
            sisa_pokok_lama_aktual: 6000000,
            dana_risiko: 100000,
            jumlah_ditransfer_aktual: 3900000,
            snapshot_berubah: true
          })
        })
      );
    });

    test('Kondisi berubah setelah preview sebelum konfirmasi: backend abaikan nominal frontend, pakai aktual & kembalikan ringkasan_pencairan aktual', async () => {
      const mockPinjaman = {
        pinjaman_id: 303,
        anggota_id: 5,
        nomor_pinjaman: 'PNJ-2026-00303',
        jenis_pinjaman: 'perpanjangan',
        pinjaman_sebelumnya_id: 101,
        jumlah_pinjaman: '10000000.00',
        sisa_pinjaman_lama: '7000000.00',
        dana_risiko: '100000.00',
        jumlah_ditransfer: '2900000.00',
        tenor: 10,
        status: 'disetujui_ketua',
        anggota: { user_id: 50, nama_lengkap: 'Budi', bank: 'BNI', no_rekening: '111222', user: { user_id: 50, email: 'budi@unand.ac.id' } },
        update: jest.fn().mockResolvedValue(undefined)
      };

      const unpaid5 = Array.from({ length: 5 }, (_, i) => ({
        angsuran_id: 1200 + i,
        angsuran_ke: i + 6,
        jumlah_pokok: '1000000.00',
        jumlah_jasa: '80000.00',
        total_angsuran: '1080000.00',
        jumlah_dibayar: '0.00',
        status: 'belum_bayar',
        update: jest.fn().mockResolvedValue(undefined)
      }));

      Pinjaman.findByPk.mockResolvedValue(mockPinjaman);
      Angsuran.findAll.mockResolvedValue(unpaid5);
      SystemSettings.findOne.mockImplementation(async ({ where }) => {
        if (where?.setting_key === 'dana_risiko_persen') return { setting_value: '1' };
        return { setting_value: '0.8' };
      });
      Pencairan.create.mockResolvedValue({});
      Pinjaman.update.mockResolvedValue([1]);
      Angsuran.create.mockResolvedValue({});

      // Simulasi frontend/attacker mengirim nominal palsu pada body -> harus diabaikan oleh backend
      const req = {
        params: { id: 303 },
        body: {
          bank_tujuan: 'BNI',
          no_rekening_tujuan: '111222',
          jumlah_pencairan: 99999999,
          jumlah_ditransfer: 2900000
        },
        file: { filename: 'bukti-303.png' },
        user: { user_id: 2, role: 'bendahara' }
      };
      const res = createMockRes();

      await pinjamanController.cairkanPinjaman(req, res);

      // 10.000.000 - 5.000.000 - 100.000 = 4.900.000
      expect(Pencairan.create).toHaveBeenCalledWith(
        expect.objectContaining({ jumlah_pencairan: 4900000 }),
        { transaction: mockTx }
      );
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          ringkasan_pencairan: expect.objectContaining({
            jumlah_pinjaman_baru: 10000000,
            sisa_pinjaman_lama: 5000000,
            dana_risiko: 100000,
            jumlah_pencairan: 4900000,
            perubahan_dari_snapshot: true
          })
        })
      );
    });
  });
});
