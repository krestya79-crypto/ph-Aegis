# Multi-stage Dockerfile for ph.Aegis Production Deployment
# Stage 1: Build the Vite React TypeScript frontend
FROM node:20-alpine AS frontend-builder
WORKDIR /app/frontend

COPY frontend/package*.json ./
RUN npm ci || npm install

COPY frontend/ ./
RUN npm run build

# Stage 2: Python production application
FROM python:3.11-slim
WORKDIR /app

ENV PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1 \
    PORT=5000 \
    PHAEGIS_HOST=0.0.0.0 \
    PHAEGIS_PORT=5000 \
    PHAEGIS_DEBUG=0

# Install minimal OS dependencies
RUN apt-get update && apt-get install -y --no-install-recommends \
    sqlite3 \
    curl \
    && rm -rf /var/lib/apt/lists/*

# Install Python requirements
COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt

# Copy application source code
COPY . /app/

# Copy compiled frontend from builder stage
COPY --from=frontend-builder /app/frontend/dist /app/frontend/dist

EXPOSE 5000

# Start with Gunicorn, binding to dynamic $PORT
CMD ["sh", "-c", "gunicorn --bind 0.0.0.0:${PORT:-5000} --workers 2 --threads 4 --timeout 120 app:app"]
