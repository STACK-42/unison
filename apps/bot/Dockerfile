# The Unison Slack app as one container. The same image serves Unison Cloud
# (we host it) and Unison Private (a customer runs it in their own cloud).
#
#   docker build -t unison-bot apps/bot
#   docker run --env-file .env -p 3000:3000 unison-bot
#
# Node 24 runs the TypeScript directly, so there is no build step.

FROM node:24-slim

ENV NODE_ENV=production \
    SLACK_TRANSPORT=http \
    PORT=3000

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force

COPY src ./src

# Tests and the terminal tools aren't needed to serve Slack.
RUN find src -name "*.test.ts" -delete

USER node
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/healthz').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))" || exit 1

CMD ["node", "src/slack/app.ts"]
