/**
 * Global Jest setup untuk Unit Testing Backend SIMKOP.
 * Menetapkan variabel environment dummy khusus testing sebelum modul aplikasi dimuat,
 * sehingga dotenv tidak memakai kredensial development/production dan tidak terhubung
 * ke database, Midtrans, maupun SMTP sungguhan.
 */
process.env.NODE_ENV = 'test';

// Dummy DB env (unit test menggunakan mocking, bukan koneksi DB sungguhan)
process.env.DB_HOST = '127.0.0.1';
process.env.DB_PORT = '3306';
process.env.DB_USER = 'unit_test_mock_user';
process.env.DB_PASS = 'unit_test_mock_pass';
process.env.DB_NAME = 'db_simkop_unit_test_mock';

// Dummy JWT env
process.env.JWT_SECRET = 'simkop-unit-test-jwt-secret';
process.env.JWT_EXPIRES_IN = '1d';

// Dummy Midtrans env
process.env.MIDTRANS_IS_PRODUCTION = 'false';
process.env.MIDTRANS_SERVER_KEY = 'SB-Mid-server-unit-test-mock';
process.env.MIDTRANS_CLIENT_KEY = 'SB-Mid-client-unit-test-mock';
process.env.MIDTRANS_NOTIFY_URL = 'http://localhost:5000/api/pembayaran/webhook';

// Dummy SMTP / Email env
process.env.SMTP_HOST = '127.0.0.1';
process.env.SMTP_PORT = '587';
process.env.SMTP_USER = 'unit-test@simkop.local';
process.env.SMTP_PASS = 'unit-test-mock-pass';
process.env.MAIL_FROM = 'SIMKOP Test <unit-test@simkop.local>';

// Dummy App URLs
process.env.APP_URL = 'http://localhost:5173';
process.env.SERVER_URL = 'http://localhost:5000';
