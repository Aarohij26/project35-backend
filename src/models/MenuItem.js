const { DataTypes } = require('sequelize');
const sequelize = require('../config/db');
const Restaurant = require('./Restaurant');

// A MenuItem belongs to one Restaurant - like a single dish on Zomato's menu page.
const MenuItem = sequelize.define('MenuItem', {
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true,
  },
  name: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  price: {
    type: DataTypes.FLOAT,
    allowNull: false,
  },
  description: DataTypes.STRING,
  isAvailable: {
    type: DataTypes.BOOLEAN,
    defaultValue: true, // lets a restaurant "86" an item without deleting it
  },
  restaurantId: {
    type: DataTypes.UUID,
    allowNull: false,
    references: { model: Restaurant, key: 'id' },
  },
}, {
  timestamps: true,
});

MenuItem.belongsTo(Restaurant, { foreignKey: 'restaurantId', as: 'restaurant' });
Restaurant.hasMany(MenuItem, { foreignKey: 'restaurantId', as: 'menuItems' });

module.exports = MenuItem;
