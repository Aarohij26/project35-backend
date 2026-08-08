const { DataTypes } = require('sequelize');
const sequelize = require('../config/db');

// A User can be a customer, a restaurant owner, a delivery partner, or an admin.
// Think of this like the single login system Zomato/Swiggy use across all their apps.
const User = sequelize.define('User', {
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true,
  },
  name: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  email: {
    type: DataTypes.STRING,
    allowNull: false,
    unique: true,
    validate: { isEmail: true },
  },
  password: {
    type: DataTypes.STRING,
    allowNull: false, // stored as a bcrypt hash, never plain text
  },
  role: {
    type: DataTypes.ENUM('customer', 'restaurant', 'delivery', 'admin'),
    defaultValue: 'customer',
  },
}, {
  timestamps: true, // adds createdAt / updatedAt automatically
});

module.exports = User;
