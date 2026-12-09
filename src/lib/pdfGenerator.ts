import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import type {
  AiReportRecord,
  CostEstimateRecord,
  CrackAnalysisRecord,
  ProjectScheduleRecord,
  SafetyInspectionRecord,
} from '../types/platform';

export function downloadEngineeringPdf(
  report: AiReportRecord,
  safetyInspections: SafetyInspectionRecord[],
  crackAnalyses: CrackAnalysisRecord[],
  schedules: ProjectScheduleRecord[],
  estimates: CostEstimateRecord[],
): void {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 40;
  let cursorY = 44;

  // Header Banner
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, pageWidth, 96, 'F');

  doc.setTextColor(245, 158, 11);
  doc.setFontSize(9);
  doc.setFont('helvetica', 'bold');
  doc.text('MULTIMODAL CONSTRUCTION INTELLIGENCE PLATFORM', margin, 30);

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(17);
  doc.text(report.reportTitle.slice(0, 72), margin, 54);

  doc.setTextColor(203, 213, 225);
  doc.setFontSize(9.5);
  doc.setFont('helvetica', 'normal');
  const dateLabel = new Date(report.createdAtIso || Date.now()).toLocaleDateString();
  doc.text(
    `Project: ${report.projectName}   |   Inspector: ${report.inspectorName}   |   Risk Rating: ${report.overallRiskRating}   |   Date: ${dateLabel}`,
    margin,
    76,
  );

  cursorY = 120;

  const addSection = (title: string, body: string) => {
    if (cursorY > 700) {
      doc.addPage();
      cursorY = 48;
    }
    doc.setTextColor(15, 23, 42);
    doc.setFontSize(12);
    doc.setFont('helvetica', 'bold');
    doc.text(title, margin, cursorY);
    cursorY += 16;

    doc.setTextColor(51, 65, 85);
    doc.setFontSize(10);
    doc.setFont('helvetica', 'normal');
    const lines = doc.splitTextToSize(body || 'No data logged.', pageWidth - margin * 2);
    doc.text(lines, margin, cursorY);
    cursorY += lines.length * 14 + 16;
  };

  addSection('1. Executive Summary', report.executiveSummary);
  addSection('2. Site Safety & PPE Compliance Overview', report.safetyOverview);

  if (safetyInspections.length > 0) {
    autoTable(doc, {
      startY: cursorY,
      margin: { left: margin, right: margin },
      head: [['Site & Zone', 'Workers', 'Missing Helmets', 'Missing Vests', 'Compliance', 'Risk']],
      body: safetyInspections.slice(0, 8).map((s) => [
        `${s.siteName} (${s.siteZone})`,
        String(s.workersDetected),
        String(s.helmetsMissing),
        String(s.vestsMissing),
        `${s.complianceRate}%`,
        s.riskLevel,
      ]),
      headStyles: { fillColor: [15, 23, 42], fontSize: 8.5 },
      bodyStyles: { fontSize: 8.5 },
    });
    cursorY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 20;
  }

  addSection('3. Structural Concrete Crack Diagnostics', report.structuralOverview);

  if (crackAnalyses.length > 0) {
    autoTable(doc, {
      startY: cursorY,
      margin: { left: margin, right: margin },
      head: [['Structure & Element', 'Cracks Found', 'Max Width (mm)', 'Severity']],
      body: crackAnalyses.slice(0, 8).map((c) => [
        `${c.structureName} (${c.elementType})`,
        String(c.cracksDetected),
        `${c.estimatedMaxWidthMm} mm`,
        c.maxSeverity,
      ]),
      headStyles: { fillColor: [15, 23, 42], fontSize: 8.5 },
      bodyStyles: { fontSize: 8.5 },
    });
    cursorY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 20;
  }

  addSection('4. Schedule & Budget Alignment', report.scheduleCostOverview);

  if (schedules.length > 0) {
    const latestSchedule = schedules[0];
    autoTable(doc, {
      startY: cursorY,
      margin: { left: margin, right: margin },
      head: [['Schedule Phase', 'Timeline', 'Crew Size', 'Key Milestone']],
      body: latestSchedule.phases.slice(0, 10).map((p) => [
        p.phaseName,
        `Week ${p.startWeek} - ${p.startWeek + p.durationWeeks - 1}`,
        String(p.crewSize),
        p.milestone,
      ]),
      headStyles: { fillColor: [217, 119, 6], fontSize: 8.5 },
      bodyStyles: { fontSize: 8.5 },
    });
    cursorY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 20;
  }

  if (estimates.length > 0) {
    const latestEstimate = estimates[0];
    autoTable(doc, {
      startY: cursorY,
      margin: { left: margin, right: margin },
      head: [['Material / Resource', 'Category', 'Qty', 'Unit Price', 'Subtotal']],
      body: latestEstimate.items.slice(0, 15).map((it) => [
        it.name,
        it.category,
        `${it.quantity} ${it.unit}`,
        `${latestEstimate.currency} ${it.unitPrice.toLocaleString()}`,
        `${latestEstimate.currency} ${Math.round(it.quantity * it.unitPrice).toLocaleString()}`,
      ]),
      headStyles: { fillColor: [15, 23, 42], fontSize: 8.5 },
      bodyStyles: { fontSize: 8.5 },
    });
    cursorY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 20;
  }

  if (cursorY > 680) {
    doc.addPage();
    cursorY = 48;
  }

  doc.setTextColor(15, 23, 42);
  doc.setFontSize(12);
  doc.setFont('helvetica', 'bold');
  doc.text('5. Prioritized Engineering Recommendations', margin, cursorY);
  cursorY += 18;

  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(51, 65, 85);
  report.recommendations.forEach((rec, idx) => {
    const wrapped = doc.splitTextToSize(`${idx + 1}. ${rec}`, pageWidth - margin * 2);
    if (cursorY + wrapped.length * 14 > 780) {
      doc.addPage();
      cursorY = 48;
    }
    doc.text(wrapped, margin, cursorY);
    cursorY += wrapped.length * 14 + 6;
  });

  // Page numbering footer
  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setFontSize(8.5);
    doc.setTextColor(100, 116, 139);
    doc.text(
      `Generated by Multimodal Construction Intelligence Platform  ·  Page ${i} of ${totalPages}`,
      margin,
      doc.internal.pageSize.getHeight() - 24,
    );
  }

  const safeFile = report.projectName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '');
  doc.save(`${safeFile || 'construction'}_engineering_report.pdf`);
}
