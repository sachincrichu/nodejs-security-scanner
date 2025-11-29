require("dotenv").config();
const express = require("express");
const bodyParser = require("body-parser");
const { v4: uuidv4 } = require("uuid");
const ZapClient = require("./zapClient");
const { runNmap } = require("./nmapClient");
const { pool, init } = require("./db");
const { generatePDF } = require("./reportGenerator");
const { stringify } = require("csv-stringify/sync");
const path = require("path");

const app = express();
app.use(bodyParser.json());
app.use(express.static(path.join(__dirname, "..", "public")));

const ZAP_API_URL = process.env.ZAP_API_URL || "http://zap:8080";
const zap = new ZapClient(ZAP_API_URL);

async function safeUpdateMeta(scanId, obj) {
  await pool.query(
    `UPDATE scans SET meta = COALESCE(meta, '{}'::jsonb) || $1 WHERE id=$2`,
    [obj, scanId]
  );
}

async function startScanProcess(scanId, targetUrl) {
  await pool.query("UPDATE scans SET status=$1, meta=$2 WHERE id=$3", [
    "running",
    { spiderProgress: 0, activeProgress: 0 },
    scanId,
  ]);

  try {
    // 1) Spider
    const spiderId = await zap.spider(targetUrl);
    let spiderPct = 0;
    const spiderStart = Date.now();
    while (spiderPct < 100) {
      await new Promise((r) => setTimeout(r, 2000));
      try {
        const s = await zap.spiderStatus(spiderId);
        spiderPct = parseInt(String(s || 0), 10);
      } catch (e) {
        // ignore transient errors
      }
      await safeUpdateMeta(scanId, { spiderProgress: spiderPct });
      if (Date.now() - spiderStart > 1000 * 60 * 20) break;
    }

    // 2) Active scan
    const activeId = await zap.activeScan(targetUrl);
    let activePct = 0;
    const activeStart = Date.now();
    while (activePct < 100) {
      await new Promise((r) => setTimeout(r, 3000));
      try {
        const a = await zap.activeStatus(activeId);
        activePct = parseInt(String(a || 0), 10);
      } catch (e) {}
      await safeUpdateMeta(scanId, { activeProgress: activePct });
      if (Date.now() - activeStart > 1000 * 60 * 30) break;
    }

    // 3) collect alerts
    const alerts = await zap.alerts(targetUrl);
    for (const a of alerts) {
      const risk = a.risk || a.alertRisk || "UNKNOWN";
      await pool.query(
        `INSERT INTO findings (scan_id, tool, severity, title, description, evidence)
         VALUES ($1,$2,$3,$4,$5,$6)`,
        [
          scanId,
          "zap",
          risk,
          a.alert || a.name || "Alert",
          a.description || "",
          JSON.stringify(a),
        ]
      );
    }

    // 4) nmap
    try {
      const urlObj = new URL(targetUrl);
      const host = urlObj.hostname;
      const nmapOut = await runNmap(host);
      await pool.query(
        `INSERT INTO findings (scan_id, tool, severity, title, description, evidence)
         VALUES ($1,$2,$3,$4,$5,$6)`,
        [
          scanId,
          "nmap",
          "INFO",
          "Nmap service enumeration",
          "See XML output in evidence",
          nmapOut,
        ]
      );
    } catch (e) {
      await pool.query(
        `INSERT INTO findings (scan_id, tool, severity, title, description, evidence)
         VALUES ($1,$2,$3,$4,$5,$6)`,
        [scanId, "nmap", "ERROR", "Nmap run failed", e.message, ""]
      );
    }

    await pool.query(
      `UPDATE scans SET status=$1, meta = COALESCE(meta, '{}'::jsonb) || $2 WHERE id=$3`,
      ["done", { spiderProgress: 100, activeProgress: 100 }, scanId]
    );
  } catch (err) {
    console.error("Scan process error", err && err.stack ? err.stack : err);
    await pool.query("UPDATE scans SET status=$1, meta=$2 WHERE id=$3", [
      "error",
      { error: String(err) },
      scanId,
    ]);
  }
}

