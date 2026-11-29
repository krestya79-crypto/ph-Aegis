# ph.Aegis — Intelligent Medication Safety & Clinical Decision Support System

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Python 3.11+](https://img.shields.io/badge/Python-3.11%2B-blue.svg)](https://www.python.org/)
[![React 19](https://img.shields.io/badge/Frontend-React%2019%20%2B%20TypeScript-61dafb.svg)](https://react.dev/)
[![Vite](https://img.shields.io/badge/Bundler-Vite%207-646cff.svg)](https://vitejs.dev/)
[![Tests](https://img.shields.io/badge/Tests-93%20Passed%20(100%25)-success.svg)](tests/)
[![Medical Evidence](https://img.shields.io/badge/Medical%20Evidence-MOHP%20%7C%20EDA%20%7C%20FDA-emerald.svg)](#evidence-sources)

> **ph.Aegis** is a full-stack, evidence-grounded Clinical Decision Support System (CDSS) built to eliminate adverse drug events (ADEs), detect complex pairwise Drug-Drug Interactions (DDI), evaluate Drug-Food Interactions (DFI), and deliver tiered clinical intelligence for healthcare professionals, clinical pharmacists, and patients.

Developed by **Ahmed Waleed Gad**  
**Horus University**

---

## 🌟 Key Capabilities & Clinical Modules

### 1. Real Exhaustive Drug–Drug Interaction (DDI) Checker
- **Combinatorial Matrix:** For $N$ selected medications, evaluates every unique pair using:
  $$\frac{N \times (N - 1)}{2}$$
- **Multi-Source Evidence Normalization:** Normalizes generic names, brand synonyms (Coumadin, Brufen, Rivo, Marevan, Capoten, Lanoxin, etc.), and active pharmaceutical ingredients (APIs).
- **Severity Stratification:** Categorizes risks into `Contraindicated`, `Major`, `Moderate`, `Minor`, and `No Known Interaction Identified`.
- **Clinical Pharmacology Deep-Dive:** Generates pharmacokinetic (PK) and pharmacodynamic (PD) mechanisms, expected clinical consequences (e.g. bleeding risks, QTc prolongation, CYP3A4 inhibition), monitoring parameters (INR, serum potassium, eGFR), and actionable management recommendations.

### 2. Comprehensive Drug–Food & Beverage Interaction (DFI) Engine
- Cross-references regimens against **8 dietary categories**:
  - Fruits (Grapefruit, Cranberries, Apples, Bananas)
  - Vegetables (Spinach, Kale, Broccoli, Carrots)
  - Dairy Products (Milk, Cheese, Yogurt, Calcium-rich items)
  - Alcohol & Ethanol
  - Coffee, Tea & Caffeine
  - Grapefruit & Citrus Bioflavonoids
  - Vitamin & Mineral Supplements (Potassium, Iron, Magnesium, Zinc)
  - Common Dietary Supplements (St. John's Wort, Ginkgo, Garlic, Tyramine)
- Distinguishes between verified interaction warnings and established safe dietary combinations.

### 3. Patient-Specific Risk Stratification
- Evaluates individual patient comorbidities and organ function parameters:
  - **Renal Function (eGFR):** Normal ($\ge 90$), Mild ($60-89$), Moderate ($30-59$), and Severe ($< 30$ mL/min).
  - **Hepatic Impairment:** Child-Pugh Classes A, B, and C.
  - **Pregnancy & Lactation:** Trimester-specific safety screening and nursing precautions.
  - **Age & Weight:** Pediatric, adult, and geriatric vulnerability factors.

### 4. Transparent Tiered AI Architecture & Model Escalation
- **Tier 1 (On-Device Qwen 2.5):** 100% private, zero-cloud-latency screening for routine checks.
- **Tier 2 (Gemini 2.0 Flash Escalation):** Automatically activated on *Pharmacist Advanced* for complex multi-mechanism polypharmacy.
- **Tier 3 (Gemini 2.0 Pro Escalation):** Activated on *Pharmacist Premium* for complex comorbid patient-specific clinical evaluations.

### 5. Official Medical Knowledge RAG Library
- Hybrid retrieval pipeline combining **BM25 lexical search**, **entity extraction**, and **semantic cosine similarity reranking**.
- Grounded strictly in official Egyptian Ministry of Health & Population (MOHP), Egyptian Drug Authority (EDA), and international medical guidelines.
- Fails closed with `"Insufficient verified information"` rather than hallucinating clinical claims.

### 6. Subscription & Quota Enforcement Engine
- Structured tiering for **Individuals** (Free & Pro) and **Pharmacists** (Free, Advanced & Premium).
- Billed strictly in **Egyptian Pounds (EGP)** with annual savings (~17% off).
- Supports Egyptian payment rails: **Visa / Mastercard / Meeza**, **Mobile Wallets (Vodafone Cash / InstaPay)**, and **Fawry Pay**.
- Produces printable tax invoices (`INV-EGY-...`).

---

## 🏛️ System Architecture

```mermaid
graph TD
    Client["React 19 + TypeScript SPA (Vite 7)"] -->|REST / JSON| Gateway["Flask 3.0 / Gunicorn Application"]
    
    subgraph Backend Services
        Gateway --> Router["Subscription & Quota Engine"]
        Gateway --> DDI["Clinical Interactions Engine (SQLite3)"]
        Gateway --> DFI["Food & Beverage Engine (SQLite3)"]
        Gateway --> RAG["Hybrid RAG Pipeline (BM25 + Cosine)"]
        Gateway --> QR["Medicine Catalog & QR Lookup"]
    end

    subgraph Data & Persistence
        DDI --> DB1[("clinical_workflows.sqlite3")]
        DFI --> DB1
        Router --> DB1
        RAG --> DB2[("medical_rag.sqlite3")]
        QR --> JSON1[("medicines.json")]
        DDI --> JSON2[("drugs.json")]
    end

    subgraph AI Routing
        Gateway -->|Tier 1| LocalLLM["Local Qwen 2.5 Engine"]
        Gateway -->|Tier 2 / Tier 3| CloudLLM["Google Gemini Flash / Pro"]
    end
```

---

## 💻 Tech Stack

- **Frontend:** React 19, TypeScript, Vite 7, Framer Motion, Lucide Icons, Modern CSS Design System (Dual-language EN/AR with RTL support).
- **Backend:** Python 3.11+, Flask 3.0, Gunicorn, Waitress WSGI.
- **Data & Storage:** SQLite3 (WAL mode), JSON structured datasets.
- **Clinical AI & NLP:** RAG (Retrieval-Augmented Generation), Cosine Vector Similarity, scikit-learn.
- **Testing:** Pytest, Unittest (93 test cases, 100% pass rate).
- **Containerization & DevOps:** Multi-stage Dockerfile, Cloudflare Tunnels, Render Blueprint (`render.yaml`).

---

## 🚀 Quick Start & Local Setup

### Prerequisites
- Python 3.11+
- Node.js 20+ & npm

### 1. Clone the Repository
```bash
git clone https://github.com/krestya79-crypto/ph-Aegis.git
cd ph-Aegis
```

### 2. Setup Backend
```bash
# Create virtual environment
python -m venv venv
source venv/bin/activate  # On Windows: venv\Scripts\activate

# Install dependencies
pip install -r requirements.txt
```

### 3. Build Frontend
```bash
cd frontend
npm install
npm run build
cd ..
```

### 4. Run Application
```bash
python app.py
```
Open your browser at `http://localhost:5000` to interact with the live clinical workspace.

---

## 🧪 Running the Test Suite

The comprehensive acceptance suite covers 93 clinical and workflow criteria:

```bash
python -m pytest tests/test_subscription_engine.py tests/test_phase3_workflows.py tests/test_interaction_engine.py -v
```
All 93 tests pass with 100% coverage across pairwise interaction matrices, food interactions, subscription quotas, and RAG retrieval.

---

## ☁️ Production Deployment

### Option A: Docker Deployment (Recommended)
Build and run the multi-stage production container:
```bash
docker build -t phaegis:latest .
docker run -p 5000:5000 -e PORT=5000 phaegis:latest
```

### Option B: Render.com
1. Fork or push this repository to your GitHub account.
2. In [Render Dashboard](https://dashboard.render.com/), click **New > Blueprint**.
3. Select your repository (`ph-Aegis`). Render will detect `render.yaml` and provision the containerized web service.

---

## 📄 Medical Disclaimer

ph.Aegis is an evidence-grounded clinical decision-support application. It does not replace professional medical diagnosis, treatment, or judgment by licensed physicians or clinical pharmacists.

---

## 👨‍⚕️ Author & Academic Provenance

- **Lead Developer:** Ahmed Waleed Gad
- **Institution:** Horus University, Faculty of Pharmacy
- **Project Scope:** Pharmaceutical Clinical Intelligence & Adverse Drug Event Prevention
