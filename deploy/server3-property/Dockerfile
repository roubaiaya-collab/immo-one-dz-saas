FROM python:3.12-slim
ENV PYTHONUNBUFFERED=1
WORKDIR /repo/services/property-service
COPY services/property-service/requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt gunicorn==23.0.0
COPY shared /repo/shared
COPY services/property-service .
EXPOSE 8001
