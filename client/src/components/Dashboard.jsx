import React, { useEffect, useState } from 'react';
import axios from 'axios';
import {
    Chart as ChartJS,
    CategoryScale,
    LinearScale,
    BarElement,
    Title,
    Tooltip,
    Legend,
    ArcElement,
    PointElement,
    LineElement,
} from 'chart.js';
import { Bar, Pie, Doughnut, Line } from 'react-chartjs-2';
import './Dashboard.css';

ChartJS.register(
    CategoryScale,
    LinearScale,
    BarElement,
    Title,
    Tooltip,
    Legend,
    ArcElement,
    PointElement,
    LineElement
);

const Dashboard = () => {
    const [distribution, setDistribution] = useState([]);
    const [priorityDist, setPriorityDist] = useState([]); // New State
    const [agentPerf, setAgentPerf] = useState([]);
    const [slaStats, setSlaStats] = useState(null);
    const [stats, setStats] = useState(null); // New State
    const [trends, setTrends] = useState([]);
    const [interval, setIntervalState] = useState('day'); // 'day' | 'week' | 'month'

    useEffect(() => {
        fetchData(interval);
    }, [interval]);

    const fetchData = async (currInterval = 'day') => {
        try {
            const period = currInterval === 'day' ? 'daily' : (currInterval === 'week' ? 'weekly' : 'monthly');
            const [distRes, priorityDistRes, agentRes, slaRes, trendsRes, statsRes] = await Promise.all([
                axios.get('/api/reports/distribution?groupBy=status'),
                axios.get('/api/reports/distribution?groupBy=priority'),
                axios.get('/api/reports/agents'),
                axios.get('/api/reports/sla'),
                axios.get(`/api/reports/trends?interval=${currInterval}`),
                axios.get(`/api/reports/stats?period=${period}`)
            ]);

            setDistribution(distRes.data);
            setPriorityDist(priorityDistRes.data);
            setAgentPerf(agentRes.data);
            setSlaStats(slaRes.data);
            setStats(statsRes.data);
            setTrends(trendsRes.data);
        } catch (error) {
            console.error("Error fetching analytics:", error);
        }
    };

    // Chart Data Configurations
    const statusData = {
        labels: distribution.map(d => d.label),
        datasets: [
            {
                label: '# of Tickets',
                data: distribution.map(d => d.count),
                backgroundColor: [
                    'rgba(255, 99, 132, 0.6)',
                    'rgba(54, 162, 235, 0.6)',
                    'rgba(255, 206, 86, 0.6)',
                    'rgba(75, 192, 192, 0.6)',
                ],
                borderColor: [
                    'rgba(255, 99, 132, 1)',
                    'rgba(54, 162, 235, 1)',
                    'rgba(255, 206, 86, 1)',
                    'rgba(75, 192, 192, 1)',
                ],
                borderWidth: 1,
            },
        ],
    };

    const priorityData = {
        labels: priorityDist.map(d => d.label),
        datasets: [
            {
                label: 'Tickets by Priority',
                data: priorityDist.map(d => d.count),
                backgroundColor: 'rgba(255, 205, 86, 0.6)',
            },
        ],
    };

    const agentData = {
        labels: agentPerf.map(a => a.agentName),
        datasets: [
            {
                label: 'Avg Resolution Time (min)',
                data: agentPerf.map(a => a.avgResolutionTime),
                backgroundColor: 'rgba(153, 102, 255, 0.6)',
            },
            {
                label: 'Resolved Tickets',
                data: agentPerf.map(a => a.ticketsResolved),
                backgroundColor: 'rgba(255, 159, 64, 0.6)',
            },
        ],
    };

    const slaData = {
        labels: ['Met', 'Breached'],
        datasets: [
            {
                data: slaStats ? [slaStats.metTickets, slaStats.breachedTickets] : [0, 0],
                backgroundColor: ['rgba(75, 192, 192, 0.6)', 'rgba(255, 99, 132, 0.6)'],
            },
        ],
    };

    const trendData = {
        labels: trends.map(t => t._id),
        datasets: [
            {
                label: 'New Tickets',
                data: trends.map(t => t.count),
                borderColor: 'rgb(53, 162, 235)',
                backgroundColor: 'rgba(53, 162, 235, 0.5)',
                tension: 0.3
            },
        ],
    };

    return (
        <div className="dashboard-container">
            <header className="dashboard-header">
                <div>
                    <h1>Helpdesk Analytics Dashboard</h1>
                    <p className="subtitle">Visualizing {interval === 'day' ? 'Daily' : (interval === 'week' ? 'Weekly' : 'Monthly')} Performance</p>
                </div>
                <div className="filter-group">
                    <button
                        className={`filter-btn ${interval === 'day' ? 'active' : ''}`}
                        onClick={() => setIntervalState('day')}
                    >Daily</button>
                    <button
                        className={`filter-btn ${interval === 'week' ? 'active' : ''}`}
                        onClick={() => setIntervalState('week')}
                    >Weekly</button>
                    <button
                        className={`filter-btn ${interval === 'month' ? 'active' : ''}`}
                        onClick={() => setIntervalState('month')}
                    >Monthly</button>
                    <button className="refresh-btn" onClick={() => fetchData(interval)}>Refresh</button>
                </div>
            </header>

            <div className="kpi-row">
                <div className="kpi-card">
                    <h3>Total Tickets</h3>
                    <p>{slaStats?.totalTickets || 0}</p>
                </div>
                <div className="kpi-card">
                    <h3>SLA Compliance</h3>
                    <p className={slaStats?.compliancePercentage >= 90 ? 'good' : 'bad'}>
                        {slaStats?.compliancePercentage.toFixed(1)}%
                    </p>
                </div>
                <div className="kpi-card">
                    <h3>Open Critical</h3>
                    <p className="bad">{stats?.openCriticalCount || 0}</p>
                </div>
                <div className="kpi-card">
                    <h3>Avg Response</h3>
                    <p>{stats?.avgResolutionTime || 0}m</p>
                </div>
            </div>

            <div className="charts-grid">
                <div className="chart-card wide">
                    <h3>Ticket Volume Trends</h3>
                    <div className="chart-wrapper">
                        <Line options={{ responsive: true, maintainAspectRatio: false }} data={trendData} />
                    </div>
                </div>

                <div className="chart-card">
                    <h3>Tickets by Status</h3>
                    <div className="chart-wrapper">
                        <Pie options={{ responsive: true, maintainAspectRatio: false }} data={statusData} />
                    </div>
                </div>

                <div className="chart-card">
                    <h3>Tickets by Priority</h3>
                    <div className="chart-wrapper">
                        <Bar options={{ responsive: true, maintainAspectRatio: false }} data={priorityData} />
                    </div>
                </div>

                <div className="chart-card">
                    <h3>SLA Breaches</h3>
                    <div className="chart-wrapper">
                        <Doughnut options={{ responsive: true, maintainAspectRatio: false }} data={slaData} />
                    </div>
                </div>

                <div className="chart-card wide">
                    <h3>Agent Performance</h3>
                    <div className="chart-wrapper">
                        <Bar options={{ responsive: true, maintainAspectRatio: false }} data={agentData} />
                    </div>
                </div>
            </div>
        </div>
    );
};

export default Dashboard;
