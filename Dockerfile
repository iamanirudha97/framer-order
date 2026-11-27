FROM node:22-slim
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY order.js ./
COPY src ./src
CMD ["node", "order.js", "/frames"]
