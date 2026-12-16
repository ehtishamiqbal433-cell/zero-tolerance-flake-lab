FROM https://microsoft.com

WORKDIR /app
COPY package*.json ./
RUN npm ci

COPY . .
ENV PORT=8080
EXPOSE 8080

CMD ["npx", "tsx", "server.ts"]
