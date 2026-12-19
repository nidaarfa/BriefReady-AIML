# BriefReady
### AI-Powered Software Requirement Analysis and Classification

BriefReady is an intelligent software requirement analysis platform designed to transform informal project ideas into structured, clear and actionable software project briefs.

The platform combines Natural Language Processing, supervised Machine Learning and Generative AI to simplify requirement analysis and support systematic software project planning.

---

## Project Overview

BriefReady enables users to provide project descriptions in natural language and obtain structured information, including:

- Functional and Non-Functional Requirements
- Requirement classification and analysis
- Project clarity assessment
- Missing information and clarification questions
- Project deliverables and assumptions
- Potential risks and technical considerations
- Structured project briefs

---

## AIML Implementation

A two-stage supervised machine learning pipeline has been developed to automate software requirement classification.

**Stage 1:** Classifies requirements into Functional Requirements and Non-Functional Requirements.

**Stage 2:** Further classifies Non-Functional Requirements into 12 categories, including Security, Performance, Usability, Availability and Maintainability.

The implementation uses TF-IDF feature extraction and compares Linear Support Vector Machine, Logistic Regression and Multinomial Naive Bayes algorithms.

Linear SVM was selected based on its evaluation performance, achieving:

- Stage 1 accuracy: 88.70%
- Stage 2 accuracy: 74.81%
- End-to-end accuracy: 77.74%

The trained models are integrated into the backend through a Python inference system and REST API.

---

## Project Objective

To develop an intelligent requirement analysis platform that combines machine learning and AI techniques to improve the organisation, classification and understanding of software requirements.

---

## Detailed Machine Learning Methodology

### 1. Dataset Selection & Preprocessing
- **Dataset:** `iamvaibhav100/software-requirements-dataset` ([`aiml/data/software_requirements_extended.csv`](aiml/data/software_requirements_extended.csv)), published under **CC0: Public Domain**.
- **Original Schema & Size:** `977` records across `2` columns (`Type`, `Requirement`) spanning `14` raw labels (`F`, `FR`, `NFR`, `SE`, `PE`, `US`, `A`, `O`, `LF`, `SC`, `MN`, `L`, `FT`, `PO`).
- **Two-Stage Label Mapping:**
  - **Stage 1:** `F` (`209`) + `FR` (`312`) -> `Functional Requirement`; `NFR` (`110`) + all `11` fine-grained NFR labels -> `Non-Functional Requirement`.
  - **Stage 2 (Non-Functional subset):** `Security` (`SE`), `Performance` (`PE`), `Usability` (`US`), `Availability` (`A`), `Operational` (`O`), `Look & Feel` (`LF`), `Scalability` (`SC`), `Maintainability` (`MN`), `Legal` (`L`), `Fault Tolerance` (`FT`), `Portability` (`PO`), and `Generic NFR` (`NFR`).
- **Data Cleaning & Leakage Prevention (`977` -> `972` rows):**
  - Normalized whitespace and UTF-8 punctuation artifacts without altering labels or fabricating samples.
  - Removed `1` non-requirement header artifact (`"Fit Criterion"`, `SE`) and `4` duplicate/conflicting rows (`2` conflicting rows where `"Only registered customers can purchase streaming movies."` appeared under both `SE` and `F`, and `2` whitespace-duplicate `PE` rows), leaving **`972` unique texts**.
- **Stratified Split:** Single **70/30 stratified split** (`680` train / `292` test overall; `317` train / `135` test for Stage 2 NFR subtypes) performed **before** TF-IDF vectorization (`0` text overlap between train and test), ensuring every class—including 2-sample `Portability` (`1` train / `1` test)—is evaluated.

### 2. Feature Extraction & Model Comparison
- **Vectorization:** `TfidfVectorizer(lowercase=True, ngram_range=(1, 2), sublinear_tf=True, min_df=1, max_features=10000)` inside `scikit-learn` `Pipeline` objects so vocabulary and IDF weights are learned strictly on the training split.
- **Algorithms Compared:**
  1. **Linear SVM** (`LinearSVC(class_weight="balanced", C=1.0)`)
  2. **Logistic Regression** (`LogisticRegression(class_weight="balanced", max_iter=1000, C=2.0)`)
  3. **Multinomial Naive Bayes** (`MultinomialNB(alpha=1.0)`)
- **Class Imbalance Handling:** Handled via `class_weight="balanced"` for Linear SVM and Logistic Regression and evaluated using Macro F1—without fabricating synthetic samples.
- **Training Notebook:** [`aiml/BriefReady_AIML_TwoStage_Training.ipynb`](aiml/BriefReady_AIML_TwoStage_Training.ipynb) (executed with class distribution charts, classification reports, and confusion matrices).

### 3. Evaluation Results (Held-Out Stratified Test Set)

**Stage 1 — Functional vs. Non-Functional Requirement (`n = 292`)**

