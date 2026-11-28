'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    const dokumenTable = await queryInterface.describeTable('dokumen');
    if (dokumenTable.tanda_tangan) {
      await queryInterface.removeColumn('dokumen', 'tanda_tangan');
    }

    const pinjamanTable = await queryInterface.describeTable('pinjaman');
    if (pinjamanTable.tanda_tangan_ketua) {
      await queryInterface.removeColumn('pinjaman', 'tanda_tangan_ketua');
    }
    if (pinjamanTable.tanda_tangan_pemohon) {
      await queryInterface.removeColumn('pinjaman', 'tanda_tangan_pemohon');
    }

    const pengunduranTable = await queryInterface.describeTable('pengunduran_diri');
    if (pengunduranTable.tanda_tangan) {
      await queryInterface.removeColumn('pengunduran_diri', 'tanda_tangan');
    }
  },

  async down(queryInterface, Sequelize) {
    const dokumenTable = await queryInterface.describeTable('dokumen');
    if (!dokumenTable.tanda_tangan) {
      await queryInterface.addColumn('dokumen', 'tanda_tangan', {
        type: Sequelize.TEXT('long'),
        allowNull: true
      });
    }

    const pinjamanTable = await queryInterface.describeTable('pinjaman');
    if (!pinjamanTable.tanda_tangan_ketua) {
      await queryInterface.addColumn('pinjaman', 'tanda_tangan_ketua', {
        type: Sequelize.TEXT('long'),
        allowNull: true
      });
    }
    if (!pinjamanTable.tanda_tangan_pemohon) {
      await queryInterface.addColumn('pinjaman', 'tanda_tangan_pemohon', {
        type: Sequelize.TEXT('long'),
        allowNull: true
      });
    }

    const pengunduranTable = await queryInterface.describeTable('pengunduran_diri');
    if (!pengunduranTable.tanda_tangan) {
      await queryInterface.addColumn('pengunduran_diri', 'tanda_tangan', {
        type: Sequelize.TEXT,
        allowNull: true
      });
    }
  }
};
