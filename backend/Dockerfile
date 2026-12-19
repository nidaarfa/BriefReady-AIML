# Production Dockerfile for BriefReady Backend (Render Root Directory: backend)
# Uses Python 3.14 (matching trained .joblib pipelines) + Node.js 22 LTS (>=20 required)
FROM python:3.14-slim

ENV NODE_ENV=production \
    PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PYTHON_EXECUTABLE=python3

# Install Node.js 22 LTS alongside Python 3.14
RUN apt-get update && \
    apt-get install -y --no-install-recommends curl ca-certificates gnupg && \
    curl -fsSL https://deb.nodesource.com/setup_22.x | bash - && \
    apt-get install -y --no-install-recommends nodejs && \
    apt-get purge -y curl gnupg && \
    apt-get autoremove -y && \
    rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Install Node.js production dependencies
COPY package.json package-lock.json ./
RUN npm ci --omit=dev

# Install Python ML dependencies required by backend/ml/predict.py
COPY ml/requirements.txt ./ml/requirements.txt
RUN pip install --no-cache-dir -r ./ml/requirements.txt

# Copy backend source, prediction script, and trained .joblib models (excluding .env, .data, node_modules)
COPY server.js ./
COPY controllers ./controllers
COPY middleware ./middleware
COPY ml/predict.py ./ml/predict.py
COPY ml/models ./ml/models
COPY routes ./routes
COPY schemas ./schemas
COPY services ./services
COPY supabase ./supabase
COPY utils ./utils

EXPOSE 5000

CMD ["npm", "start"]
