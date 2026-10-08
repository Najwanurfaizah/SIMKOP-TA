'use strict';

module.exports = {
  async up(queryInterface) {
    // 1. Add non-unique index on anggota_id so foreign key constraint remains supported
    await queryInterface.addIndex('pengunduran_diri', ['anggota_id'], {
      name: 'pengunduran_diri_anggota_id_idx'
    });
    // 2. Remove old unique index 'anggota_id'
    await queryInterface.removeIndex('pengunduran_diri', 'anggota_id');
  },

  async down(queryInterface) {
    // 1. Re-add unique index 'anggota_id'
    await queryInterface.addIndex('pengunduran_diri', ['anggota_id'], {
      unique: true,
      name: 'anggota_id'
    });
    // 2. Remove non-unique index
    await queryInterface.removeIndex('pengunduran_diri', 'pengunduran_diri_anggota_id_idx');
  }
};
