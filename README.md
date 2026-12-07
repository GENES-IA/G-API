# Orquestrador WhatsApp

API em Node.js/TypeScript para orquestrar envio e recebimento de mensagens WhatsApp por instância (número),
usando Baileys por trás de uma interface de engine.

> Em construção, por etapas. Concluído: **etapa 1, infraestrutura**.

## Subir com Docker

```bash
cp .env.example .env          # edite ADMIN_TOKEN
docker compose up -d --build
npm install && npm run db:seed   # cria o tenant "dev" (roda na sua máquina, contra o Postgres exposto na 5432)
curl http://localhost:3000/health
```

A documentação OpenAPI fica em http://localhost:3000/docs.

## Desenvolvimento local (api e worker fora do Docker)

```bash
npm install
cp .env.example .env
docker compose up -d postgres redis
npx prisma migrate deploy && npm run db:seed
npm run dev:api      # terminal 1
npm run dev:worker   # terminal 2
npm test
```

## Processos

- **api**: HTTP. Não abre sockets do WhatsApp; só valida, grava e enfileira.
- **worker**: dono das sessões Baileys. Consome a fila de cada instância cujo lock (Redis) detém.
- **postgres**: dados e auth state das sessões.
- **redis**: filas BullMQ, rate limit, QR temporário e locks de sessão.
