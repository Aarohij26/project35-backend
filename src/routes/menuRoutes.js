const express = require('express');
const router = express.Router();
const auth = require('../middleware/authMiddleware');
const {
  createMenuItem,
  getMenuByRestaurant,
  updateMenuItem,
  deleteMenuItem,
} = require('../controllers/menuController');

router.get('/restaurant/:restaurantId', getMenuByRestaurant);
router.post('/', auth, createMenuItem);
router.put('/:id', auth, updateMenuItem);
router.delete('/:id', auth, deleteMenuItem);

module.exports = router;
