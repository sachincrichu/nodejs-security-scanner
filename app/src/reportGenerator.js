const PDFDocument = require('pdfkit');
const { pool } = require('./db');

async function generatePDF(scanId, res) {
  const doc = new PDFDocument({ margin: 50 });
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="scan-${scanId}.pdf"`);
  doc.pipe(res);

  const scanRes = await pool.query('SELECT * FROM scans WHERE id=$1', [scanId]);
  const findingsRes = await pool.query('SELECT * FROM findings WHERE scan_id=$1 ORDER BY created_at', [scanId]);

  const scan = scanRes.rows[0];
  const findings = findingsRes.rows;

  doc.fontSize(18).text('Vulnerability Scan Report', { align: 'center' });
  doc.moveDown();
  if (scan) {
    doc.fontSize(12).text(`Scan ID: ${scanId}`);
    doc.text(`Target: ${scan.target_url}`);
    doc.text(`Status: ${scan.status}`);
    doc.text(`Started: ${scan.created_at}`);
    doc.moveDown();
  }

  doc.fontSize(14).text('Findings', { underline: true });
  doc.moveDown(0.5);

  if (!findings || findings.length === 0) {
    doc.text('No findings recorded.');
  } else {
    findings.forEach((f, i) => {
      doc.fontSize(12).text(`${i + 1}. [${f.severity}] ${f.title}`);
      if (f.description) doc.fontSize(10).text(f.description);
      if (f.evidence) {
        const evidence = String(f.evidence).slice(0, 1000);
        doc.fontSize(9).text(`Evidence (truncated): ${evidence}`);
      }
      doc.moveDown(0.5);
    });
  }

  doc.end();
}

module.exports = { generatePDF };
