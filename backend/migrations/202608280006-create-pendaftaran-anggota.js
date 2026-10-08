module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('pendaftaran_anggota', {
      pendaftaran_id: {
        type: Sequelize.INTEGER,
        primaryKey: true,
        autoIncrement: true,
      },
      user_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: {
          model: 'users',
          key: 'user_id'
        },
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT',
      },
      anggota_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        unique: true,
        references: {
          model: 'anggota',
          key: 'anggota_id'
        },
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT',
      },
      nip_nik: {
        type: Sequelize.STRING(50),
        allowNull: false,
      },
      nama_lengkap: {
        type: Sequelize.STRING(150),
        allowNull: false,
      },
      jenis_kelamin: {
        type: Sequelize.ENUM('L', 'P'),
        allowNull: true,
      },
      tempat_lahir: {
        type: Sequelize.STRING(100),
      },
      tanggal_lahir: {
        type: Sequelize.DATEONLY,
      },
      alamat: {
        type: Sequelize.TEXT,
      },
      no_hp: {
        type: Sequelize.STRING(20),
      },
      unit_kerja: {
        type: Sequelize.STRING(150),
      },
      jabatan: {
        type: Sequelize.STRING(100),
      },
      pangkat_golongan: {
        type: Sequelize.STRING(100),
      },
      status_kepegawaian: {
        type: Sequelize.ENUM('pns', 'non_pns'),
        allowNull: false,
      },
      status_pendaftaran: {
        type: Sequelize.ENUM('menunggu_pembayaran', 'menunggu_verifikasi', 'perlu_perbaikan', 'disetujui', 'ditolak'),
        defaultValue: 'menunggu_pembayaran',
      },
      catatan_verifikasi: {
        type: Sequelize.TEXT,
      },
      diverifikasi_oleh: {
        type: Sequelize.INTEGER,
        allowNull: true,
        references: {
          model: 'users',
          key: 'user_id'
        },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL',
      },
      tanggal_verifikasi: {
        type: Sequelize.DATE,
      },
      submitted_at: {
        type: Sequelize.DATE,
      },
      created_at: {
        type: Sequelize.DATE,
        allowNull: false,
      },
      updated_at: {
        type: Sequelize.DATE,
        allowNull: false,
      },
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.dropTable('pendaftaran_anggota');
  }
};
