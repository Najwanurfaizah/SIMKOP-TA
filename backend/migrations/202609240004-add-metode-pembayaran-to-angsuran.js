'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('angsuran', 'metode_pembayaran', {
      type: Sequelize.ENUM('potongan_gaji', 'setoran_tunai', 'transfer_manual'),
      allowNull: true,
      after: 'keterangan'
    });
  },

  async down(queryInterface) {
    await queryInterface.removeColumn('angsuran', 'metode_pembayaran');
  }
};
