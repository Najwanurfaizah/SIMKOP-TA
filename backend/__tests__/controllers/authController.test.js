/**
 * ============================================================================
 * UNIT TEST: AuthController (login & register — OOP Pragmatis)
 * ============================================================================
 * Menggantikan services/authService.test.js setelah logika AuthService
 * disatukan langsung ke AuthController + Entity (User, Anggota, Role, Pendaftaran).
 * ============================================================================
 */

jest.mock('../../src/models', () => ({
  User: {
    findByEmail: jest.fn(),
    findByEmailWithSecret: jest.fn(),
    findByIdWithDetails: jest.fn(),
    findByIdWithSecret: jest.fn(),
    findByVerificationToken: jest.fn(),
    findByResetToken: jest.fn(),
    create: jest.fn()
  },
  Anggota: {
    findByNipNik: jest.fn(),
    findByNipNikWithSecret: jest.fn(),
    create: jest.fn()
  },
  Role: {
    findByName: jest.fn()
  },
  Pendaftaran: {
    create: jest.fn()
  },
  AktivasiAkun: {
    findOne: jest.fn()
  },
  sequelize: {
    transaction: jest.fn()
  }
}));

jest.mock('../../src/helpers/passwordHelper', () => ({
  hash: jest.fn(),
  compare: jest.fn()
}));

jest.mock('../../src/helpers/tokenHelper', () => ({
  generateJWT: jest.fn(),
  generateRandomToken: jest.fn(),
  hashToken: jest.fn(),
  generateVerificationExpiresAt: jest.fn(),
  generateResetExpiresAt: jest.fn()
}));

jest.mock('../../src/adapters/emailAdapter', () => ({
  sendVerificationEmail: jest.fn(),
  sendTrackingLinkEmail: jest.fn(),
  sendResetPasswordEmail: jest.fn()
}));

jest.mock('../../src/helpers/activityLogHelper', () => ({
  logActivity: jest.fn().mockResolvedValue(undefined)
}));

const { User, Anggota, Role, Pendaftaran, sequelize } = require('../../src/models');
const passwordHelper = require('../../src/helpers/passwordHelper');
const tokenHelper = require('../../src/helpers/tokenHelper');
const emailAdapter = require('../../src/adapters/emailAdapter');
const authController = require('../../src/controllers/authController');

const createMockRes = () => {
  const res = {};
  res.status = jest.fn().mockReturnValue(res);
  res.json = jest.fn().mockReturnValue(res);
  return res;
};

