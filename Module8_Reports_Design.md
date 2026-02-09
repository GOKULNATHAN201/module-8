# Design Specification: Module 8 - Reports & Analytics

This document outlines the design for the Reports & Analytics module of the Helpdesk/Ticketing System, focusing on MongoDB data modeling, aggregation pipelines, and dashboard architecture.

## 1. System Architecture

The architecture follows a standard RESTful service pattern where the Analytics Module aggregates data directly from the MongoDB replica set (secondary read preference recommended for heavy reports) or the primary if real-time consistency is critical.

```mermaid
graph TD
    Client[Web Client / Dashboard]
    API[API Server / Reports Module]
    Auth[Auth Middleware]
    DB[(MongoDB Cluster)]
    
    Client -- "GET /api/reports/*" --> Auth
    Auth -- Verified --> API
    API -- "Aggregation Pipelines" --> DB
    DB -- "Aggregated Results" --> API
    API -- "JSON Response" --> Client
    
    subgraph "Data Layer"
        DB
    end
    
    subgraph "Application Layer"
        Auth
        API
    end
    
    subgraph "Frontend"
        Client
    end
```

## 2. MongoDB Schema Design

The following collections are designed to support efficient querying and aggregation.

### `tickets` Collection
Main collection for storing ticket data. Indexed for filtering and sorting.

```json
{
  "_id": "ObjectId",
  "title": "String",
  "description": "String",
  "status": "String", // Enum: ['Open', 'In Progress', 'Resolved', 'Closed']
  "priority": "String", // Enum: ['Low', 'Medium', 'High', 'Critical']
  "category": "String", // Enum: ['IT', 'HR', 'Billing', etc.]
  "agentId": "ObjectId", // Ref: users
  "requesterId": "ObjectId", // Ref: users
  "createdAt": "Date",
  "updatedAt": "Date",
  "closedAt": "Date", // Nullable
  "firstResponseAt": "Date", // Nullable
  "slaDueDate": "Date",
  "slaBreached": "Boolean", // Pre-calculated for easier querying
  "tags": ["String"]
}
```

**Indexes:**
- `{ status: 1 }`
- `{ priority: 1 }`
- `{ agentId: 1 }`
- `{ createdAt: -1 }` // For time-range filtering
- `{ closedAt: 1 }`
- `{ slaBreached: 1 }`

### `users` Collection
Stores agent and requester information.

```json
{
  "_id": "ObjectId",
  "name": "String",
  "email": "String",
  "role": "String", // Enum: ['Admin', 'Agent', 'User']
  "department": "String"
}
```

### `slaPolicies` Collection
Defines the rules for SLA tracking.

```json
{
  "_id": "ObjectId",
  "name": "String",
  "priority": "String",
  "responseTimeThreshold": "Number", // In Minutes
  "resolutionTimeThreshold": "Number" // In Minutes
}
```

### `auditLogs` Collection
Tracks lifecycle changes for historical performance analysis.

```json
{
  "_id": "ObjectId",
  "ticketId": "ObjectId", // Ref: tickets
  "action": "String", // e.g., 'STATUS_CHANGE', 'ASSIGNMENT'
  "previousValue": "Mixed",
  "newValue": "Mixed",
  "performedBy": "ObjectId", // Ref: users
  "timestamp": "Date"
}
```

## 3. Sample Aggregation Queries

These pipelines demonstrate how to extract Key Performance Indicators (KPIs).

### A. Ticket Distribution by Status
*Visual*: Pie Chart
```javascript
db.tickets.aggregate([
  {
    $match: {
      createdAt: { $gte: ISODate("2023-01-01"), $lt: ISODate("2023-02-01") } // Date Filter
    }
  },
  {
    $group: {
      _id: "$status",
      count: { $sum: 1 }
    }
  },
  {
    $project: {
      status: "$_id",
      count: 1,
      _id: 0
    }
  }
]);
```

### B. Agent Performance (Avg Resolution Time)
*Visual*: Bar Chart
```javascript
db.tickets.aggregate([
  {
    $match: {
      status: "Closed",
      closedAt: { $exists: true }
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
      avgResolutionTime: { $round: ["$avgResolutionTime", 2] },
      ticketsResolved: 1
    }
  }
]);
```

### C. SLA Compliance Rate
*Visual*: Gauge / Donut Chart
```javascript
db.tickets.aggregate([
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
      compliancePercentage: {
        $multiply: [
          { $divide: [{ $subtract: ["$totalTickets", "$breachedTickets"] }, "$totalTickets"] },
          100
        ]
      }
    }
  }
]);
```

### D. Monthly Ticket Trend
*Visual*: Line Chart
```javascript
db.tickets.aggregate([
  {
    $group: {
      _id: { $dateToString: { format: "%Y-%m", date: "$createdAt" } },
      count: { $sum: 1 }
    }
  },
  { $sort: { _id: 1 } }
]);
```

## 4. Analytics Dashboard Flow

The dashboard is designed as a modular grid layout.

### User Journey
1.  **Overview Page (Landing)**
    *   **Top Bar**: Global Filters (Date Range: Today, Week, Month; Department: All).
    *   **KPI Cards**: Total Tickets, SLA Met %, Avg Response Time, Open Critical Tickets.
    *   **Main View**:
        *   Row 1: Ticket Volume Trend (Line Chart).
        *   Row 2: Tickets by Status (Pie) | Tickets by Priority (Bar).
        
2.  **Agent Performance Tab**
    *   Table listing Agents with columns:
        *   Assigned Tickets
        *   Resolved Tickets
        *   Avg Resolution Time
        *   CSAT Score (if available)
    *   Clicking an Agent drills down to their individual stats.

3.  **SLA Reports Tab**
    *   Heatmap showing Breaches by Day of Week / Hour.
    *   List of currently At-Risk Tickets (Approaching Breach).

### Dashboard Layout Wireframe (Mermaid)

```mermaid
graph TD
    Nav[Sidebar Navigation] -->|Select| Reports[Reports Module]
    
    Reports --> Dashboard[Main Dashboard]
    Dashboard --> Filters[Global Filters]
    
    Dashboard --> KPI_Row[KPI Cards: Volume, SLA, Backlog]
    
    Dashboard --> Charts_Row1[Line Chart: Incoming vs Solved]
    
    Dashboard --> Charts_Row2[Distribution Charts]
    Charts_Row2 --> Pie[By Status]
    Charts_Row2 --> Bar[By Category]
    
    Reports --> AgentView[Agent Performance View]
    AgentView --> AgentTable[Agent Metrics Table]
    
    Reports --> SLAMetrics[SLA Analytics View]
    SLAMetrics --> ComplianceChart[Compliance Trend]
```
