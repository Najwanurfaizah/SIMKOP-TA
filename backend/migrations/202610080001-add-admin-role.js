'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    const [roles] = await queryInterface.sequelize.query(
      "SELECT role_id FROM roles WHERE nama_role = 'ADMIN' LIMIT 1"
    );

    if (!roles || roles.length === 0) {
      await queryInterface.bulkInsert('roles', [
        {
          nama_role: 'ADMIN',
          created_at: new Date(),
          updated_at: new Date()
        }
      ]);
    }
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.bulkDelete('roles', { nama_role: 'ADMIN' }, {});
  }
};
