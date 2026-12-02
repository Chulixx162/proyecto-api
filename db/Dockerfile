FROM node:20-alpine

WORKDIR /data

RUN npm install -g json-server@0.17.4

EXPOSE 3000

CMD ["json-server", "--watch", "/data/message.json", "--host", "0.0.0.0", "--port", "3000"]
