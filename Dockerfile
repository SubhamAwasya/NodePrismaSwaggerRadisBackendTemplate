FROM node:20-alpine

# Install OpenSSL for Prisma to function correctly in Alpine Linux
RUN apk add --no-cache openssl

WORKDIR /app

# Install dependencies first (for docker caching)
COPY package*.json ./
RUN npm ci

# Copy Prisma schema and generate Client
COPY prisma ./prisma/
# Note: prisma generate will run during docker-compose build or in CMD if schemas aren't copied yet,
# but we'll copy it and run it here to bake the client into node_modules.
# Since prisma folder doesn't exist yet, we will generate it, but we can also do it in entrypoint.

COPY . .

# Expose server port
EXPOSE 3000

# Start app
CMD ["npm", "run", "start"]
