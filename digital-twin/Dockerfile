FROM node:18-bookworm

WORKDIR /app

RUN apt-get update && apt-get install -y \
    build-essential \
    libcairo2-dev \
    libpango1.0-dev \
    libjpeg-dev \
    libgif-dev \
    librsvg2-dev \
    pkg-config \
    && rm -rf /var/lib/apt/lists/*

COPY package.json .
RUN npm install --production

COPY . .

EXPOSE 8004

CMD ["node", "src/index.js"]
