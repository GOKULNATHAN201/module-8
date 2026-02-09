const express = require('express');
const router = express.Router();
const {
    getTicketDistribution,
    getAgentPerformance,
    getSlaCompliance,
    getTicketTrends,
    getDashboardStats
} = require('../controllers/analyticsController');

router.get('/stats', getDashboardStats);
router.get('/distribution', getTicketDistribution);
router.get('/agents', getAgentPerformance);
router.get('/sla', getSlaCompliance);
router.get('/trends', getTicketTrends);

module.exports = router;