| Model | Accuracy | Macro Precision | Macro Recall | Macro F1 | Weighted F1 |
|---|---:|---:|---:|---:|---:|
| **Linear SVM (`LinearSVC`, selected)** | **0.8870** | **0.8870** | **0.8892** | **0.8868** | **0.8871** |
| Multinomial Naive Bayes | 0.8699 | 0.8694 | 0.8686 | 0.8690 | 0.8698 |
| Logistic Regression | 0.8664 | 0.8670 | 0.8690 | 0.8663 | 0.8666 |

**Stage 2 — 12-Class NFR Subtype Classification (`n = 135`)**

| Model | Accuracy | Macro Precision | Macro Recall | Macro F1 | Weighted F1 |
|---|---:|---:|---:|---:|---:|
| **Linear SVM (`LinearSVC`, selected)** | **0.7481** | **0.7155** | **0.6749** | **0.6772** | **0.7384** |
| Logistic Regression | 0.7333 | 0.7145 | 0.6372 | 0.6460 | 0.7193 |
| Multinomial Naive Bayes | 0.5111 | 0.3735 | 0.2645 | 0.2672 | 0.4539 |

**End-to-End Two-Stage Test Evaluation (`n = 292`):** Accuracy **0.7774**, Macro F1 **0.6130**, Weighted F1 **0.7773**.

**Technical Notes & Limitations:**
- `LinearSVC` with `class_weight="balanced"` achieved the highest Macro F1 in both stages, whereas unweighted `MultinomialNB` dropped to `0.2672` Macro F1 on minority NFR subtypes in Stage 2.
- Because `LinearSVC` produces decision margins rather than calibrated probabilities, the API reports `probabilitiesAvailable: false` rather than inventing confidence percentages.
- Requirement classification is kept strictly separate from Gemini-based clarity/ambiguity analysis and programmatic verbatim quote verification.

---

## Core Platform Capabilities

- **Guided Project Discovery (`/discover`):** 7-step category-adaptive questionnaire, uncertainty helpers, optional AI feature suggestions (`POST /api/discovery/suggestions`), and a live visual style picker.
- **Multi-Source Requirement Analyser (`/analyse`):** Accepts pasted text (10–8,000 characters), uploaded documents (`.pdf`, `.docx`, `.txt`, `.md` up to 5 MB via `POST /api/ingest/document`), or public reference website URLs (`POST /api/ingest/url`), then performs Gemini structured extraction, programmatic verbatim quote verification (`verificationService.js`), contradiction detection, and additive two-stage ML classification (`mlClassifierService.js`).
- **Brief & Clarification Studio (`/studio` & `/review/:token`):** Editable Client and Developer views, interactive Visual Project Map (sitemap + user journey flow), closed-loop inline answering with before-vs-after version diffing, opt-in shareable review links with mutual client/developer sign-off (Supabase PostgreSQL via `backend/supabase/schema.sql` or automatic local JSON fallback), and branded PDF export (`jsPDF`).

---

## Backend Integration & REST API Documentation

- **Packaged Models:** [`backend/ml/models/stage1_fr_nfr_pipeline.joblib`](backend/ml/models/stage1_fr_nfr_pipeline.joblib) and [`backend/ml/models/stage2_nfr_subtype_pipeline.joblib`](backend/ml/models/stage2_nfr_subtype_pipeline.joblib)
- **Python Inference Script:** [`backend/ml/predict.py`](backend/ml/predict.py) loads both pipelines relative to its own directory and returns structured JSON predictions.
- **Node.js Subprocess Bridge:** [`backend/services/mlClassifierService.js`](backend/services/mlClassifierService.js) invokes Python safely via `node:child_process` `spawn` (no shell interpolation, 15s timeout, sanitized environment stripping API keys and database secrets, graceful fallback if Python or model files are unavailable).

### API Endpoints

| Endpoint | Method | Description |
|---|---|---|
| `/api/health` | `GET` | Service status check (`aiConfigured`, `model`, `mlClassifierReady`, `shareStorage`) |
| `/api/ml/classify` | `POST` | Standalone two-stage ML requirement classifier accepting `{ "text": "..." }` (or `requirementText`, 5–4,000 chars) |
| `/api/analyse` | `POST` | Full requirement analysis with Gemini structured extraction, programmatic quote verification, and additive `mlClassification` |
| `/api/discovery/suggestions` | `POST` | Generates optional feature suggestions during Guided Project Discovery |
| `/api/discovery/generate` | `POST` | Converts discovery answers into an editable project description |
| `/api/ingest/document` | `POST` | Extracts clean text from uploaded `.pdf`, `.docx`, `.txt`, or `.md` files |
| `/api/ingest/url` | `POST` | SSRF-safe public URL fetcher extracting headings and content summary |
| `/api/briefs/share`, `/api/briefs/:token`, `/api/briefs/:token/signoff` | `POST` / `GET` / `PATCH` / `DELETE` | Opt-in persistent shareable review links and mutual sign-off |

