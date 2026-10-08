'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    const { SystemSettings } = require('../src/models');
    
    const settings = [
      { setting_key: 'simpanan_pokok', setting_value: '100000', description: 'Nominal Simpanan Pokok (Rp)' },
      { setting_key: 'simpanan_wajib', setting_value: '100000', description: 'Nominal Simpanan Wajib per bulan (Rp)' },
      { setting_key: 'jasa_pinjaman_persen', setting_value: '0.8', description: 'Persentase jasa pinjaman per bulan (%)' },
      { setting_key: 'dana_risiko_persen', setting_value: '1', description: 'Persentase dana risiko pinjaman (%)' },
      { setting_key: 'max_lama_angsuran', setting_value: '36', description: 'Maksimum lama angsuran (bulan)' },
      { setting_key: 'max_pinjaman', setting_value: '50000000', description: 'Maksimum nominal pinjaman (Rp)' },
      { setting_key: 'nama_koperasi', setting_value: 'Koperasi Simpan Pinjam SIMKOP', description: 'Nama koperasi' },
      { setting_key: 'alamat_koperasi', setting_value: '-', description: 'Alamat koperasi' },
      { setting_key: 'telepon_koperasi', setting_value: '-', description: 'Nomor telepon koperasi' },
      { setting_key: 'email_koperasi', setting_value: '-', description: 'Email koperasi' }
    ];

    for (const setting of settings) {
      await SystemSettings.findOrCreate({
        where: { setting_key: setting.setting_key },
        defaults: setting
      });
    }
  },

  async down(queryInterface, Sequelize) {
    const keys = [
      'simpanan_pokok', 'simpanan_wajib', 'jasa_pinjaman_persen', 'dana_risiko_persen',
      'max_lama_angsuran', 'max_pinjaman', 'nama_koperasi',
      'alamat_koperasi', 'telepon_koperasi', 'email_koperasi'
    ];
    await queryInterface.bulkDelete('system_settings', { setting_key: keys }, {});
  }
};
