# Stage 1: Build Responsive React Web Portal
FROM node:22-alpine AS web-builder
WORKDIR /app/web
COPY web/package.json web/package-lock.json* ./
RUN npm install
COPY web/ ./
RUN npm run build

# Stage 2: FastAPI SaaS Backend + Built Web UI
FROM python:3.13-slim
WORKDIR /app
ENV PYTHONDONTWRITEBYTECODE=1
ENV PYTHONUNBUFFERED=1

COPY requirements.txt ./
RUN pip install --no-cache-dir fastapi uvicorn pydantic pyjwt bcrypt httpx qrcode python-multipart fpdf2 scikit-learn xlsxwriter

COPY api/ ./api/
COPY controllers/ ./controllers/
COPY database/ ./database/
COPY services/ ./services/
COPY utils/ ./utils/
COPY --from=web-builder /app/web/dist ./web/dist

EXPOSE 8000
CMD ["uvicorn", "api.main:app", "--host", "0.0.0.0", "--port", "8000"]
