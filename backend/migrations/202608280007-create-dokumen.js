module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('dokumen', {
      dokumen_id: {
        type: Sequelize.INTEGER,
        primaryKey: true,
        autoIncrement: true,
      },
      pendaftaran_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        unique: true,
        references: {
          model: 'pendaftaran_anggota',
          key: 'pendaftaran_id'
        },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      foto_ktp: {
        type: Sequelize.STRING(255),
      },
      pas_foto: {
        type: Sequelize.STRING(255),
      },
      tanda_tangan: {
        type: Sequelize.TEXT,
      },
      dokumen_sk_kerja: {
        type: Sequelize.STRING(255),
      },
      dokumen_pendukung: {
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
    await queryInterface.dropTable('dokumen');
  }
};
