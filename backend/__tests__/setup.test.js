const { createMockReq, createMockRes, createMockNext } = require('./helpers/mockExpress');

describe('Verifikasi Setup Infrastruktur Jest SIMKOP', () => {
  let mockAsyncDependency;

  beforeEach(() => {
    mockAsyncDependency = jest.fn();
  });

  describe('Konfigurasi environment testing terisolasi', () => {
    test('NODE_ENV dan variabel environment dummy test aktif tanpa koneksi eksternal', () => {
      expect(process.env.NODE_ENV).toBe('test');
      expect(process.env.DB_NAME).toBe('db_simkop_unit_test_mock');
      expect(process.env.JWT_SECRET).toBe('simkop-unit-test-jwt-secret');
      expect(process.env.MIDTRANS_IS_PRODUCTION).toBe('false');
    });
  });

  describe('Kemampuan mocking Jest (jest.fn, mockResolvedValue, mockRejectedValue)', () => {
    test('mockResolvedValue mengembalikan nilai async yang diharapkan', async () => {
      mockAsyncDependency.mockResolvedValue({ ok: true });

      const result = await mockAsyncDependency('arg-1');

      expect(mockAsyncDependency).toHaveBeenCalledTimes(1);
      expect(mockAsyncDependency).toHaveBeenCalledWith('arg-1');
      expect(result).toEqual({ ok: true });
    });

    test('mockRejectedValue melempar error async yang diharapkan', async () => {
      mockAsyncDependency.mockRejectedValue(new Error('Simulated dependency failure'));

      await expect(mockAsyncDependency()).rejects.toThrow('Simulated dependency failure');
    });
  });

  describe('Helper mockExpress (req, res, next)', () => {
    test('createMockReq, createMockRes, dan createMockNext mendukung chaining res.status().json()', () => {
      const req = createMockReq({ body: { sample: 'ok' }, params: { id: '1' } });
      const res = createMockRes();
      const next = createMockNext();

      res.status(200).json({ received: req.body.sample, id: req.params.id });
      next();

      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith({ received: 'ok', id: '1' });
      expect(next).toHaveBeenCalledTimes(1);
    });
  });
});
