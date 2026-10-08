'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    // Add due_date to simpanan (for WAJIB BELUM_BAYAR with a known due date)
    await queryInterface.addColumn('simpanan', 'due_date', {
      type: Sequelize.DATEONLY,
      allowNull: true,
      after: 'periode'
    });
  },

  async down(queryInterface) {
    await queryInterface.removeColumn('simpanan', 'due_date');
  }
};
