module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('simpanan', {
      simpanan_id: {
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
      jenis: {
        type: Sequelize.ENUM('pokok', 'wajib', 'sukarela'),
        allowNull: false,
      },
      jumlah: {
        type: Sequelize.DECIMAL(15, 2),
        allowNull: false,
      },
      status: {
        type: Sequelize.ENUM('belum_bayar', 'pending', 'lunas', 'gagal'),
        defaultValue: 'belum_bayar',
      },
      tanggal_pembayaran: {
        type: Sequelize.DATE,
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
    await queryInterface.dropTable('simpanan');
  }
};
