'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    // 1. Add column 'periode' to 'simpanan' table
    await queryInterface.addColumn('simpanan', 'periode', {
      type: Sequelize.STRING(7),
      allowNull: true,
      after: 'jumlah'
    });

    // 2. Backfill existing simpanan wajib rows with YYYY-MM based on payment date / created_at
    await queryInterface.sequelize.query(`
      UPDATE simpanan 
      SET periode = DATE_FORMAT(COALESCE(tanggal_pembayaran, created_at), '%Y-%m') 
      WHERE jenis = 'wajib' AND (periode IS NULL OR periode = '');
    `);

    // 3. Update ENUM for simpanan.jenis to only ('pokok', 'wajib')
    await queryInterface.changeColumn('simpanan', 'jenis', {
      type: Sequelize.ENUM('pokok', 'wajib'),
      allowNull: false
    });

    // 4. Update ENUM for transaksi.tipe to only ('simpanan_pokok', 'simpanan_wajib', 'angsuran')
    await queryInterface.changeColumn('transaksi', 'tipe', {
      type: Sequelize.ENUM('simpanan_pokok', 'simpanan_wajib', 'angsuran'),
      allowNull: false
    });

    // 5. Add index on (anggota_id, jenis, periode)
    await queryInterface.addIndex('simpanan', ['anggota_id', 'jenis', 'periode'], {
      name: 'simpanan_anggota_jenis_periode_idx'
    });
  },

  async down(queryInterface, Sequelize) {
    // Revert index
    await queryInterface.removeIndex('simpanan', 'simpanan_anggota_jenis_periode_idx');

    // Revert ENUMs
    await queryInterface.changeColumn('transaksi', 'tipe', {
      type: Sequelize.ENUM('simpanan_pokok', 'simpanan_wajib', 'simpanan_sukarela', 'angsuran'),
      allowNull: false
    });

    await queryInterface.changeColumn('simpanan', 'jenis', {
      type: Sequelize.ENUM('pokok', 'wajib', 'sukarela'),
      allowNull: false
    });

    // Remove column
    await queryInterface.removeColumn('simpanan', 'periode');
  }
};
