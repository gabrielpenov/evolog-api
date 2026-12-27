"""Banco de dados do Evolog (SQLite, um arquivo só: evolog.db)."""

import sqlite3
from pathlib import Path

CAMINHO_DB = Path(__file__).parent / "evolog.db"

SCHEMA = """
CREATE TABLE IF NOT EXISTS ponto_partida (
    stat  TEXT PRIMARY KEY,
    valor INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS habito (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    nome        TEXT    NOT NULL,
    stat        TEXT    NOT NULL,
    dificuldade INTEGER NOT NULL,
    ativo       INTEGER NOT NULL DEFAULT 1
);

-- stat, dificuldade e pontos são uma cópia (snapshot) do hábito no momento
-- do registro: editar o hábito depois não muda o passado.
CREATE TABLE IF NOT EXISTS registro (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    habito_id   INTEGER NOT NULL REFERENCES habito(id),
    data        TEXT    NOT NULL,
    stat        TEXT    NOT NULL,
    dificuldade INTEGER NOT NULL,
    pontos      INTEGER NOT NULL,
    hora        TEXT,
    UNIQUE (habito_id, data)
);

-- Conquistas desbloqueadas ficam salvas: mesmo que o stat caia, a conquista continua.
CREATE TABLE IF NOT EXISTS conquista (
    id   TEXT PRIMARY KEY,
    data TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS config (
    chave TEXT PRIMARY KEY,
    valor TEXT NOT NULL
);
"""


def conectar() -> sqlite3.Connection:
    conexao = sqlite3.connect(CAMINHO_DB)
    conexao.row_factory = sqlite3.Row
    conexao.execute("PRAGMA foreign_keys = ON")
    return conexao


def criar_tabelas() -> None:
    with conectar() as conexao:
        conexao.executescript(SCHEMA)
        # Bancos criados antes das conquistas não têm a coluna hora: adiciona sem perder nada.
        colunas = {linha["name"] for linha in conexao.execute("PRAGMA table_info(registro)")}
        if "hora" not in colunas:
            conexao.execute("ALTER TABLE registro ADD COLUMN hora TEXT")


def apagar_tudo() -> None:
    with conectar() as conexao:
        conexao.executescript(
            "DELETE FROM registro; DELETE FROM habito; DELETE FROM ponto_partida; "
            "DELETE FROM config; DELETE FROM conquista;"
        )
