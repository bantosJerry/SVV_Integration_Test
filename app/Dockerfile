FROM node:20-alpine
WORKDIR /app
COPY package.json .
RUN npm install --omit=dev
COPY server.buggy.js .
COPY server.fixed.js .
COPY server.js .
EXPOSE 8080
# Switch between versions using SERVER_FILE env var in docker-compose.yml
CMD ["sh", "-c", "node ${SERVER_FILE:-server.buggy.js}"]
