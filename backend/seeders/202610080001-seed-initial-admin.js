'use strict';
const bcrypt = require('bcryptjs');

module.exports = {
  async up(queryInterface, Sequelize) {
    const { User, Role } = require('../src/models');
    
    // Find role ADMIN
    let roleAdmin = await Role.findOne({ where: { nama_role: 'ADMIN' } });
    let roleId = roleAdmin ? roleAdmin.role_id : 4;

    const plainPassword = process.env.SEED_ADMIN_PASSWORD || 'admin123';
    const hashedPassword = await bcrypt.hash(plainPassword, 10);
    const email = 'admin@simkop.com';

    await User.findOrCreate({
      where: { email: email },
      defaults: {
        email: email,
        password: hashedPassword,
        role_id: roleId,
        nama_lengkap: 'Administrator SIMKOP',
        is_active: true,
        email_verified_at: new Date()
      }
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.bulkDelete('users', { email: 'admin@simkop.com' }, {});
  }
};
