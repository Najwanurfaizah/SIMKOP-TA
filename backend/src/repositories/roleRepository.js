const { Role } = require('../models');

class RoleRepository {
  async findByName(namaRole, transaction = null) {
    return await Role.findOne({
      where: { nama_role: namaRole },
      transaction
    });
  }
}

module.exports = new RoleRepository();
