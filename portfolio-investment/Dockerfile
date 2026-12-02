FROM python:3.12-slim
WORKDIR /app
COPY site/ ./site/
COPY serve.py ./serve.py
EXPOSE 8080
CMD ["python3", "serve.py"]
