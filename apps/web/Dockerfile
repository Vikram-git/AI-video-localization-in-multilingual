FROM node:20-alpine AS build

WORKDIR /repo

COPY package.json package-lock.json .npmrc ./
COPY scripts/postinstall.js scripts/link-mobile-workspace-deps.js scripts/
COPY shared ./shared
COPY apps/web ./apps/web

# Skip Expo/mobile packages — production only needs the web workspace + shared types.
RUN node -e "const fs=require('fs'); const p=JSON.parse(fs.readFileSync('package.json','utf8')); p.workspaces=['apps/web','shared']; p.dependencies={}; p.scripts.postinstall='node -e \"process.exit(0)\"'; fs.writeFileSync('package.json', JSON.stringify(p,null,2));"

RUN npm install --include=dev --legacy-peer-deps \
    && npm exec --workspace apps/web -- vite build

FROM nginx:1.27-alpine

COPY deploy/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /repo/apps/web/dist /usr/share/nginx/html

EXPOSE 80
