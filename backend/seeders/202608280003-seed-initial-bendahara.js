'use strict';
const bcrypt = require('bcryptjs');

module.exports = {
  async up(queryInterface, Sequelize) {
    const { User } = require('../src/models');
    
    // Gunakan password dari environment jika tersedia untuk alasan keamanan
    const plainPassword = process.env.SEED_ADMIN_PASSWORD || 'bendahara123';
    const hashedPassword = await bcrypt.hash(plainPassword, 10);
    const email = 'bendahara@simkop.com';

    await User.findOrCreate({
      where: { email: email },
      defaults: {
        email: email,
        password: hashedPassword,
        role_id: 2, // 2 = BENDAHARA (sesuai seed roles sebelumnya)
        nama_lengkap: 'Bendahara Koperasi',
        is_active: true,
        email_verified_at: new Date()
      }
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.bulkDelete('users', { email: 'bendahara@simkop.com' }, {});
  }
};
