const mongoose = require('mongoose');
const dotenv = require('dotenv');
const connectDB = require('./utils/db');
const User = require('./models/User');
const Ticket = require('./models/Ticket');
const SlaPolicy = require('./models/SlaPolicy');

dotenv.config();
connectDB();

const seedData = async () => {
    try {
        await User.deleteMany();
        await Ticket.deleteMany();
        await SlaPolicy.deleteMany();

        console.log('Data Cleared...');

        // Create Users (Agents)
        const agents = await User.insertMany([
            { name: 'Alice Johnson', email: 'alice@helpdesk.com', role: 'Agent', department: 'IT' },
            { name: 'Bob Smith', email: 'bob@helpdesk.com', role: 'Agent', department: 'Billing' },
            { name: 'Charlie Davis', email: 'charlie@helpdesk.com', role: 'Agent', department: 'IT' },
            { name: 'Diana Evans', email: 'diana@helpdesk.com', role: 'Agent', department: 'HR' },
            { name: 'Ethan Hunt', email: 'ethan@helpdesk.com', role: 'Agent', department: 'IT' }
        ]);

        console.log('Agents Created...');

        // Create SLA Policies
        await SlaPolicy.insertMany([
            { name: 'Standard IT', priority: 'Medium', responseTimeThreshold: 60, resolutionTimeThreshold: 240 },
            { name: 'Urgent Billing', priority: 'High', responseTimeThreshold: 30, resolutionTimeThreshold: 120 },
            { name: 'Critical Outage', priority: 'Critical', responseTimeThreshold: 15, resolutionTimeThreshold: 60 }
        ]);

        // Generate Tickets
        const tickets = [];
        const statuses = ['Open', 'In Progress', 'Resolved', 'Closed'];
        const priorities = ['Low', 'Medium', 'High', 'Critical'];
        const categories = ['IT', 'Billing', 'HR', 'Network'];

        const now = new Date();

        for (let i = 0; i < 100; i++) {
            const status = statuses[Math.floor(Math.random() * statuses.length)];
            const priority = priorities[Math.floor(Math.random() * priorities.length)];
            const category = categories[Math.floor(Math.random() * categories.length)];
            const agent = agents[Math.floor(Math.random() * agents.length)];

            // Random date in the last 30 days
            const daysAgo = Math.floor(Math.random() * 30);
            const createdAt = new Date();
            createdAt.setDate(now.getDate() - daysAgo);

            let closedAt = null;
            if (status === 'Closed' || status === 'Resolved') {
                // Close it 1-48 hours after creation
                const hoursToResolve = Math.floor(Math.random() * 48) + 1;
                closedAt = new Date(createdAt.getTime() + (hoursToResolve * 60 * 60 * 1000));
            }

            // Simulate SLA Breach randomly
            const slaBreached = Math.random() < 0.2; // 20% breach rate

            tickets.push({
                title: `Ticket Issue #${i + 1}`,
                description: `Description for ticket #${i + 1}`,
                status,
                priority,
                category,
                agentId: agent._id,
                createdAt,
                closedAt,
                slaBreached,
                tags: ['sample']
            });
        }

        await Ticket.insertMany(tickets);
        console.log('Tickets Created...');

        console.log('Data Imported!');
        process.exit();
    } catch (error) {
        console.error(`${error}`);
        process.exit(1);
    }
};

seedData();
