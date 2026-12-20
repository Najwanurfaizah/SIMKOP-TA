'use strict';

module.exports = {
  async up(queryInterface) {
    // Non-destructive & idempotent:
    // Selaraskan default lama simpanan_wajib ('100000') menjadi nominal aktual koperasi ('50000').
    // Tidak menimpa nilai apabila Bendahara sudah mengonfigurasi nominal kustom lainnya,
    // tidak mengubah simpanan_pokok ('100000'), dan tidak mengubah data transaksi historis.
    await queryInterface.sequelize.query(`
      UPDATE system_settings
      SET setting_value = '50000', updated_at = NOW()
      WHERE setting_key = 'simpanan_wajib'
        AND TRIM(setting_value) IN ('100000', '100000.00');
    `);
  },

  async down(queryInterface) {
    // Revert hanya jika masih bernilai '50000'
    await queryInterface.sequelize.query(`
      UPDATE system_settings
      SET setting_value = '100000', updated_at = NOW()
      WHERE setting_key = 'simpanan_wajib'
        AND TRIM(setting_value) IN ('50000', '50000.00');
    `);
  }
};