describe('AuthController', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('login(req, res)', () => {
    const createMockAnggota = (overrides = {}) => ({
      anggota_id: 1,
      user_id: 10,
      no_anggota: 'A0001',
      nip_nik: '198501012010011001',
      nama_lengkap: 'Budi Santoso',
      status_kepegawaian: 'pns',
      status_keanggotaan: 'aktif',
      ...overrides
    });

    const createMockUser = (overrides = {}) => ({
      user_id: 10,
      role_id: 1,
      email: 'anggota@unand.ac.id',
      password: '$2a$12$hashedpasswordmock',
      nama_lengkap: 'Budi Santoso',
      is_active: true,
      email_verified_at: new Date('2026-01-01T00:00:00Z'),
      userRole: { role_id: 1, nama_role: 'ANGGOTA' },
      anggota: null,
      update: jest.fn().mockResolvedValue(undefined),
      ...overrides
    });

    test('AUTH-LGN-01: login valid menggunakan email dengan normalisasi trim dan lowercase', async () => {
      const mockAnggota = createMockAnggota();
      const mockUser = createMockUser({ anggota: mockAnggota });
      User.findByEmailWithSecret.mockResolvedValue(mockUser);
      passwordHelper.compare.mockResolvedValue(true);
      tokenHelper.generateJWT.mockReturnValue('mock-jwt-email');

      const res = createMockRes();
      await authController.login({ body: { identifier: '  Anggota@UNAND.ac.id  ', password: 'password123' } }, res);

      expect(User.findByEmailWithSecret).toHaveBeenCalledWith('anggota@unand.ac.id');
      expect(mockUser.update).toHaveBeenCalledWith(expect.objectContaining({ last_login: expect.any(Date) }));
      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ token: 'mock-jwt-email' }));
    });

    test('AUTH-LGN-02: login valid menggunakan NIP/NIK dengan spasi tepi', async () => {
      const mockUser = createMockUser();
      const mockAnggota = createMockAnggota({ user: mockUser });
      Anggota.findByNipNikWithSecret.mockResolvedValue(mockAnggota);
      passwordHelper.compare.mockResolvedValue(true);
      tokenHelper.generateJWT.mockReturnValue('mock-jwt-nip');

      const res = createMockRes();
      await authController.login({ body: { identifier: '  198501012010011001  ', password: 'password123' } }, res);

      expect(Anggota.findByNipNikWithSecret).toHaveBeenCalledWith('198501012010011001');
      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ token: 'mock-jwt-nip' }));
    });

    test('AUTH-LGN-03: login valid pengurus tanpa record anggota', async () => {
      const mockUser = createMockUser({ role_id: 2, userRole: { role_id: 2, nama_role: 'BENDAHARA' }, anggota: null });
      User.findByEmailWithSecret.mockResolvedValue(mockUser);
      passwordHelper.compare.mockResolvedValue(true);
      tokenHelper.generateJWT.mockReturnValue('mock-jwt-bendahara');

      const res = createMockRes();
      await authController.login({ body: { identifier: 'bendahara@simkop.com', password: 'password123' } }, res);

      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ token: 'mock-jwt-bendahara' }));
    });

    test.each([
      ['identifier kosong', '', 'password123'],
      ['identifier null', null, 'password123'],
      ['identifier undefined', undefined, 'password123'],
      ['identifier whitespace', '   ', 'password123'],
      ['password kosong', 'anggota@unand.ac.id', ''],
      ['password null', 'anggota@unand.ac.id', null],
      ['password undefined', 'anggota@unand.ac.id', undefined]
    ])('AUTH-LGN-04..06: menolak %s dengan 400', async (_label, identifier, password) => {
      const res = createMockRes();
      await authController.login({ body: { identifier, password } }, res);
      expect(res.status).toHaveBeenCalledWith(400);
    });

    test('AUTH-LGN-07: user tidak ditemukan via email -> 401', async () => {
      User.findByEmailWithSecret.mockResolvedValue(null);
      const res = createMockRes();
      await authController.login({ body: { identifier: 'missing@unand.ac.id', password: 'password123' } }, res);
      expect(res.status).toHaveBeenCalledWith(401);
    });

    test('AUTH-LGN-08: anggota tidak ditemukan via NIP/NIK -> 401', async () => {
      Anggota.findByNipNikWithSecret.mockResolvedValue(null);
      const res = createMockRes();
      await authController.login({ body: { identifier: '999999', password: 'password123' } }, res);
      expect(res.status).toHaveBeenCalledWith(401);
    });

    test('AUTH-LGN-09: anggota ada tetapi user null -> 401', async () => {
      Anggota.findByNipNikWithSecret.mockResolvedValue(createMockAnggota({ user: null }));
      const res = createMockRes();
      await authController.login({ body: { identifier: '198501012010011001', password: 'password123' } }, res);
      expect(res.status).toHaveBeenCalledWith(401);
    });

    test('AUTH-LGN-10: password tidak cocok -> 401', async () => {
      User.findByEmailWithSecret.mockResolvedValue(createMockUser({ anggota: createMockAnggota() }));
      passwordHelper.compare.mockResolvedValue(false);
      const res = createMockRes();
      await authController.login({ body: { identifier: 'anggota@unand.ac.id', password: 'wrong' } }, res);
      expect(res.status).toHaveBeenCalledWith(401);
    });

    test('AUTH-LGN-11: user tidak aktif -> 403', async () => {
      User.findByEmailWithSecret.mockResolvedValue(createMockUser({ is_active: false, anggota: createMockAnggota() }));
      passwordHelper.compare.mockResolvedValue(true);
      const res = createMockRes();
      await authController.login({ body: { identifier: 'anggota@unand.ac.id', password: 'password123' } }, res);
      expect(res.status).toHaveBeenCalledWith(403);
    });

    test.each(['nonaktif', 'menunggu_pembayaran', 'menunggu_verifikasi', 'ditolak', 'mengundurkan_diri'])(
      'AUTH-LGN-12..13: anggota status "%s" -> 403',
      async (status_keanggotaan) => {
        User.findByEmailWithSecret.mockResolvedValue(createMockUser({ anggota: createMockAnggota({ status_keanggotaan }) }));
        passwordHelper.compare.mockResolvedValue(true);
        const res = createMockRes();
        await authController.login({ body: { identifier: 'anggota@unand.ac.id', password: 'password123' } }, res);
        expect(res.status).toHaveBeenCalledWith(403);
      }
    );

    test('AUTH-LGN-14: error DB pencarian user -> 500', async () => {
      User.findByEmailWithSecret.mockRejectedValue(new Error('DB down'));
      const res = createMockRes();
      await authController.login({ body: { identifier: 'anggota@unand.ac.id', password: 'password123' } }, res);
      expect(res.status).toHaveBeenCalledWith(500);
    });

    test('AUTH-LGN-15: error update last_login tidak memanggil generateJWT -> 500', async () => {
      const mockUser = createMockUser({ anggota: createMockAnggota() });
      mockUser.update.mockRejectedValue(new Error('Update failed'));
      User.findByEmailWithSecret.mockResolvedValue(mockUser);
      passwordHelper.compare.mockResolvedValue(true);
      const res = createMockRes();
      await authController.login({ body: { identifier: 'anggota@unand.ac.id', password: 'password123' } }, res);
      expect(tokenHelper.generateJWT).not.toHaveBeenCalled();
      expect(res.status).toHaveBeenCalledWith(500);
    });

    test('AUTH-LGN-16: error generateJWT -> 500', async () => {
      User.findByEmailWithSecret.mockResolvedValue(createMockUser({ anggota: createMockAnggota() }));
      passwordHelper.compare.mockResolvedValue(true);
      tokenHelper.generateJWT.mockImplementation(() => { throw new Error('JWT error'); });
      const res = createMockRes();
      await authController.login({ body: { identifier: 'anggota@unand.ac.id', password: 'password123' } }, res);
      expect(res.status).toHaveBeenCalledWith(500);
    });
  });

  describe('register(req, res)', () => {
    const validPayload = {
      email: '  Calon@UNAND.ac.id  ',
      password: 'password123',
      nama_lengkap: 'Siti Aminah',
      nip_nik: '  199001012020012001  ',
      status_kepegawaian: 'pns'
    };

    const createTx = () => ({
      finished: false,
      commit: jest.fn().mockImplementation(async function () { this.finished = true; }),
      rollback: jest.fn().mockImplementation(async function () { this.finished = true; })
    });

    beforeEach(() => {
      User.findByEmail.mockResolvedValue(null);
      Anggota.findByNipNik.mockResolvedValue(null);
      Role.findByName.mockResolvedValue({ role_id: 1, nama_role: 'ANGGOTA' });
      passwordHelper.hash.mockResolvedValue('hashed-pass');
      tokenHelper.generateRandomToken.mockReturnValue('raw-token');
      tokenHelper.hashToken.mockReturnValue('hashed-token');
      tokenHelper.generateVerificationExpiresAt.mockReturnValue(new Date('2026-12-22T00:00:00Z'));
      tokenHelper.generateJWT.mockReturnValue('jwt-token');
      User.create.mockResolvedValue({ user_id: 50, email: 'calon@unand.ac.id' });
      Anggota.create.mockResolvedValue({ anggota_id: 60, nip_nik: '199001012020012001', nama_lengkap: 'Siti Aminah', status_kepegawaian: 'pns' });
      Pendaftaran.create.mockResolvedValue({ pendaftaran_id: 70 });
      emailAdapter.sendVerificationEmail.mockResolvedValue(true);
      emailAdapter.sendTrackingLinkEmail.mockResolvedValue(true);
    });

    test('AUTH-REG-01: registrasi valid PNS commit transaksi dan mengirim email -> 201', async () => {
      const tx = createTx();
      sequelize.transaction.mockResolvedValue(tx);
      const res = createMockRes();
      await authController.register({ body: validPayload }, res);

      expect(User.findByEmail).toHaveBeenCalledWith('calon@unand.ac.id', tx);
      expect(Anggota.findByNipNik).toHaveBeenCalledWith('199001012020012001', tx);
      expect(tx.commit).toHaveBeenCalled();
      expect(tx.rollback).not.toHaveBeenCalled();
      expect(res.status).toHaveBeenCalledWith(201);
      expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ email_sent: true, token: 'jwt-token' }));
    });

    test('AUTH-REG-02: email verifikasi gagal tetap 201 dengan email_sent false', async () => {
      const tx = createTx();
      sequelize.transaction.mockResolvedValue(tx);
      emailAdapter.sendVerificationEmail.mockResolvedValue(false);
      const res = createMockRes();
      await authController.register({ body: { ...validPayload, status_kepegawaian: 'non_pns' } }, res);

      expect(res.status).toHaveBeenCalledWith(201);
      expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ email_sent: false }));
    });

    test('AUTH-REG-03: kegagalan sendTrackingLinkEmail (non-blocking) tidak menggagalkan registrasi', async () => {
      const tx = createTx();
      sequelize.transaction.mockResolvedValue(tx);
      emailAdapter.sendTrackingLinkEmail.mockRejectedValue(new Error('SMTP timeout'));
      const res = createMockRes();
      await authController.register({ body: validPayload }, res);
      expect(res.status).toHaveBeenCalledWith(201);
    });

    test.each([
      ['email kosong', { email: '' }],
      ['email spasi', { email: '   ' }],
      ['password kosong', { password: '' }],
      ['nama_lengkap kosong', { nama_lengkap: '' }],
      ['nip_nik kosong', { nip_nik: '' }],
      ['status_kepegawaian kosong', { status_kepegawaian: '' }]
    ])('AUTH-REG-04: %s ditolak 400 dan rollback', async (_label, override) => {
      const tx = createTx();
      sequelize.transaction.mockResolvedValue(tx);
      const res = createMockRes();
      await authController.register({ body: { ...validPayload, ...override } }, res);
      expect(tx.rollback).toHaveBeenCalled();
      expect(res.status).toHaveBeenCalledWith(400);
    });

    test('AUTH-REG-05: password 7 karakter ditolak 400', async () => {
      const tx = createTx();
      sequelize.transaction.mockResolvedValue(tx);
      const res = createMockRes();
      await authController.register({ body: { ...validPayload, password: '1234567' } }, res);
      expect(tx.rollback).toHaveBeenCalled();
      expect(res.status).toHaveBeenCalledWith(400);
    });

    test('AUTH-REG-06: password tepat 8 karakter lolos -> 201', async () => {
      const tx = createTx();
      sequelize.transaction.mockResolvedValue(tx);
      const res = createMockRes();
      await authController.register({ body: { ...validPayload, password: '12345678' } }, res);
      expect(res.status).toHaveBeenCalledWith(201);
    });

    test('AUTH-REG-07: status_kepegawaian tidak valid -> 400', async () => {
      const tx = createTx();
      sequelize.transaction.mockResolvedValue(tx);
      const res = createMockRes();
      await authController.register({ body: { ...validPayload, status_kepegawaian: 'kontrak' } }, res);
      expect(res.status).toHaveBeenCalledWith(400);
    });

    test('AUTH-REG-08: email sudah terdaftar -> 409 dan rollback', async () => {
      const tx = createTx();
      sequelize.transaction.mockResolvedValue(tx);
      User.findByEmail.mockResolvedValue({ user_id: 1 });
      const res = createMockRes();
      await authController.register({ body: validPayload }, res);
      expect(tx.rollback).toHaveBeenCalled();
      expect(res.status).toHaveBeenCalledWith(409);
    });

    test('AUTH-REG-09: NIP/NIK sudah terdaftar -> 409 dan rollback', async () => {
      const tx = createTx();
      sequelize.transaction.mockResolvedValue(tx);
      Anggota.findByNipNik.mockResolvedValue({ anggota_id: 1 });
      const res = createMockRes();
      await authController.register({ body: validPayload }, res);
      expect(tx.rollback).toHaveBeenCalled();
      expect(res.status).toHaveBeenCalledWith(409);
    });

    test('AUTH-REG-10: role ANGGOTA belum tersedia -> 500 dan rollback', async () => {
      const tx = createTx();
      sequelize.transaction.mockResolvedValue(tx);
      Role.findByName.mockResolvedValue(null);
      const res = createMockRes();
      await authController.register({ body: validPayload }, res);
      expect(tx.rollback).toHaveBeenCalled();
      expect(res.status).toHaveBeenCalledWith(500);
    });

    test('AUTH-REG-11: error DB saat membuat pendaftaran melakukan rollback dan tidak mengirim email', async () => {
      const tx = createTx();
      sequelize.transaction.mockResolvedValue(tx);
      Pendaftaran.create.mockRejectedValue(new Error('DB write error'));
      const res = createMockRes();
      await authController.register({ body: validPayload }, res);
      expect(tx.rollback).toHaveBeenCalled();
      expect(emailAdapter.sendVerificationEmail).not.toHaveBeenCalled();
      expect(res.status).toHaveBeenCalledWith(500);
    });

    test('AUTH-REG-12: error pasca-commit (JWT gagal) tidak memanggil rollback', async () => {
      const tx = createTx();
      sequelize.transaction.mockResolvedValue(tx);
      tokenHelper.generateJWT.mockImplementation(() => { throw new Error('JWT fail'); });
      const res = createMockRes();
      await authController.register({ body: validPayload }, res);
      expect(tx.commit).toHaveBeenCalled();
      expect(tx.rollback).not.toHaveBeenCalled();
      expect(res.status).toHaveBeenCalledWith(500);
    });
  });
});
