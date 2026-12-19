# The Unison Slack app as one container.
#
#   docker build -t unison-bot apps/bot
#   docker run --env-file .env unison-bot                                   # Socket Mode (default)
#   docker run --env-file .env -e SLACK_TRANSPORT=http -p 3000:3000 unison-bot   # HTTP
#
# Socket Mode connects out to Slack, so it needs no public URL: the easiest way
# to self-host. HTTP mode serves /slack/events and /healthz (our Fly copy).
#
# Node 24 runs the TypeScript directly, so there is no build step.

FROM node:24-slim

ENV NODE_ENV=production \
    PORT=3000

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force

COPY src ./src

# Tests and the terminal tools aren't needed to serve Slack.
RUN find src -name "*.test.ts" -delete

USER node
EXPOSE 3000

# Only HTTP mode has a web server to ask; in Socket Mode the check always passes.
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s \
  CMD node -e "if((process.env.SLACK_TRANSPORT||'socket').toLowerCase()!=='http')process.exit(0);fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/healthz').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))" || exit 1

CMD ["node", "src/slack/app.ts"]
