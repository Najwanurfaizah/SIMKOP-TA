module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('angsuran', {
      angsuran_id: {
        type: Sequelize.INTEGER,
        primaryKey: true,
        autoIncrement: true,
      },
      pinjaman_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: {
          model: 'pinjaman',
          key: 'pinjaman_id'
        },
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT',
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
      angsuran_ke: {
        type: Sequelize.INTEGER,
        allowNull: false,
      },
      jumlah_pokok: {
        type: Sequelize.DECIMAL(15, 2),
        allowNull: false,
      },
      jumlah_jasa: {
        type: Sequelize.DECIMAL(15, 2),
        allowNull: false,
      },
      total_angsuran: {
        type: Sequelize.DECIMAL(15, 2),
        allowNull: false,
      },
      jumlah_dibayar: {
        type: Sequelize.DECIMAL(15, 2),
        defaultValue: 0,
      },
      jatuh_tempo: {
        type: Sequelize.DATEONLY,
      },
      tanggal_bayar: {
        type: Sequelize.DATE,
      },
      status: {
        type: Sequelize.ENUM('belum_bayar', 'pending', 'sebagian', 'lunas', 'terlambat'),
        defaultValue: 'belum_bayar',
      },
      denda: {
        type: Sequelize.DECIMAL(15, 2),
        defaultValue: 0,
      },
      keterangan: {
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
    await queryInterface.dropTable('angsuran');
  }
};
