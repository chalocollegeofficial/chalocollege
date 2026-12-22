FROM python:3.11-slim
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
WORKDIR /app/backend
COPY backend/requirements.lock ./requirements.lock
RUN pip install --no-cache-dir -r requirements.lock
COPY backend/ ./
COPY infra/backend-entrypoint.sh /app/backend-entrypoint.sh
RUN useradd --create-home --uid 10001 platform && mkdir -p staticfiles && chown -R platform:platform /app && chmod +x /app/backend-entrypoint.sh
USER platform
EXPOSE 8000
ENTRYPOINT ["/app/backend-entrypoint.sh"]
CMD ["uvicorn", "config.asgi:application", "--host", "0.0.0.0", "--port", "8000", "--workers", "2", "--no-access-log"]
