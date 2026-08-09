require('dotenv').config();
const app = require('./src/app');
const sequelize = require('./src/config/db');

// Import models so Sequelize knows about them before syncing
require('./src/models/User');
require('./src/models/Restaurant');
require('./src/models/MenuItem');
require('./src/models/Order');
require('./src/models/OrderItem');

const PORT = process.env.PORT || 5000;

async function start() {
  try {
    await sequelize.authenticate();
    console.log('Database connection established.');

    // alter: true keeps tables in sync with your models during development.
    // Switch to using proper migrations before production.
    await sequelize.sync({ alter: true });
    console.log('Models synced.');

    app.listen(PORT, () => {
      console.log(`Server running on port ${PORT}`);
    });
  } catch (err) {
    console.error('Unable to start server:', err);
    process.exit(1);
  }
}

start();
//CI/CD deployment test - 10 Aug 2026
