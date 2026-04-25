# ─── SchoolSync Docker Image ───────────────────────────
FROM node:20-alpine

# Create app directory
WORKDIR /app

# Install backend dependencies
COPY backend/package*.json ./
RUN npm install --production

# Copy backend code
COPY backend/ ./

# Copy frontend files to public/
COPY index.html app.html signup.html forgot-password.html ./public/
COPY css/ ./public/css/
COPY js/ ./public/js/

# Expose port
EXPOSE 3000

# Health check
HEALTHCHECK --interval=30s --timeout=10s --start-period=5s \
    CMD wget --no-verbose --tries=1 --spider http://localhost:3000/api/health || exit 1

# Start the server
CMD ["node", "server.js"]
