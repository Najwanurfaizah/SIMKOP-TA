'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.changeColumn('pinjaman', 'status', {
      type: Sequelize.ENUM(
        'diajukan',
        'ditinjau',
        'disetujui_ketua',
        'ditolak_bendahara',
        'ditolak_ketua',
        'dicairkan',
        'selesai',
        'dibatalkan'
      ),
      defaultValue: 'diajukan',
      allowNull: false
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.changeColumn('pinjaman', 'status', {
      type: Sequelize.ENUM(
        'diajukan',
        'ditinjau',
        'disetujui_ketua',
        'ditolak_bendahara',
        'ditolak_ketua',
        'dicairkan',
        'selesai'
      ),
      defaultValue: 'diajukan',
      allowNull: false
    });
  }
};
