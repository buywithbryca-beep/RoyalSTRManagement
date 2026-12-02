FROM python:3.12-alpine

WORKDIR /site
COPY dist/ /site/

CMD ["sh", "-c", "python -m http.server ${PORT:-8080} --bind 0.0.0.0"]
