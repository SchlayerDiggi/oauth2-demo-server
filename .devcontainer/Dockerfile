FROM mcr.microsoft.com/devcontainers/javascript-node:22-bookworm

# Set working directory
WORKDIR /workspace


# Install additional system dependencies
RUN apt-get update && apt-get install -y \
    curl \
    git \
    jq \
    && rm -rf /var/lib/apt/lists/*


# Configure npm
RUN npm config set fund false \
    && npm config set audit false


# Expose Node.js development port
EXPOSE 3000

# Default user
USER node