FROM node:22-alpine
WORKDIR /app

COPY package*.json ./
RUN npm install --legacy-peer-deps

COPY . .
RUN npx prisma generate

EXPOSE 3000

CMD ["sh", "-c", "npx prisma db push && (npm run seed || echo '[seed] skipped — run: docker compose exec app npm run seed') && npm run dev"]
