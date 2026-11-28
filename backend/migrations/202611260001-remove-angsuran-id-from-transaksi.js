'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    const tableDesc = await queryInterface.describeTable('transaksi');
    if (tableDesc.angsuran_id) {
      // Hapus seluruh foreign key constraint yang mengarah pada transaksi.angsuran_id secara aman
      const [constraints] = await queryInterface.sequelize.query(`
        SELECT CONSTRAINT_NAME
        FROM INFORMATION_SCHEMA.KEY_COLUMN_USAGE
        WHERE TABLE_SCHEMA = DATABASE()
          AND TABLE_NAME = 'transaksi'
          AND COLUMN_NAME = 'angsuran_id'
          AND REFERENCED_TABLE_NAME IS NOT NULL
      `);

      for (const row of constraints) {
        await queryInterface.removeConstraint('transaksi', row.CONSTRAINT_NAME);
      }

      // Hapus kolom angsuran_id dari tabel transaksi
      await queryInterface.removeColumn('transaksi', 'angsuran_id');
    }
  },

  async down(queryInterface, Sequelize) {
    const tableDesc = await queryInterface.describeTable('transaksi');
    if (!tableDesc.angsuran_id) {
      await queryInterface.addColumn('transaksi', 'angsuran_id', {
        type: Sequelize.INTEGER,
        allowNull: true,
        after: 'simpanan_id',
        references: {
          model: 'angsuran',
          key: 'angsuran_id'
        },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL'
      });
    }
  }
};
