function toNumber(value) {
  if (value === null || value === undefined || value === "") return null;
  const n = Number(value);
  return Number.isNaN(n) ? null : n;
}

function percentChange(current, previous) {
  if (!previous || previous === 0 || current === null || current === undefined) return null;
  return ((current - previous) / previous) * 100;
}

function detectAnomaly(values) {
  const valid = values.filter((v) => Number.isFinite(v));
  if (valid.length < 4) return null;
  const mean = valid.reduce((acc, value) => acc + value, 0) / valid.length;
  const variance =
    valid.reduce((acc, value) => acc + (value - mean) ** 2, 0) / valid.length;
  const std = Math.sqrt(variance);
  if (!std) return null;

  for (let i = 0; i < values.length; i += 1) {
    const score = Math.abs((values[i] - mean) / std);
    if (score > 2.2) {
      return { index: i, value: values[i], zScore: score };
    }
  }
  return null;
}

function generateInsights({ rows, templateId, mapping }) {
  if (!rows?.length) return ["No data rows were detected in the uploaded file."];
  const lines = [];

  if (templateId === "financial-summary") {
    const revenueSeries = rows.map((row) => toNumber(row[mapping.revenue]));
    const expenseSeries = rows.map((row) => toNumber(row[mapping.expenses]));
    const currentRevenue = revenueSeries.at(-1);
    const previousRevenue = revenueSeries.at(-2);
    const currentExpenses = expenseSeries.at(-1);
    const revenueChange = percentChange(currentRevenue, previousRevenue);
    if (revenueChange !== null) {
      lines.push(
        `Revenue ${revenueChange >= 0 ? "increased" : "decreased"} by ${Math.abs(
          revenueChange
        ).toFixed(1)}% versus the previous period.`
      );
    }
    if (currentRevenue !== null && currentExpenses !== null) {
      const margin = ((currentRevenue - currentExpenses) / currentRevenue) * 100;
      lines.push(`Latest gross margin is ${margin.toFixed(1)}% based on uploaded data.`);
    }
    const anomaly = detectAnomaly(expenseSeries);
    if (anomaly) {
      lines.push(
        `Anomaly detected: expense value ${anomaly.value.toLocaleString()} appears unusually high in row ${anomaly.index + 1}.`
      );
    }
  }

  if (templateId === "accounting-overview") {
    const revenueSeries = rows.map((row) => toNumber(row[mapping.revenue]));
    const expenseSeries = rows.map((row) => toNumber(row[mapping.expenses]));
    const revenueTotal = revenueSeries.reduce((acc, value) => acc + (value || 0), 0);
    const expenseTotal = expenseSeries.reduce((acc, value) => acc + (value || 0), 0);
    if (revenueTotal > 0) {
      const profit = revenueTotal - expenseTotal;
      const margin = (profit / revenueTotal) * 100;
      lines.push(
        `Total revenue is ${revenueTotal.toLocaleString()} and total expenses are ${expenseTotal.toLocaleString()}, resulting in a ${margin.toFixed(1)}% aggregate margin.`
      );
    }
    const monthlyDelta = percentChange(revenueSeries.at(-1), revenueSeries.at(-2));
    if (monthlyDelta !== null) {
      lines.push(
        `Latest period revenue ${monthlyDelta >= 0 ? "improved" : "declined"} by ${Math.abs(
          monthlyDelta
        ).toFixed(1)}% compared with the prior period.`
      );
    }
  }

  if (templateId === "sales-report") {
    const categoryTotals = {};
    rows.forEach((row) => {
      const category = row[mapping.category] || "Unknown";
      const sales = toNumber(row[mapping.sales]) || 0;
      categoryTotals[category] = (categoryTotals[category] || 0) + sales;
    });
    const sorted = Object.entries(categoryTotals).sort((a, b) => b[1] - a[1]);
    if (sorted.length) {
      lines.push(`Top performing category: ${sorted[0][0]} (${sorted[0][1].toLocaleString()}).`);
    }
    if (sorted.length > 1) {
      const concentration = (sorted[0][1] / sorted.reduce((acc, entry) => acc + entry[1], 0)) * 100;
      lines.push(`Category concentration is ${concentration.toFixed(1)}% in the leading segment.`);
    }
  }

  if (templateId === "kpi-dashboard") {
    const statuses = rows.map((row) => {
      const actual = toNumber(row[mapping.actual]);
      const target = toNumber(row[mapping.target]);
      if (!Number.isFinite(actual) || !Number.isFinite(target) || target === 0) return null;
      return actual / target;
    });
    const valid = statuses.filter((value) => Number.isFinite(value));
    if (valid.length) {
      const avg = valid.reduce((a, b) => a + b, 0) / valid.length;
      lines.push(`Overall KPI attainment is ${(avg * 100).toFixed(1)}% across tracked indicators.`);
      const underTarget = valid.filter((value) => value < 1).length;
      lines.push(`${underTarget} KPI entries are currently below target.`);
    }
  }

  if (templateId === "overview") {
    const headers = Object.keys(rows[0] || {});
    lines.push(
      `The sheet contains ${rows.length} rows across ${headers.length} columns, and has been normalized to handle missing cells safely.`
    );
    const numericHeaders = headers.filter((header) =>
      rows.some((row) => Number.isFinite(toNumber(row[header])))
    );
    if (numericHeaders.length) {
      const mainMetric = numericHeaders[0];
      const series = rows.map((row) => toNumber(row[mainMetric])).filter((value) =>
        Number.isFinite(value)
      );
      if (series.length > 1) {
        const change = percentChange(series.at(-1), series.at(-2));
        if (change !== null) {
          lines.push(
            `${mainMetric} ${change >= 0 ? "increased" : "decreased"} by ${Math.abs(
              change
            ).toFixed(1)}% in the latest entry.`
          );
        }
      }
      const anomaly = detectAnomaly(series);
      if (anomaly) {
        lines.push(
          `Potential anomaly detected in ${mainMetric}: a value of ${anomaly.value.toLocaleString()} appears significantly different from the overall pattern.`
        );
      }
    } else {
      lines.push(
        "No stable numeric trend column was detected; the report focuses on a qualitative summary and cleaned data preview."
      );
    }
  }

  if (!lines.length) {
    lines.push("Data was processed successfully; add more rows for richer insight generation.");
  }
  return lines;
}

module.exports = {
  generateInsights,
};
