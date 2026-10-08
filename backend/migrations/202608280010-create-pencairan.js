module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('pencairan', {
      pencairan_id: {
        type: Sequelize.INTEGER,
        primaryKey: true,
        autoIncrement: true,
      },
      pinjaman_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        unique: true,
        references: {
          model: 'pinjaman',
          key: 'pinjaman_id'
        },
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT',
      },
      tanggal_pencairan: {
        type: Sequelize.DATE,
      },
      jumlah_pencairan: {
        type: Sequelize.DECIMAL(15, 2),
        allowNull: false,
      },
      bank_tujuan: {
        type: Sequelize.STRING(100),
      },
      no_rekening_tujuan: {
        type: Sequelize.STRING(50),
      },
      status: {
        type: Sequelize.ENUM('menunggu', 'dicairkan', 'gagal'),
        defaultValue: 'menunggu',
      },
      dicairkan_oleh: {
        type: Sequelize.INTEGER,
        allowNull: true,
        references: {
          model: 'users',
          key: 'user_id'
        },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL',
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
    await queryInterface.dropTable('pencairan');
  }
};
