module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('anggota', {
      anggota_id: {
        type: Sequelize.INTEGER,
        primaryKey: true,
        autoIncrement: true,
      },
      user_id: {
        type: Sequelize.INTEGER,
        allowNull: true,
        unique: true,
        references: {
          model: 'users',
          key: 'user_id'
        },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL',
      },
      no_anggota: {
        type: Sequelize.STRING(50),
        unique: true,
      },
      nip_nik: {
        type: Sequelize.STRING(50),
        allowNull: false,
        unique: true,
      },
      nama_lengkap: {
        type: Sequelize.STRING(150),
        allowNull: false,
      },
      tempat_lahir: {
        type: Sequelize.STRING(100),
      },
      tanggal_lahir: {
        type: Sequelize.DATEONLY,
      },
      jenis_kelamin: {
        type: Sequelize.ENUM('L', 'P'),
      },
      alamat: {
        type: Sequelize.TEXT,
      },
      no_hp: {
        type: Sequelize.STRING(20),
      },
      status_kepegawaian: {
        type: Sequelize.ENUM('pns', 'non_pns'),
        allowNull: false,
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
      no_rekening: {
        type: Sequelize.STRING(50),
      },
      bank: {
        type: Sequelize.STRING(100),
      },
      status_keanggotaan: {
        type: Sequelize.ENUM('menunggu_pembayaran', 'menunggu_verifikasi', 'aktif', 'ditolak', 'mengundurkan_diri', 'nonaktif'),
        defaultValue: 'menunggu_pembayaran',
      },
      tanggal_daftar: {
        type: Sequelize.DATEONLY,
      },
      tanggal_bergabung: {
        type: Sequelize.DATEONLY,
      },
      tanggal_keluar: {
        type: Sequelize.DATEONLY,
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
    await queryInterface.dropTable('anggota');
  }
};
