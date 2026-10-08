'use strict';

module.exports = {
  async up(queryInterface) {
    // Add UNIQUE constraint on (pinjaman_id, angsuran_ke) to prevent duplicate angsuran
    await queryInterface.addIndex('angsuran', ['pinjaman_id', 'angsuran_ke'], {
      unique: true,
      name: 'angsuran_pinjaman_id_ke_unique'
    });
  },

  async down(queryInterface) {
    await queryInterface.removeIndex('angsuran', 'angsuran_pinjaman_id_ke_unique');
  }
};
