const mongoose = require('mongoose');

const ticketSchema = new mongoose.Schema({
    title: { type: String, required: true },
    description: { type: String, required: true },
    status: {
        type: String,
        enum: ['Open', 'In Progress', 'Resolved', 'Closed'],
        default: 'Open',
        index: true
    },
    priority: {
        type: String,
        enum: ['Low', 'Medium', 'High', 'Critical'],
        default: 'Medium',
        index: true
    },
    category: { type: String, required: true },
    agentId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true },
    requesterId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    closedAt: { type: Date, index: true },
    slaDueDate: { type: Date },
    slaBreached: { type: Boolean, default: false, index: true },
    tags: [String]
}, { timestamps: true });

// Compound index for date range reporting
ticketSchema.index({ createdAt: -1 });

module.exports = mongoose.model('Ticket', ticketSchema);
