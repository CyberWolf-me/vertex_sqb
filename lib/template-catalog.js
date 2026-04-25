const { REPORT_TEMPLATES } = require("./templates");
const { listCustomTemplates } = require("./data-store");

function toBuiltInTemplate(template) {
  return {
    ...template,
    source: "builtin",
    custom: false,
  };
}

function toCustomTemplate(template) {
  return {
    id: template.id,
    name: template.name,
    description: template.description || "Custom template",
    requiredFields: Array.isArray(template.requiredFields) ? template.requiredFields : [],
    suggestedChart: template.chartType || "line",
    chartType: template.chartType || "line",
    reportDescriptor: template.reportDescriptor || "",
    chartLabel: template.chartLabel || "",
    sections: template.sections || { cover: true, narrative: true, chart: true, appendix: false },
    styleOverrides: template.styleOverrides || {},
    source: "custom",
    custom: true,
    organizationId: template.organizationId || "",
    userId: template.userId || "",
  };
}

function listAllTemplates(input = {}) {
  const builtIns = REPORT_TEMPLATES.map(toBuiltInTemplate);
  const customs = listCustomTemplates({
    userId: input.userId || "",
    organizationId: input.organizationId || "",
  }).map(toCustomTemplate);
  return [...customs, ...builtIns];
}

function getTemplateById(templateId, input = {}) {
  const all = listAllTemplates(input);
  return all.find((template) => template.id === templateId) || null;
}

module.exports = {
  getTemplateById,
  listAllTemplates,
};
