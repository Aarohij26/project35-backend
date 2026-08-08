const { DataTypes } = require('sequelize');
const sequelize = require('../config/db');
const User = require('./User');

// Each Restaurant is owned by a User with role='restaurant'.
const Restaurant = sequelize.define('Restaurant', {
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true,
  },
  name: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  address: DataTypes.STRING,
  cuisineType: DataTypes.STRING,
  imageUrl: DataTypes.STRING, // will point to an S3 object URL once Phase 5 is done
  ownerId: {
    type: DataTypes.UUID,
    allowNull: false,
    references: { model: User, key: 'id' },
  },
}, {
  timestamps: true,
});

// A restaurant belongs to one owner (User); a User can own many restaurants
Restaurant.belongsTo(User, { foreignKey: 'ownerId', as: 'owner' });
User.hasMany(Restaurant, { foreignKey: 'ownerId', as: 'restaurants' });

module.exports = Restaurant;
