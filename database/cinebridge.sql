CREATE TYPE papel as ENUM (
    'DIRETOR',
    'DIRETOR_FOTOGRAFIA',
    'SONOPLASTA',
    'EDITOR',
    'ROTEIRISTA',
    'EFEITOS_VISUAIS'
);  

CREATE TABLE IF NOT EXISTS projeto(
    id SERIAL PRIMARY KEY,
    genero TEXT,
    duracao INTEGER,
    orcamento NUMERIC(10, 2),
    captacao TEXT,
    localizacao_filmagens TEXT
);
ALTER TABLE projeto ADD COLUMN IF NOT EXISTS prazo TIMESTAMP;

CREATE TABLE IF NOT EXISTS papeis_projeto(
    id SERIAL PRIMARY KEY,
    projeto_id SERIAL REFERENCES projeto(id),
    papel_projeto papel,
    peso INTEGER
);

CREATE TABLE IF NOT EXISTS profissional(
    id SERIAL PRIMARY KEY,
    nome TEXT,
    faixa_preco NUMERIC(8,2),
    disponibilidade TEXT,
    localizacao TEXT,
    vetor_competencias INTEGER
);

CREATE TABLE IF NOT EXISTS avaliacao(
    id SERIAL PRIMARY KEY,
    profissional_id SERIAL REFERENCES profissional(id),
    nota INTEGER,
    comentario TEXT,
    data_avalizacao TIMESTAMP
);

CREATE TABLE IF NOT EXISTS competencia(
    id SERIAL PRIMARY KEY,
    profissional_id SERIAL REFERENCES profissional(id),
    nivel INTEGER
);

CREATE TABLE IF NOT EXISTS historico_profissional_projeto(
    id SERIAL PRIMARY KEY,
    profissional_id SERIAL REFERENCES profissional(id),
    projeto_id SERIAL REFERENCES projeto(id),
    papel_profissional papel,
    data_aceitacao TIMESTAMP
);

CREATE TABLE IF NOT EXISTS convite(
    id SERIAL PRIMARY KEY,
    profissional_id SERIAL REFERENCES profissional(id),
    projeto_id SERIAL REFERENCES projeto(id),
    confirmado BOOLEAN
);

CREATE TABLE IF NOT EXISTS recomendacao(
    id SERIAL PRIMARY KEY,
    profissional_id SERIAL REFERENCES profissional(id),
    projeto_id SERIAL REFERENCES projeto(id),
    papel_profissional papel,
    aceitado BOOLEAN
);