// create scan
app.post("/scan", async (req, res) => {
  const { url } = req.body;
  if (!url) return res.status(400).json({ error: "target url required" });
  const id = uuidv4();
  await pool.query(
    "INSERT INTO scans (id, target_url, status) VALUES ($1,$2,$3)",
    [id, url, "queued"]
  );
  res.status(202).json({ scanId: id });
  // start background scan
  startScanProcess(id, url).catch((e) =>
    console.error("startScanProcess failed", e)
  );
});

// list scans
app.get("/scans", async (req, res) => {
  try {
    const rows = await pool.query(
      "SELECT id, target_url, status, created_at, meta FROM scans ORDER BY created_at DESC"
    );
    res.json({ scans: rows.rows });
  } catch (err) {
    console.error("/scans error", err);
    res.status(500).json({ error: "failed to fetch scans" });
  }
});

// scan detail + findings
app.get("/scan/:id", async (req, res) => {
  const id = req.params.id;
  try {
    const scanRes = await pool.query("SELECT * FROM scans WHERE id=$1", [id]);
    if (!scanRes.rows[0])
      return res.status(404).json({ error: "scan not found" });
    const findings = await pool.query(
      "SELECT * FROM findings WHERE scan_id=$1 ORDER BY created_at",
      [id]
    );
    res.json({ scan: scanRes.rows[0], findings: findings.rows });
  } catch (err) {
    console.error("/scan/:id", err);
    res.status(500).json({ error: "failed to fetch scan" });
  }
});

// status endpoint
app.get("/scan/:id/status", async (req, res) => {
  const id = req.params.id;
  try {
    const scanRes = await pool.query(
      "SELECT id, target_url, status, created_at, meta FROM scans WHERE id=$1",
      [id]
    );
    if (!scanRes.rows[0])
      return res.status(404).json({ error: "scan not found" });
    const scan = scanRes.rows[0];
    const meta = scan.meta || {};
    res.json({
      id: scan.id,
      target_url: scan.target_url,
      status: scan.status,
      created_at: scan.created_at,
      spiderProgress: meta.spiderProgress || 0,
      activeProgress: meta.activeProgress || 0,
    });
  } catch (err) {
    console.error("/scan/:id/status", err);
    res.status(500).json({ error: "failed to get status" });
  }
});

// csv export
app.get("/scan/:id/csv", async (req, res) => {
  const id = req.params.id;
  try {
    const scanRes = await pool.query("SELECT id FROM scans WHERE id=$1", [id]);
    if (!scanRes.rows[0]) return res.status(404).send("Scan not found");
    const findingsRes = await pool.query(
      "SELECT tool, severity, title, description, evidence, created_at FROM findings WHERE scan_id=$1 ORDER BY created_at",
      [id]
    );
    const rows = findingsRes.rows;
    const header = [
      "tool",
      "severity",
      "title",
      "description",
      "evidence",
      "created_at",
    ];
    const records = rows.map((r) => [
      r.tool,
      r.severity,
      r.title,
      r.description || "",
      r.evidence ? String(r.evidence).replace(/\n/g, " ") : "",
      r.created_at,
    ]);
    const csv = stringify([header, ...records]);
    res.setHeader("Content-Type", "text/csv");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="scan-${id}-findings.csv"`
    );
    res.send(csv);
  } catch (err) {
    console.error("/scan/:id/csv", err);
    res.status(500).send("Failed to export CSV");
  }
});

// pdf
app.get("/reports/:id/pdf", async (req, res) => {
  const id = req.params.id;
  const scanRes = await pool.query("SELECT * FROM scans WHERE id=$1", [id]);
  if (!scanRes.rows[0]) return res.status(404).send("Not found");
  await generatePDF(id, res);
});

const PORT = process.env.PORT || 4000;
const { runMigrations } = require("./migrate");

init()
  .then(() => runMigrations())
    .then(() => {
    app.listen(PORT, () => console.log(`Scanner app listening on ${PORT}`));
  })
  .catch(err => {
    console.error('Init error', err);
    process.exit(1);
  });
