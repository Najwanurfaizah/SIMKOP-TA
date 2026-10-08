module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('pengunduran_diri', {
      pengunduran_diri_id: {
        type: Sequelize.INTEGER,
        primaryKey: true,
        autoIncrement: true,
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
      alasan: {
        type: Sequelize.TEXT,
        allowNull: false,
      },
      status: {
        type: Sequelize.ENUM('diajukan', 'ditinjau', 'disetujui', 'ditolak'),
        defaultValue: 'diajukan',
      },
      tanggal_pengajuan: {
        type: Sequelize.DATE,
      },
      tanggal_persetujuan: {
        type: Sequelize.DATE,
      },
      disetujui_oleh: {
        type: Sequelize.INTEGER,
        allowNull: true,
        references: {
          model: 'users',
          key: 'user_id'
        },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL',
      },
      catatan: {
        type: Sequelize.TEXT,
      },
      tanda_tangan: {
        type: Sequelize.TEXT,
      },
      bank_pengembalian: {
        type: Sequelize.STRING(100),
      },
      no_rekening_pengembalian: {
        type: Sequelize.STRING(50),
      },
      bukti_transfer: {
        type: Sequelize.STRING(255),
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
    await queryInterface.dropTable('pengunduran_diri');
  }
};
