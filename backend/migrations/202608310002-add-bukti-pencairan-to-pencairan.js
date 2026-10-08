'use strict';

module.exports = {
  up: async (queryInterface, Sequelize) => {
    await queryInterface.addColumn('pencairan', 'bukti_pencairan', {
      type: Sequelize.STRING(255),
      allowNull: true,
      after: 'no_rekening_tujuan'
    });
  },

  down: async (queryInterface, Sequelize) => {
    await queryInterface.removeColumn('pencairan', 'bukti_pencairan');
  }
};