#### Example `POST /api/ml/classify` Response
```json
{
  "success": true,
  "data": {
    "requirementText": "The system must encrypt all user passwords.",
    "requirementType": "Non-Functional Requirement",
    "nfrSubtype": "Security",
    "stage1": {
      "label": "Non-Functional Requirement",
      "model": "TF-IDF + LinearSVC (balanced)"
    },
    "stage2": {
      "applied": true,
      "label": "Security",
      "model": "TF-IDF + LinearSVC (balanced)"
    },
    "modelInfo": {
      "stage1": {
        "task": "Functional vs. Non-Functional Requirement Classification",
        "algorithm": "TF-IDF + LinearSVC (balanced)",
        "classes": ["Functional Requirement", "Non-Functional Requirement"]
      },
      "stage2": {
        "task": "Non-Functional Requirement Subtype Classification",
        "algorithm": "TF-IDF + LinearSVC (balanced)",
        "classes": [
          "Security", "Performance", "Usability", "Availability",
          "Operational", "Look & Feel", "Scalability", "Maintainability",
          "Legal", "Fault Tolerance", "Portability", "Generic NFR"
        ]
      },
      "probabilitiesAvailable": false
    }
  }
}
```

---

## Technology Stack

| Layer | Technology |
|---|---|
| Machine Learning & NLP | Python 3, `scikit-learn` (`TfidfVectorizer`, `LinearSVC`, `LogisticRegression`, `MultinomialNB`), `joblib`, `pandas`, `matplotlib` |
| Backend | Node.js 20+ (ESM), Express 4, Zod, Helmet, CORS, Express Rate Limit, `multer`, `pdf-parse`, `mammoth` |
| Generative AI | Google Gemini API (`@google/genai`, structured JSON Schema output, `store: false`, multi-model failover) |
| Frontend | React 18 (Vite 6), Tailwind CSS 3, React Router 6, Lucide Icons, `jsPDF` |
| Persistence (Opt-In) | Supabase PostgreSQL REST API (`backend/supabase/schema.sql`) + automatic local JSON fallback |
| Testing | Node.js built-in test runner (`node --test`) |

---

## Local Setup & Running

### Prerequisites
- **Node.js 20+**
- **Python 3** with `scikit-learn` and `joblib` (required for the ML classifier; if unavailable, core Gemini analysis continues normally)
- A **Google Gemini API key** from [Google AI Studio](https://aistudio.google.com/apikey)

### 1. Install all dependencies
```bash
npm run install:all
```
*(On Windows PowerShell, if `npm.ps1` is blocked by execution policy, use `npm.cmd` instead of `npm`.)*

### 2. Configure backend environment
```bash
cp backend/.env.example backend/.env
```
Edit `backend/.env` and set your `GEMINI_API_KEY`:
```env
GEMINI_API_KEY=your_real_gemini_api_key
GEMINI_MODEL=gemini-3.5-flash-lite
PORT=5000
FRONTEND_URL=http://localhost:5173

# Optional: enable hosted Supabase PostgreSQL for shareable review links
# (leave blank to use the built-in local persistent store automatically)
SUPABASE_URL=
SUPABASE_SERVICE_ROLE_KEY=
```

### 3. Run in development
Terminal 1 (Backend on port `5000`):
```bash
npm run dev:backend
```
Terminal 2 (Frontend on port `5173`):
```bash
npm run dev:frontend
```
Open `http://localhost:5173`.

### 4. Run production single-server build
```bash
npm run build
npm start
```
Open `http://localhost:5000` (Express serves both `/api/*` and the built React SPA).

---

## Automated Testing

Run the complete backend test suite (`19` tests across [`backend/tests/api.test.js`](backend/tests/api.test.js), [`backend/tests/ml.test.js`](backend/tests/ml.test.js), [`backend/tests/round3.test.js`](backend/tests/round3.test.js), and [`backend/tests/verification.test.js`](backend/tests/verification.test.js)):

```bash
npm run test:backend
```

**Verified Test Coverage:**
- **ML Classifier Tests (`ml.test.js`):** Packaged `.joblib` file presence check, Zod validation (empty/short input rejection), live `POST /api/ml/classify` inference for `Functional Requirement`, `Security`, `Performance`, and `Usability`, absence of fabricated probabilities, graceful handling of missing model files or Python execution errors, and additive multi-statement classification.
- **Core Backend Tests (`api.test.js`, `verification.test.js`, `round3.test.js`):** Request/response schema validation, verbatim quote verification and downgrading, deduplication, contradiction heuristics, document/URL ingestion with SSRF protection, and share-link persistence/sign-off lifecycle.

---

## Dataset Attribution & Open-Source Libraries
- **Dataset:** `iamvaibhav100/software-requirements-dataset` (**CC0: Public Domain**).
- **Libraries:** `scikit-learn`, `joblib`, `pandas`, `matplotlib`, React, Vite, Tailwind CSS, React Router, Lucide React, `jsPDF`, Express, Helmet, CORS, Express Rate Limit, Zod, Multer, `pdf-parse`, Mammoth, and `@google/genai`.
