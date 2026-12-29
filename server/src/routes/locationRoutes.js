const express = require('express');
const router = express.Router();
const { verifyToken } = require('../middleware/authMiddleware');
const {
  getAllLocations,
  createSection,
  updateSection,
  deleteSection,
  createShelf,
  updateShelf,
  deleteShelf,
} = require('../controllers/locationController');

router.get('/', verifyToken, getAllLocations);

router.post('/sections', verifyToken, createSection);
router.put('/sections/:id', verifyToken, updateSection);
router.delete('/sections/:id', verifyToken, deleteSection);

router.post('/shelves', verifyToken, createShelf);
router.put('/shelves/:id', verifyToken, updateShelf);
router.delete('/shelves/:id', verifyToken, deleteShelf);

module.exports = router;
