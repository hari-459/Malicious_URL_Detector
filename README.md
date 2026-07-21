# 🛡️ URLShield — Malicious URL & Network Traffic Detector

URLShield is a full-stack cybersecurity application that detects malicious URLs and analyzes network traffic (PCAP files) for common attack patterns. It combines a machine learning model, rule-based signature matching, and heuristic scoring to flag threats, and can generate downloadable PDF reports of its findings.

---

## ✨ Features

- **URL Analysis**
  - Random Forest ML model trained on URL-based features (length, entropy, digit/hyphen/slash counts, subdomain count, IP-based hostnames, etc.)
  - Rule-based detection for common attack classes: SQL Injection, XSS, Command Injection, Path Traversal, Open Redirect, SSRF, Phishing, LFI/RFI
  - Heuristic scoring (suspicious TLDs, URL encoding/obfuscation, nested URLs, high entropy, suspicious keywords)
- **Network Traffic (PCAP) Analysis**
  - Packet-level inspection using Scapy
  - Signature matching for SQLi, XSS, Command Injection, Path Traversal, and Malware C2 traffic
  - Detection of known C2/backdoor ports and suspicious DNS activity (tunneling, dynamic DNS, `.onion`, etc.)
- **Automated Reporting**
  - One-click PDF report generation summarizing URL and/or PCAP scan results
- **User Authentication**
  - JWT-based auth with hashed passwords (bcrypt)
- **Cross-Platform Frontend**
  - React web dashboard, packaged with Capacitor for Android deployment

---

## 🏗️ Architecture

```
Malicious_URL_Detector/
├── my-project/        # React frontend (Capacitor-enabled, Android build support)
├── backend/            # Node.js/Express API — auth, MongoDB (Mongoose), JWT
├── ml-service/         # Python/Flask ML microservice
│   ├── app.py                  # Flask API (predict, analyze-pcap, generate-report)
│   ├── url_detector.py         # RF model + rule-based + heuristic URL analysis
│   ├── pcap_analyzer.py        # Scapy-based PCAP traffic analysis
│   ├── report_generator.py     # PDF report generation
│   └── retrain_url_model.py    # Model retraining script
├── dashboard.html      # Standalone dashboard view
├── loader.html         # Loading/landing page
└── script.js / style.css
```

**Flow:** React frontend → Express backend (auth & routing) → Flask ML service (`/predict`, `/analyze-pcap`, `/generate-report`) → results rendered on the dashboard, with optional PDF export.

---

## 🧰 Tech Stack

| Layer          | Technology                                      |
|----------------|--------------------------------------------------|
| Frontend       | React 19, React Router, Axios, Capacitor (Android) |
| Backend        | Node.js, Express, MongoDB (Mongoose), JWT, bcrypt |
| ML Service     | Python, Flask, scikit-learn, pandas, NumPy, Scapy, ReportLab |
| Database       | MongoDB                                          |

---

## 🚀 Getting Started

### 1. ML Service (Flask)
```bash
cd ml-service
pip install -r requirements.txt
python app.py
```
Runs on `http://localhost:8000`.

### 2. Backend (Express)
```bash
cd backend
npm install
# create a .env file with MONGO_URI and PORT
npm run dev
```

### 3. Frontend (React)
```bash
cd my-project
npm install
npm start
```
Runs on `http://localhost:3000`.

---

## 🔌 API Endpoints (ML Service)

| Endpoint             | Method | Description                              |
|----------------------|--------|--------------------------------------------|
| `/health`             | GET    | Health check                              |
| `/predict`            | POST   | Analyze a URL and return risk assessment  |
| `/analyze-pcap`       | POST   | Upload and analyze a `.pcap` file         |
| `/generate-report`    | POST   | Generate a PDF report from scan results   |

---

## 📄 License

This project is open-source and intended for educational and research purposes.
