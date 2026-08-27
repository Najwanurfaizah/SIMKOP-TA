const Sequelize = require('sequelize');
require('dotenv').config();
const fs = require('fs');

async function run() {
  const sequelize = new Sequelize(process.env.DB_NAME, process.env.DB_USER, process.env.DB_PASS, {
    host: process.env.DB_HOST,
    port: process.env.DB_PORT || 3306,
    dialect: 'mysql',
    logging: false
  });

  const modelsDir = './src/models';
  const modelFiles = fs.readdirSync(modelsDir).filter(f => f.endsWith('.js') && f !== 'index.js');
  
  const models = {};
  for (const file of modelFiles) {
    const model = require(modelsDir + '/' + file)(sequelize, Sequelize.DataTypes);
    models[model.name] = model;
  }

  // Set up associations
  Object.keys(models).forEach(modelName => {
    if (models[modelName].associate) {
      models[modelName].associate(models);
    }
  });

  console.log('--- MODELS ---');
  Object.keys(models).forEach(m => {
    console.log(m + ': ' + Object.keys(models[m].rawAttributes).join(', '));
  });

  console.log('\n--- ASSOCIATIONS ---');
  Object.keys(models).forEach(m => {
    if (models[m].associations) {
      Object.keys(models[m].associations).forEach(asc => {
        const a = models[m].associations[asc];
        console.log(`${m} -> ${a.target.name} (${a.associationType}, ${a.foreignKey})`);
      });
    }
  });

  await sequelize.close();
}
run().catch(console.error);
