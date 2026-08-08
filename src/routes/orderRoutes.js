const express = require('express');
const router = express.Router();
const auth = require('../middleware/authMiddleware');
const {
  createOrder,
  getMyOrders,
  getRestaurantOrders,
  updateOrderStatus,
} = require('../controllers/orderController');

router.post('/', auth, createOrder);
router.get('/mine', auth, getMyOrders);
router.get('/restaurant/:restaurantId', auth, getRestaurantOrders);
router.put('/:id/status', auth, updateOrderStatus);

module.exports = router;
