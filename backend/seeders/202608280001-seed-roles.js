'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    const { Role } = require('../src/models');
    const roles = [
      { role_id: 1, nama_role: 'ANGGOTA' },
      { role_id: 2, nama_role: 'BENDAHARA' },
      { role_id: 3, nama_role: 'KETUA' },
      { role_id: 4, nama_role: 'ADMIN' }
    ];

    for (const roleData of roles) {
      await Role.findOrCreate({
        where: { role_id: roleData.role_id },
        defaults: roleData
      });
    }
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.bulkDelete('roles', { role_id: [1, 2, 3] }, {});
  }
};
