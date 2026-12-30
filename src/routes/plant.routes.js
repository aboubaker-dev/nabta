const express = require('express');
const { protect } = require('../middlewares/auth.middleware');
const upload = require('../middlewares/upload.middleware');
const { getMyPlants, getPlantDetails, savePhoto } = require('../controllers/plant.controller');
const router = express.Router();

router.get('/', protect, getMyPlants);
router.get('/:id', protect, getPlantDetails);
router.patch('/:id/photo', protect, upload.single('image'), savePhoto);

module.exports = router;
