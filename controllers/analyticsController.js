const Ticket = require('../models/Ticket');
const User = require('../models/User');

// @desc    Get ticket distribution by status, priority, or category
// @route   GET /api/reports/distribution
exports.getTicketDistribution = async (req, res) => {
    try {
        const { groupBy = 'status', fromDate, toDate } = req.query; // 'status' | 'priority' | 'category'

        const dateFilter = {};
        if (fromDate && toDate) {
            dateFilter.createdAt = {
                $gte: new Date(fromDate),
                $lte: new Date(toDate)
            };
        } else if (fromDate) {
            dateFilter.createdAt = { $gte: new Date(fromDate) };
        }

        const matchStage = Object.keys(dateFilter).length > 0 ? { $match: dateFilter } : { $match: {} };

        const distribution = await Ticket.aggregate([
            matchStage,
            {
                $group: {
                    _id: `$${groupBy}`,
                    count: { $sum: 1 }
                }
            },
            {
                $project: {
                    label: "$_id",
                    count: 1,
                    _id: 0
                }
            },
            { $sort: { count: -1 } }
        ]);

        res.json(distribution);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// @desc    Get Agent Performance (Resolution Time & Ticket Volume)
// @route   GET /api/reports/agents
exports.getAgentPerformance = async (req, res) => {
    try {
        const performance = await Ticket.aggregate([
            {
                $match: {
                    status: { $in: ['Resolved', 'Closed'] },
                    closedAt: { $exists: true },
                    agentId: { $ne: null }
                }
            },
            {
                $project: {
                    agentId: 1,
                    resolutionTimeMinutes: {
                        $divide: [{ $subtract: ["$closedAt", "$createdAt"] }, 1000 * 60]
                    }
                }
            },
            {
                $group: {
                    _id: "$agentId",
                    avgResolutionTime: { $avg: "$resolutionTimeMinutes" },
                    ticketsResolved: { $sum: 1 }
                }
            },
            {
                $lookup: {
                    from: "users",
                    localField: "_id",
                    foreignField: "_id",
                    as: "agent"
                }
            },
            {
                $project: {
                    agentName: { $arrayElemAt: ["$agent.name", 0] },
                    avgResolutionTime: { $round: ["$avgResolutionTime", 0] }, // Rounded to nearest minute
                    ticketsResolved: 1
                }
            },
            { $sort: { ticketsResolved: -1 } }
        ]);

        res.json(performance);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// @desc    Get SLA Compliance Statistics
// @route   GET /api/reports/sla
exports.getSlaCompliance = async (req, res) => {
    try {
        const compliance = await Ticket.aggregate([
            {
                $group: {
                    _id: null,
                    totalTickets: { $sum: 1 },
                    breachedTickets: {
                        $sum: { $cond: ["$slaBreached", 1, 0] }
                    }
                }
            },
            {
                $project: {
                    _id: 0,
                    totalTickets: 1,
                    breachedTickets: 1,
                    metTickets: { $subtract: ["$totalTickets", "$breachedTickets"] },
                    compliancePercentage: {
                        $multiply: [
                            { $divide: [{ $subtract: ["$totalTickets", "$breachedTickets"] }, "$totalTickets"] },
                            100
                        ]
                    }
                }
            }
        ]);

        res.json(compliance[0] || { totalTickets: 0, compliancePercentage: 100 });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// @desc    Get Ticket Volume Trends (Daily/Monthly)
// @route   GET /api/reports/trends
exports.getTicketTrends = async (req, res) => {
    try {
        const { interval = 'day' } = req.query; // 'day' | 'week' | 'month'

        let format = "%Y-%m-%d";
        if (interval === 'month') format = "%Y-%m";
        if (interval === 'week') format = "%Y-W%V";

        const trends = await Ticket.aggregate([
            {
                $group: {
                    _id: { $dateToString: { format: format, date: "$createdAt" } },
                    count: { $sum: 1 }
                }
            },
            { $sort: { _id: 1 } }
        ]);

        res.json(trends);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// @desc    Get Dashboard Summary Stats (Open Critical, Avg Resolution, etc.)
// @route   GET /api/reports/stats
exports.getDashboardStats = async (req, res) => {
    try {
        const { period = 'monthly' } = req.query; // 'daily' | 'weekly' | 'monthly'

        const dateFilter = {};
        const now = new Date();
        if (period === 'daily') {
            dateFilter.createdAt = { $gte: new Date(now.setDate(now.getDate() - 1)) };
        } else if (period === 'weekly') {
            dateFilter.createdAt = { $gte: new Date(now.setDate(now.getDate() - 7)) };
        } else if (period === 'monthly') {
            dateFilter.createdAt = { $gte: new Date(now.setMonth(now.getMonth() - 1)) };
        }

        // 1. Open Critical Tickets (within period)
        const openCriticalCount = await Ticket.countDocuments({
            ...dateFilter,
            status: 'Open',
            priority: 'Critical'
        });

        // 2. Global Average Resolution Time (for all Closed/Resolved tickets within period)
        const avgResolutionData = await Ticket.aggregate([
            {
                $match: {
                    ...dateFilter,
                    status: { $in: ['Resolved', 'Closed'] },
                    closedAt: { $exists: true }
                }
            },
            {
                $project: {
                    resolutionTimeMinutes: {
                        $divide: [{ $subtract: ["$closedAt", "$createdAt"] }, 1000 * 60]
                    }
                }
            },
            {
                $group: {
                    _id: null,
                    avgTime: { $avg: "$resolutionTimeMinutes" }
                }
            }
        ]);

        const avgResolutionTime = avgResolutionData.length > 0
            ? Math.round(avgResolutionData[0].avgTime)
            : 0;

        res.json({
            openCriticalCount,
            avgResolutionTime
        });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};
