const Restaurant = require('../models/Restaurant');

// POST /api/restaurants  (protected - only logged-in users, ideally role='restaurant')
exports.createRestaurant = async (req, res) => {
  try {
    const { name, address, cuisineType, imageUrl } = req.body;

    if (!name) {
      return res.status(400).json({ error: 'Restaurant name is required' });
    }

    const restaurant = await Restaurant.create({
      name,
      address,
      cuisineType,
      imageUrl,
      ownerId: req.user.id, // comes from the JWT via authMiddleware
    });

    return res.status(201).json(restaurant);
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
};

// GET /api/restaurants  (public - customers browsing, like the Zomato homepage)
exports.getAllRestaurants = async (req, res) => {
  try {
    const restaurants = await Restaurant.findAll();
    return res.json(restaurants);
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
};

// GET /api/restaurants/:id  (public - single restaurant page)
exports.getRestaurantById = async (req, res) => {
  try {
    const restaurant = await Restaurant.findByPk(req.params.id);
    if (!restaurant) {
      return res.status(404).json({ error: 'Restaurant not found' });
    }
    return res.json(restaurant);
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
};

// PUT /api/restaurants/:id  (protected - only the owner should be able to edit)
exports.updateRestaurant = async (req, res) => {
  try {
    const restaurant = await Restaurant.findByPk(req.params.id);
    if (!restaurant) {
      return res.status(404).json({ error: 'Restaurant not found' });
    }
    if (restaurant.ownerId !== req.user.id) {
      return res.status(403).json({ error: 'Not authorized to edit this restaurant' });
    }

    await restaurant.update(req.body);
    return res.json(restaurant);
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
};

// DELETE /api/restaurants/:id  (protected - only the owner)
exports.deleteRestaurant = async (req, res) => {
  try {
    const restaurant = await Restaurant.findByPk(req.params.id);
    if (!restaurant) {
      return res.status(404).json({ error: 'Restaurant not found' });
    }
    if (restaurant.ownerId !== req.user.id) {
      return res.status(403).json({ error: 'Not authorized to delete this restaurant' });
    }

    await restaurant.destroy();
    return res.json({ message: 'Restaurant deleted' });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
};
