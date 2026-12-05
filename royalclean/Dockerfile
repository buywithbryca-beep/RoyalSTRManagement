FROM node:22-alpine AS build
WORKDIR /app
RUN npm install --global npm@10.8.2
COPY package.json package-lock.json ./
RUN npm ci
# Public build inputs only. ARG values and browser bundles are not secret stores.
# No HOSPITABLE_TOKEN, service role key or database password belongs here.
ARG VITE_OPS_MODE=practice
ARG VITE_SUPABASE_URL
ARG VITE_SUPABASE_PUBLISHABLE_KEY
COPY . .
RUN npm run build

FROM node:22-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production \
    PORT=3000 \
    HOST=0.0.0.0
COPY --from=build --chown=node:node /app/dist ./dist
COPY --from=build --chown=node:node /app/serve.mjs ./serve.mjs
USER node
EXPOSE 3000
CMD ["node", "serve.mjs"]
