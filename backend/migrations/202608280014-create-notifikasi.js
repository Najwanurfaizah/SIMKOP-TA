module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('notifikasi', {
      notifikasi_id: {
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
        onDelete: 'CASCADE',
      },
      judul: {
        type: Sequelize.STRING(150),
        allowNull: false,
      },
      pesan: {
        type: Sequelize.TEXT,
        allowNull: false,
      },
      tipe: {
        type: Sequelize.STRING(50),
      },
      link: {
        type: Sequelize.STRING(255),
      },
      is_read: {
        type: Sequelize.BOOLEAN,
        defaultValue: false,
      },
      read_at: {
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
    await queryInterface.dropTable('notifikasi');
  }
};
