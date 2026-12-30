const express = require('express');
const { protect } = require('../middlewares/auth.middleware');
const { getMyPlants, getPlantDetails } = require('../controllers/plant.controller');
const router = express.Router();

router.get('/', protect, getMyPlants);
router.get('/:id', protect, getPlantDetails);

module.exports = router;
