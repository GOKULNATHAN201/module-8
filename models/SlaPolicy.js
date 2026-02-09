const mongoose = require('mongoose');

const slaPolicySchema = new mongoose.Schema({
    name: { type: String, required: true },
    priority: { type: String, required: true }, // Links to Ticket priority
    responseTimeThreshold: { type: Number, required: true }, // In Minutes
    resolutionTimeThreshold: { type: Number, required: true } // In Minutes
});

module.exports = mongoose.model('SlaPolicy', slaPolicySchema);
