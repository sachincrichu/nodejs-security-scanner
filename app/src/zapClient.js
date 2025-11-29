const fs = require("fs");
const axios = require("axios");
const qs = require("querystring");

class ZapClient {
  constructor(baseUrl) {
    this.base = (baseUrl || "http://zap:8080").replace(/\/$/, "");
  }

  async spider(url) {
    const resp = await axios.get(`${this.base}/JSON/spider/action/scan/`, {
      params: {
        url,
        maxChildren: 50,
        recurse: true,
      },
    });
    return resp.data.scan;
  }

  async spiderStatus(scanId) {
    const resp = await axios.get(`${this.base}/JSON/spider/view/status/`, {
      params: { scanId },
    });
    return resp.data.status;
  }

  async activeScan(url) {
    try {
      await this.loadScanPolicy(
        "OptimizedPolicy",
        "/usr/src/policies/optimized-policy.policy"
      );
    } catch (err) {
      console.error("Failed loading optimized policy", err.message);
    }

    await axios.get(`${this.base}/JSON/ascan/action/setPolicyAttackStrength/`, {
      params: { id: 0, attackStrength: "LOW" },
    });

    await axios.get(`${this.base}/JSON/ascan/action/setPolicyAlertThreshold/`, {
      params: { id: 0, alertThreshold: "MEDIUM" },
    });

    const resp = await axios.get(`${this.base}/JSON/ascan/action/scan/`, {
      params: { url },
    });

    return resp.data.scan;
  }

  async activeStatus(scanId) {
    const resp = await axios.get(`${this.base}/JSON/ascan/view/status/`, {
      params: { scanId },
    });
    return resp.data.status;
  }

  async alerts(url) {
    const resp = await axios.get(`${this.base}/JSON/core/view/alerts/`, {
      params: { baseurl: url, start: 0, count: 9999 },
    });
    return resp.data.alerts || [];
  }

  async loadScanPolicy(policyName, localPolicyPath) {
    if (!policyName) throw new Error("policyName required");
    if (!localPolicyPath) throw new Error("localPolicyPath required");

    const content = fs.readFileSync(localPolicyPath, "utf8");

    const body = qs.stringify({ scanPolicyName: policyName, policy: content });

    const resp = await axios.post(
      `${this.base}/JSON/ascan/action/addScanPolicy/`,
      body,
      {
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        maxBodyLength: Infinity,
        maxContentLength: Infinity,
      }
    );

    await axios.post(
      `${this.base}/JSON/ascan/action/setOptionDefaultPolicy/`,
      qs.stringify({ scanPolicyName: policyName }),
      {
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
      }
    );

    return resp.data;
  }
}

module.exports = ZapClient;
