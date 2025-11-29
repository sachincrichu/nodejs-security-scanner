# Secure Web Application Vulnerability Scanner

A Node.js-based web application vulnerability scanner that performs both active and passive audits on target URLs. It integrates OWASP ZAP and Nmap for comprehensive scanning, detects common security flaws, and generates detailed vulnerability reports.

## Features

- **Spider Crawling**: Automatically discovers URLs and resources
- **Active Scanning**: Uses OWASP ZAP for vulnerability detection (XSS, SQL Injection, etc.)
- **Nmap Integration**: Port and service enumeration
- **Real-time Progress**: Live progress tracking for spider and active scans
- **Report Generation**: PDF and CSV export of findings
- **Database Persistence**: PostgreSQL storage of scan history
- **Dark Mode UI**: Modern responsive interface with Bootstrap 5

## Architecture

```
┌─────────────────┐     ┌─────────────────┐     ┌─────────────────┐
│   Web Browser   │────▶│   Node.js App   │────▶│   PostgreSQL    │
│   (Frontend)    │     │   (Port 4000)   │     │   (Port 5432)   │
└─────────────────┘     └────────┬────────┘     └─────────────────┘
                                 │
                    ┌────────────┴────────────┐
                    ▼                         ▼
            ┌───────────────┐         ┌───────────────┐
            │   OWASP ZAP   │         │     Nmap      │
            │  (Port 8080)  │         │   (CLI tool)  │
            └───────────────┘         └───────────────┘
                    │
                    ▼
            ┌───────────────┐
            │  Juice Shop   │
            │  (Port 3000)  │
            └───────────────┘
```

## Prerequisites

- Docker and Docker Compose installed
- At least 4GB RAM available
- Ports 3000, 4000, 5432, 8080 available

## Quick Start

1. **Clone/Extract the project**
   ```bash
   cd secure-scanner-v3
   ```

2. **Start all services**
   ```bash
   docker-compose up -d
   ```

3. **Wait for services to initialize** (about 30-60 seconds)
   ```bash
   docker-compose logs -f app
   ```
   Wait until you see: `Scanner app listening on 4000`

4. **Access the application**
   - Scanner Dashboard: http://localhost:4000
   - Juice Shop (Test Target): http://localhost:3000
   - ZAP API: http://localhost:8080

## Usage

### Starting a Scan

1. Open http://localhost:4000 in your browser
2. Enter the target URL: `http://juice-shop:3000`
3. Click "Start Scan"
4. Monitor progress in real-time

### Viewing Results

1. Click "View" on any completed scan
2. See findings categorized by severity
3. Download PDF or CSV reports

## Project Structure

```
secure-scanner-v3/
├── app/
│   ├── src/
│   │   ├── index.js          # Main Express server
│   │   ├── db.js             # PostgreSQL connection
│   │   ├── zapClient.js      # OWASP ZAP API client
│   │   ├── nmapClient.js     # Nmap CLI wrapper
│   │   └── reportGenerator.js # PDF report generation
│   ├── public/
│   │   ├── index.html        # Dashboard page
│   │   ├── scan.html         # Scan details page
│   │   ├── script.js         # Frontend JavaScript
│   │   └── style.css         # Custom styles
│   ├── Dockerfile
│   └── package.json
├── sql/
│   └── init.sql              # Database schema
├── policies/
│   └── light.policy          # ZAP scan policy
├── docker-compose.yml
└── README.md
```

## API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/scan` | Start a new scan |
| GET | `/scans` | List all scans |
| GET | `/scan/:id` | Get scan details and findings |
| GET | `/scan/:id/status` | Get scan progress |
| GET | `/scan/:id/csv` | Export findings as CSV |
| GET | `/reports/:id/pdf` | Download PDF report |

## Technologies Used

- **Backend**: Node.js, Express.js
- **Database**: PostgreSQL
- **Security Tools**: OWASP ZAP, Nmap
- **Frontend**: Bootstrap 5, Vanilla JavaScript
- **Containerization**: Docker, Docker Compose
- **PDF Generation**: PDFKit

## Troubleshooting

### Services not starting
```bash
docker-compose down -v
docker-compose up -d --build
```

### ZAP not responding
Wait 30-60 seconds for ZAP to fully initialize. Check logs:
```bash
docker-compose logs zap
```

### Database connection errors
```bash
docker-compose restart postgres
docker-compose restart app
```

## Ethical Considerations

- Only scan authorized systems
- No exploit or destructive payloads used
- Data confidentiality maintained

## Screenshots

- Secure Scanner UI
<img width="3456" height="1774" alt="chrome-capture-2025-11-27 (1)" src="https://github.com/user-attachments/assets/26111bb8-74f3-4f00-abfd-d0c5a8acd852" />
<img width="3456" height="1774" alt="chrome-capture-2025-11-28 (3)" src="https://github.com/user-attachments/assets/d5d394ce-d948-4a34-8c06-ee604ce0dfc6" />
- Secure Scanner final report export as pdf & csv
<img width="1459" height="932" alt="Screenshot 2025-11-29 at 11 51 38 AM" src="https://github.com/user-attachments/assets/92346fb9-5061-4343-8d88-26d4c8f3d2fc" />
<img width="1728" height="886" alt="Screenshot 2025-11-29 at 11 50 17 AM" src="https://github.com/user-attachments/assets/5a3324c2-68e7-4f4e-b4e5-00764180eec8" />
- OWASP Juice Shop
<img width="3456" height="1774" alt="chrome-capture-2025-11-28 (2)" src="https://github.com/user-attachments/assets/b58539b2-0ec7-458f-a2b3-3bab3ceebecb" />




## License

Academic project for IGNOU MSCIS MSEP-038

## Author

Sachin C Richu
Enrollment No: 2350230196
IGNOU Study Centre (40043), 
Mar Ivanios College, Nalanchira, TVM
under 
IGNOU Regional Centre Trivandrum (40)
