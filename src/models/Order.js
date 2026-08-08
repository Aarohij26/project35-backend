const { DataTypes } = require('sequelize');
const sequelize = require('../config/db');
const User = require('./User');
const Restaurant = require('./Restaurant');

// An Order belongs to one customer (User) and one Restaurant.
// The status field tracks where the order is in its lifecycle.
const Order = sequelize.define('Order', {
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true,
  },
  customerId: {
    type: DataTypes.UUID,
    allowNull: false,
    references: { model: User, key: 'id' },
  },
  restaurantId: {
    type: DataTypes.UUID,
    allowNull: false,
    references: { model: Restaurant, key: 'id' },
  },
  status: {
    type: DataTypes.ENUM(
      'placed',
      'accepted',
      'preparing',
      'out_for_delivery',
      'delivered',
      'cancelled'
    ),
    defaultValue: 'placed',
  },
  totalAmount: {
    type: DataTypes.FLOAT,
    allowNull: false,
  },
  deliveryAddress: {
    type: DataTypes.STRING,
    allowNull: false,
  },
}, {
  timestamps: true,
});

Order.belongsTo(User, { foreignKey: 'customerId', as: 'customer' });
Order.belongsTo(Restaurant, { foreignKey: 'restaurantId', as: 'restaurant' });
User.hasMany(Order, { foreignKey: 'customerId', as: 'orders' });
Restaurant.hasMany(Order, { foreignKey: 'restaurantId', as: 'orders' });

module.exports = Order;
