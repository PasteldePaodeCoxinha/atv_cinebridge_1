# Como rodar

## Pré-requisitos

- Crie um banco postgres com um nove a sua escolha.
- Copie os conteúdos do .env.example para um .env e substitua as informação que estão entre chaves.

## Comandos

- Importe os pacotes

```cmd
    npm i
```

- Crie as tabelas do banco

```cmd
    npx drizzle-kit push
```

- Popule o banco

```cmd
    npm run db:seed
```

- Rode o server

```cmd
    npm start
```
