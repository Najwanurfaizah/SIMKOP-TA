module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('aktivasi_akun', {
      aktivasi_id: {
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
        onDelete: 'CASCADE',
      },
      token_hash: {
        type: Sequelize.STRING(255),
        allowNull: false,
        unique: true,
      },
      expires_at: {
        type: Sequelize.DATE,
        allowNull: false,
      },
      used_at: {
        type: Sequelize.DATE,
      },
      status: {
        type: Sequelize.ENUM('aktif', 'digunakan', 'kadaluarsa'),
        defaultValue: 'aktif',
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
    await queryInterface.dropTable('aktivasi_akun');
  }
};
