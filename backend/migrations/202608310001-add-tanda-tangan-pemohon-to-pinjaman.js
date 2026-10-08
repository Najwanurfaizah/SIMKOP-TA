module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('pinjaman', 'tanda_tangan_pemohon', {
      type: Sequelize.TEXT('long'),
      allowNull: true,
      after: 'tanda_tangan_ketua'
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.removeColumn('pinjaman', 'tanda_tangan_pemohon');
  }
};
