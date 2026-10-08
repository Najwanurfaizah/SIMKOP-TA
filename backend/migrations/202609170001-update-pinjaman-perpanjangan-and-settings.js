'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    // 1. Update ENUM jenis_pinjaman on table pinjaman to include 'perpanjangan'
    await queryInterface.changeColumn('pinjaman', 'jenis_pinjaman', {
      type: Sequelize.ENUM('pertama', 'berikutnya', 'perpanjangan'),
      allowNull: false
    });

    // 2. Add pinjaman_sebelumnya_id as nullable self-reference to pinjaman(pinjaman_id)
    await queryInterface.addColumn('pinjaman', 'pinjaman_sebelumnya_id', {
      type: Sequelize.INTEGER,
      allowNull: true,
      references: {
        model: 'pinjaman',
        key: 'pinjaman_id'
      },
      onUpdate: 'CASCADE',
      onDelete: 'RESTRICT'
    });

    // 3. Add snapshot columns for perpanjangan
    await queryInterface.addColumn('pinjaman', 'sisa_pinjaman_lama', {
      type: Sequelize.DECIMAL(15, 2),
      allowNull: true,
      defaultValue: 0
    });

    await queryInterface.addColumn('pinjaman', 'dana_risiko', {
      type: Sequelize.DECIMAL(15, 2),
      allowNull: true,
      defaultValue: 0
    });

    await queryInterface.addColumn('pinjaman', 'jumlah_ditransfer', {
      type: Sequelize.DECIMAL(15, 2),
      allowNull: true
    });

    // 4. Synchronize existing jasa_pinjaman_persen setting to 0.8
    await queryInterface.sequelize.query(
      `UPDATE system_settings SET setting_value = '0.8', updated_at = NOW() WHERE setting_key = 'jasa_pinjaman_persen';`
    );

    // 5. Ensure dana_risiko_persen setting exists with value '1'
    const [existingSetting] = await queryInterface.sequelize.query(
      `SELECT setting_id FROM system_settings WHERE setting_key = 'dana_risiko_persen' LIMIT 1;`
    );

    if (!existingSetting || existingSetting.length === 0) {
      await queryInterface.bulkInsert('system_settings', [{
        setting_key: 'dana_risiko_persen',
        setting_value: '1',
        description: 'Persentase dana risiko pinjaman (%)',
        created_at: new Date(),
        updated_at: new Date()
      }]);
    }
  },

  async down(queryInterface, Sequelize) {
    // 1. Revert snapshot & foreign key columns on pinjaman table
    await queryInterface.removeColumn('pinjaman', 'jumlah_ditransfer');
    await queryInterface.removeColumn('pinjaman', 'dana_risiko');
    await queryInterface.removeColumn('pinjaman', 'sisa_pinjaman_lama');
    await queryInterface.removeColumn('pinjaman', 'pinjaman_sebelumnya_id');

    // 2. Revert ENUM jenis_pinjaman back to ('pertama', 'berikutnya')
    await queryInterface.changeColumn('pinjaman', 'jenis_pinjaman', {
      type: Sequelize.ENUM('pertama', 'berikutnya'),
      allowNull: false
    });

    // 3. Revert setting jasa_pinjaman_persen back to '1.5'
    await queryInterface.sequelize.query(
      `UPDATE system_settings SET setting_value = '1.5', updated_at = NOW() WHERE setting_key = 'jasa_pinjaman_persen';`
    );

    // 4. Safely remove dana_risiko_persen setting only if created by this migration
    await queryInterface.bulkDelete('system_settings', {
      setting_key: 'dana_risiko_persen',
      description: 'Persentase dana risiko pinjaman (%)'
    }, {});
  }
};
