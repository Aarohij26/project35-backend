const sequelize = require('../config/db');
const Order = require('../models/Order');
const OrderItem = require('../models/OrderItem');
const MenuItem = require('../models/MenuItem');
const Restaurant = require('../models/Restaurant');
const { notifyRestaurantOfNewOrder } = require('../services/sqsService');

// Valid forward transitions for order status - prevents skipping steps
// or moving an order backwards (e.g. "delivered" back to "placed").
const STATUS_FLOW = {
  placed: ['accepted', 'cancelled'],
  accepted: ['preparing', 'cancelled'],
  preparing: ['out_for_delivery', 'cancelled'],
  out_for_delivery: ['delivered'],
  delivered: [],
  cancelled: [],
};

// POST /api/orders  (protected - any logged-in customer)
// body: { restaurantId, deliveryAddress, items: [{ menuItemId, quantity }] }
exports.createOrder = async (req, res) => {
  const t = await sequelize.transaction();
  try {
    const { restaurantId, deliveryAddress, items } = req.body;

    if (!restaurantId || !deliveryAddress || !Array.isArray(items) || items.length === 0) {
      await t.rollback();
      return res.status(400).json({ error: 'restaurantId, deliveryAddress, and items are required' });
    }

    const restaurant = await Restaurant.findByPk(restaurantId, { transaction: t });
    if (!restaurant) {
      await t.rollback();
      return res.status(404).json({ error: 'Restaurant not found' });
    }

    // IMPORTANT: never trust prices sent from the client.
    // Look up the real price for every menu item from the database.
    let totalAmount = 0;
    const resolvedItems = [];

    for (const { menuItemId, quantity } of items) {
      if (!menuItemId || !quantity || quantity < 1) {
        await t.rollback();
        return res.status(400).json({ error: 'Each item needs a valid menuItemId and quantity' });
      }

      const menuItem = await MenuItem.findByPk(menuItemId, { transaction: t });
      if (!menuItem || menuItem.restaurantId !== restaurantId) {
        await t.rollback();
        return res.status(400).json({ error: `Menu item ${menuItemId} not found for this restaurant` });
      }
      if (!menuItem.isAvailable) {
        await t.rollback();
        return res.status(400).json({ error: `${menuItem.name} is currently unavailable` });
      }

      const lineTotal = menuItem.price * quantity;
      totalAmount += lineTotal;
      resolvedItems.push({ menuItemId, quantity, priceAtOrder: menuItem.price });
    }

    const order = await Order.create({
      customerId: req.user.id,
      restaurantId,
      deliveryAddress,
      totalAmount,
      status: 'placed',
    }, { transaction: t });

    await OrderItem.bulkCreate(
      resolvedItems.map((item) => ({ ...item, orderId: order.id })),
      { transaction: t }
    );

    await t.commit();

    // Fire-and-forget: push to SQS after the DB transaction is safely committed.
    notifyRestaurantOfNewOrder(order);

    return res.status(201).json({ message: 'Order placed', order });
  } catch (err) {
    await t.rollback();
    return res.status(500).json({ error: err.message });
  }
};

// GET /api/orders/mine  (protected - customer's own order history)
exports.getMyOrders = async (req, res) => {
  try {
    const orders = await Order.findAll({
      where: { customerId: req.user.id },
      include: [{ model: OrderItem, as: 'items', include: [{ model: MenuItem, as: 'menuItem' }] }],
      order: [['createdAt', 'DESC']],
    });
    return res.json(orders);
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
};

// GET /api/orders/restaurant/:restaurantId  (protected - restaurant owner only)
exports.getRestaurantOrders = async (req, res) => {
  try {
    const restaurant = await Restaurant.findByPk(req.params.restaurantId);
    if (!restaurant) {
      return res.status(404).json({ error: 'Restaurant not found' });
    }
    if (restaurant.ownerId !== req.user.id) {
      return res.status(403).json({ error: 'Not authorized to view these orders' });
    }

    const orders = await Order.findAll({
      where: { restaurantId: req.params.restaurantId },
      include: [{ model: OrderItem, as: 'items', include: [{ model: MenuItem, as: 'menuItem' }] }],
      order: [['createdAt', 'DESC']],
    });
    return res.json(orders);
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
};

// PUT /api/orders/:id/status  (protected - restaurant owner only)
// body: { status: 'accepted' | 'preparing' | 'out_for_delivery' | 'delivered' | 'cancelled' }
exports.updateOrderStatus = async (req, res) => {
  try {
    const { status: newStatus } = req.body;
    const order = await Order.findByPk(req.params.id, { include: [{ model: Restaurant, as: 'restaurant' }] });

    if (!order) {
      return res.status(404).json({ error: 'Order not found' });
    }
    if (order.restaurant.ownerId !== req.user.id) {
      return res.status(403).json({ error: 'Not authorized to update this order' });
    }

    const allowedNext = STATUS_FLOW[order.status] || [];
    if (!allowedNext.includes(newStatus)) {
      return res.status(400).json({
        error: `Cannot move order from '${order.status}' to '${newStatus}'`,
        allowedNext,
      });
    }

    order.status = newStatus;
    await order.save();

    return res.json({ message: 'Order status updated', order });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
};
