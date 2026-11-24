'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('pendaftaran_anggota', 'tracking_token_hash', {
      type: Sequelize.STRING(64),
      allowNull: true,
      after: 'submitted_at'
    });

    await queryInterface.addColumn('pendaftaran_anggota', 'tracking_token_expires_at', {
      type: Sequelize.DATE,
      allowNull: true,
      after: 'tracking_token_hash'
    });

    await queryInterface.addIndex('pendaftaran_anggota', ['tracking_token_hash'], {
      name: 'idx_pendaftaran_tracking_token'
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.removeIndex('pendaftaran_anggota', 'idx_pendaftaran_tracking_token');
    await queryInterface.removeColumn('pendaftaran_anggota', 'tracking_token_expires_at');
    await queryInterface.removeColumn('pendaftaran_anggota', 'tracking_token_hash');
  }
};
