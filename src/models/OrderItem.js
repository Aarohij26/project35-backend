const { DataTypes } = require('sequelize');
const sequelize = require('../config/db');
const Order = require('./Order');
const MenuItem = require('./MenuItem');

// An OrderItem links an Order to a specific MenuItem, with quantity and
// the price at the time of order (prices can change later, but the order
// record should always reflect what the customer actually paid).
const OrderItem = sequelize.define('OrderItem', {
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true,
  },
  orderId: {
    type: DataTypes.UUID,
    allowNull: false,
    references: { model: Order, key: 'id' },
  },
  menuItemId: {
    type: DataTypes.UUID,
    allowNull: false,
    references: { model: MenuItem, key: 'id' },
  },
  quantity: {
    type: DataTypes.INTEGER,
    allowNull: false,
    defaultValue: 1,
  },
  priceAtOrder: {
    type: DataTypes.FLOAT,
    allowNull: false, // snapshot of MenuItem.price when the order was placed
  },
}, {
  timestamps: true,
});

OrderItem.belongsTo(Order, { foreignKey: 'orderId', as: 'order' });
OrderItem.belongsTo(MenuItem, { foreignKey: 'menuItemId', as: 'menuItem' });
Order.hasMany(OrderItem, { foreignKey: 'orderId', as: 'items' });

module.exports = OrderItem;
