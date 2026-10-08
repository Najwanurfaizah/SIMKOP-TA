module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('pinjaman', {
      pinjaman_id: {
        type: Sequelize.INTEGER,
        primaryKey: true,
        autoIncrement: true,
      },
      anggota_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: {
          model: 'anggota',
          key: 'anggota_id'
        },
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT',
      },
      nomor_pinjaman: {
        type: Sequelize.STRING(50),
        unique: true,
      },
      jenis_pinjaman: {
        type: Sequelize.ENUM('pertama', 'berikutnya'),
        allowNull: false,
      },
      jumlah_pinjaman: {
        type: Sequelize.DECIMAL(15, 2),
        allowNull: false,
      },
      tenor: {
        type: Sequelize.INTEGER,
        allowNull: false,
      },
      tujuan: {
        type: Sequelize.TEXT,
        allowNull: false,
      },
      status: {
        type: Sequelize.ENUM('diajukan', 'ditinjau', 'disetujui_ketua', 'ditolak_bendahara', 'ditolak_ketua', 'dicairkan', 'selesai'),
        defaultValue: 'diajukan',
      },
      tanggal_pengajuan: {
        type: Sequelize.DATE,
      },
      reviewed_by: {
        type: Sequelize.INTEGER,
        allowNull: true,
        references: {
          model: 'users',
          key: 'user_id'
        },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL',
      },
      tanggal_review: {
        type: Sequelize.DATE,
      },
      catatan_bendahara: {
        type: Sequelize.TEXT,
      },
      approved_by: {
        type: Sequelize.INTEGER,
        allowNull: true,
        references: {
          model: 'users',
          key: 'user_id'
        },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL',
      },
      tanggal_persetujuan: {
        type: Sequelize.DATE,
      },
      catatan_ketua: {
        type: Sequelize.TEXT,
      },
      tanda_tangan_ketua: {
        type: Sequelize.TEXT,
      },
      rejected_by: {
        type: Sequelize.INTEGER,
        allowNull: true,
        references: {
          model: 'users',
          key: 'user_id'
        },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL',
      },
      catatan_penolakan: {
        type: Sequelize.TEXT,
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
    await queryInterface.dropTable('pinjaman');
  }
};
