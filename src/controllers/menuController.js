const MenuItem = require('../models/MenuItem');
const Restaurant = require('../models/Restaurant');

// POST /api/menu  (protected - restaurant owner adds a dish)
exports.createMenuItem = async (req, res) => {
  try {
    const { name, price, description, restaurantId } = req.body;

    if (!name || price === undefined || !restaurantId) {
      return res.status(400).json({ error: 'name, price, and restaurantId are required' });
    }

    const restaurant = await Restaurant.findByPk(restaurantId);
    if (!restaurant) {
      return res.status(404).json({ error: 'Restaurant not found' });
    }
    if (restaurant.ownerId !== req.user.id) {
      return res.status(403).json({ error: 'Not authorized to add items to this restaurant' });
    }

    const menuItem = await MenuItem.create({ name, price, description, restaurantId });
    return res.status(201).json(menuItem);
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
};

// GET /api/menu/restaurant/:restaurantId  (public - view a restaurant's menu)
exports.getMenuByRestaurant = async (req, res) => {
  try {
    const items = await MenuItem.findAll({
      where: { restaurantId: req.params.restaurantId },
    });
    return res.json(items);
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
};

// PUT /api/menu/:id  (protected - toggle availability, update price, etc.)
exports.updateMenuItem = async (req, res) => {
  try {
    const item = await MenuItem.findByPk(req.params.id, { include: 'restaurant' });
    if (!item) {
      return res.status(404).json({ error: 'Menu item not found' });
    }
    if (item.restaurant.ownerId !== req.user.id) {
      return res.status(403).json({ error: 'Not authorized to edit this item' });
    }

    await item.update(req.body);
    return res.json(item);
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
};

// DELETE /api/menu/:id  (protected)
exports.deleteMenuItem = async (req, res) => {
  try {
    const item = await MenuItem.findByPk(req.params.id, { include: 'restaurant' });
    if (!item) {
      return res.status(404).json({ error: 'Menu item not found' });
    }
    if (item.restaurant.ownerId !== req.user.id) {
      return res.status(403).json({ error: 'Not authorized to delete this item' });
    }

    await item.destroy();
    return res.json({ message: 'Menu item deleted' });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
};
