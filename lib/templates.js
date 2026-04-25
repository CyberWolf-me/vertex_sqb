const REPORT_TEMPLATES = [
  {
    id: "accounting-overview",
    name: "Accounting Overview",
    description: "High-level accounting summary for P&L style spreadsheets.",
    requiredFields: ["date", "revenue", "expenses", "category"],
    suggestedChart: "line",
  },
  {
    id: "overview",
    name: "General Business Overview",
    description: "Readable overview for mixed or partially structured sheets.",
    requiredFields: [],
    suggestedChart: "bar",
  },
  {
    id: "financial-summary",
    name: "Financial Summary Report",
    description: "Revenue, costs, and margin snapshot with monthly trend.",
    requiredFields: ["date", "revenue", "expenses", "category"],
    suggestedChart: "line",
  },
  {
    id: "sales-report",
    name: "Sales Report",
    description: "Sales by category and region with top performers.",
    requiredFields: ["date", "sales", "category", "region"],
    suggestedChart: "bar",
  },
  {
    id: "kpi-dashboard",
    name: "KPI Dashboard",
    description: "Key KPIs and target attainment for leadership updates.",
    requiredFields: ["date", "kpi", "actual", "target"],
    suggestedChart: "pie",
  },
];

module.exports = {
  REPORT_TEMPLATES,
};
