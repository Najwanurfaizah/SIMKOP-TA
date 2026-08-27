'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    // Email dibuat nullable agar anggota lama dapat diimport
    // meskipun belum memiliki email.
    await queryInterface.changeColumn('users', 'email', {
      type: Sequelize.STRING(100),
      allowNull: true,
      unique: true
    });

    await queryInterface.addColumn('users', 'email_verified_at', {
      type: Sequelize.DATE,
      allowNull: true,
      after: 'is_active'
    });

    await queryInterface.addColumn('users', 'email_verification_token_hash', {
      type: Sequelize.STRING(64),
      allowNull: true,
      after: 'email_verified_at'
    });

    await queryInterface.addColumn('users', 'email_verification_expires_at', {
      type: Sequelize.DATE,
      allowNull: true,
      after: 'email_verification_token_hash'
    });

    await queryInterface.addColumn('users', 'reset_password_token_hash', {
      type: Sequelize.STRING(64),
      allowNull: true,
      after: 'email_verification_expires_at'
    });

    await queryInterface.addColumn('users', 'reset_password_expires_at', {
      type: Sequelize.DATE,
      allowNull: true,
      after: 'reset_password_token_hash'
    });

    // Dokumen/form fisik pendaftaran yang diberikan tidak memiliki
    // field jenis_kelamin. Database final sebelumnya memaksa NOT NULL,
    // sehingga dibuat nullable agar backend tidak mengarang nilai.
    await queryInterface.changeColumn('pendaftaran_anggota', 'jenis_kelamin', {
      type: Sequelize.ENUM('L', 'P'),
      allowNull: true
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.changeColumn('pendaftaran_anggota', 'jenis_kelamin', {
      type: Sequelize.ENUM('L', 'P'),
      allowNull: false
    });

    await queryInterface.removeColumn('users', 'reset_password_expires_at');
    await queryInterface.removeColumn('users', 'reset_password_token_hash');
    await queryInterface.removeColumn('users', 'email_verification_expires_at');
    await queryInterface.removeColumn('users', 'email_verification_token_hash');
    await queryInterface.removeColumn('users', 'email_verified_at');

    await queryInterface.changeColumn('users', 'email', {
      type: Sequelize.STRING(100),
      allowNull: false,
      unique: true
    });
  }
};
