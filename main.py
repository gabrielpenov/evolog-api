"""API do Evolog. Rode com: fastapi dev main.py"""

import os
from datetime import date, datetime
from enum import StrEnum
from pathlib import Path

from fastapi import FastAPI, HTTPException
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

import conquistas
import db
import regras

app = FastAPI(title="Evolog API")
db.criar_tabelas()

# Modo de teste: libera simular qualquer dia (?data=) e a rota que apaga tudo.
# Fica desligado por padrão. Pra ligar: EVOLOG_MODO_TESTE=1 fastapi dev main.py
MODO_TESTE = os.environ.get("EVOLOG_MODO_TESTE") == "1"


# ---------- Modelos (o formato dos dados que entram e saem) ----------

class Stat(StrEnum):
    """Os 5 stats que um hábito pode treinar. Garra não entra: ela vem da constância."""

    forca = "forca"
    destreza = "destreza"
    vitalidade = "vitalidade"
    sabedoria = "sabedoria"
    foco = "foco"


class HabitoNovo(BaseModel):
    nome: str = Field(min_length=1, max_length=60)
    stat: Stat
    dificuldade: int = Field(ge=1, le=5)


class Habito(HabitoNovo):
    id: int


class PontoDePartida(BaseModel):
    forca: int = Field(ge=0, le=1000)
    destreza: int = Field(ge=0, le=1000)
    vitalidade: int = Field(ge=0, le=1000)
    sabedoria: int = Field(ge=0, le=1000)
    foco: int = Field(ge=0, le=1000)
    garra: int = Field(ge=0, le=1000)


class Lembrete(BaseModel):
    horario: str = Field(pattern=r"^\d{2}:\d{2}$")


class Marcacao(BaseModel):
    """O app manda a hora do celular: no servidor (na nuvem) o fuso pode ser outro."""
    hora: str | None = Field(default=None, pattern=r"^([01]\d|2[0-3]):[0-5]\d$")


# ---------- Ajudantes de banco ----------

def hoje_ou(data: date | None) -> date:
    """O app manda ?data=AAAA-MM-DD com o dia do celular.

    Fora do modo de teste, só aceita até 1 dia de diferença do servidor (o fuso do
    celular pode ser outro). Assim ninguém marca hábito num dia qualquer pela URL.
    """
    hoje = date.today()
    if data is None:
        return hoje
    if MODO_TESTE or abs((data - hoje).days) <= 1:
        return data
    raise HTTPException(status_code=400, detail="Data fora do permitido")


def ler_config(chave: str, padrao: str | None = None) -> str | None:
    with db.conectar() as conexao:
        linha = conexao.execute("SELECT valor FROM config WHERE chave = ?", (chave,)).fetchone()
    return linha["valor"] if linha else padrao


def salvar_config(chave: str, valor: str) -> None:
    with db.conectar() as conexao:
        conexao.execute(
            "INSERT INTO config (chave, valor) VALUES (?, ?) "
            "ON CONFLICT(chave) DO UPDATE SET valor = excluded.valor",
            (chave, valor),
        )


def habitos_ativos() -> list[dict]:
    with db.conectar() as conexao:
        linhas = conexao.execute(
            "SELECT id, nome, stat, dificuldade FROM habito WHERE ativo = 1 ORDER BY id"
        ).fetchall()
    return [dict(linha) for linha in linhas]


def buscar_habito(habito_id: int) -> dict:
    with db.conectar() as conexao:
        linha = conexao.execute(
            "SELECT id, nome, stat, dificuldade FROM habito WHERE id = ? AND ativo = 1", (habito_id,)
        ).fetchone()
    if not linha:
        raise HTTPException(status_code=404, detail="Hábito não encontrado")
    return dict(linha)


def todos_registros(ate: date) -> list[dict]:
    with db.conectar() as conexao:
        linhas = conexao.execute(
            "SELECT habito_id, data, stat, dificuldade, pontos, hora FROM registro WHERE data <= ? ORDER BY data",
            (ate.isoformat(),),
        ).fetchall()
    return [dict(linha) for linha in linhas]


def ponto_de_partida() -> dict[str, int] | None:
    with db.conectar() as conexao:
        linhas = conexao.execute("SELECT stat, valor FROM ponto_partida").fetchall()
    return {linha["stat"]: linha["valor"] for linha in linhas} or None


def conquistas_salvas() -> dict[str, str]:
    with db.conectar() as conexao:
        linhas = conexao.execute("SELECT id, data FROM conquista").fetchall()
    return {linha["id"]: linha["data"] for linha in linhas}


def contexto_de_conquistas(hoje: date) -> conquistas.Contexto | None:
    """Junta tudo que as conquistas precisam medir. None se o app ainda não foi configurado."""
    inicial = ponto_de_partida()
    if not inicial:
        return None
    inicio = date.fromisoformat(ler_config("inicio", hoje.isoformat()))
    linhas = todos_registros(hoje)
    registros = [regras.Registro(date.fromisoformat(r["data"]), r["stat"], r["pontos"]) for r in linhas]
    valores, _ = regras.calcular_stats(inicial, registros, hoje, inicio)
    _, melhor = regras.sequencias({r.data for r in registros}, hoje)
    ativos = habitos_ativos()
    feitos_hoje = {r["habito_id"] for r in linhas if r["data"] == hoje.isoformat()}
    return conquistas.Contexto(
        marcas=[conquistas.Marca(date.fromisoformat(r["data"]), r["stat"], r["dificuldade"], r["pontos"], r["hora"])
                for r in linhas],
        valores=valores,
        recorde=melhor,
        ativos_hoje=len(ativos),
        feitos_hoje=sum(1 for h in ativos if h["id"] in feitos_hoje),
        inicio=inicio,
    )


def desbloquear_conquistas(hoje: date) -> list[dict]:
    """Salva as conquistas recém-cumpridas e devolve só as novas (pro app comemorar)."""
    contexto = contexto_de_conquistas(hoje)
    if not contexto:
        return []
    novas = conquistas.cumpridas(contexto) - conquistas_salvas().keys()
    with db.conectar() as conexao:
        for id in novas:
            conexao.execute("INSERT OR IGNORE INTO conquista (id, data) VALUES (?, ?)", (id, hoje.isoformat()))
    return [{"id": c.id, "nome": c.nome, "grupo": c.grupo} for c in conquistas.CONQUISTAS if c.id in novas]


# ---------- Rotas ----------

@app.get("/api/status")
def status():
    return {"status": "ok", "modo_teste": MODO_TESTE}


@app.post("/api/ponto-de-partida", status_code=201)
def definir_ponto_de_partida(dados: PontoDePartida, data: date | None = None):
    with db.conectar() as conexao:
        for stat, valor in dados.model_dump().items():
            conexao.execute(
                "INSERT INTO ponto_partida (stat, valor) VALUES (?, ?) "
                "ON CONFLICT(stat) DO UPDATE SET valor = excluded.valor",
                (stat, valor),
            )
    salvar_config("inicio", hoje_ou(data).isoformat())
    return dados


@app.get("/api/habitos")
def listar_habitos() -> list[Habito]:
    return [Habito(**h) for h in habitos_ativos()]


@app.post("/api/habitos", status_code=201)
def criar_habito(novo: HabitoNovo) -> Habito:
    with db.conectar() as conexao:
        cursor = conexao.execute(
            "INSERT INTO habito (nome, stat, dificuldade) VALUES (?, ?, ?)",
            (novo.nome.strip(), novo.stat, novo.dificuldade),
        )
    return Habito(id=cursor.lastrowid, **novo.model_dump())


@app.put("/api/habitos/{habito_id}")
def editar_habito(habito_id: int, dados: HabitoNovo) -> Habito:
    buscar_habito(habito_id)
    with db.conectar() as conexao:
        conexao.execute(
            "UPDATE habito SET nome = ?, stat = ?, dificuldade = ? WHERE id = ?",
            (dados.nome.strip(), dados.stat, dados.dificuldade, habito_id),
        )
    return Habito(id=habito_id, **dados.model_dump())


@app.delete("/api/habitos/{habito_id}", status_code=204)
def arquivar_habito(habito_id: int):
    """Não apaga de verdade: os registros antigos continuam contando nos stats."""
    buscar_habito(habito_id)
    with db.conectar() as conexao:
        conexao.execute("UPDATE habito SET ativo = 0 WHERE id = ?", (habito_id,))


@app.post("/api/habitos/{habito_id}/marcar", status_code=201)
def marcar_habito(habito_id: int, data: date | None = None, corpo: Marcacao | None = None):
    dia = hoje_ou(data)
    habito = buscar_habito(habito_id)
    stats_com_habito = [h["stat"] for h in habitos_ativos()]
    dobro = regras.missao_do_dia(dia, stats_com_habito) == habito["stat"]
    pontos = habito["dificuldade"] * (2 if dobro else 1)
    hora = (corpo.hora if corpo and corpo.hora else None) or datetime.now().strftime("%H:%M")
    with db.conectar() as conexao:
        conexao.execute(
            "INSERT OR IGNORE INTO registro (habito_id, data, stat, dificuldade, pontos, hora) "
            "VALUES (?, ?, ?, ?, ?, ?)",
            (habito_id, dia.isoformat(), habito["stat"], habito["dificuldade"], pontos, hora),
        )
    return {"stat": habito["stat"], "pontos": pontos, "dobro": dobro, "conquistas_novas": desbloquear_conquistas(dia)}


@app.delete("/api/habitos/{habito_id}/marcar", status_code=204)
def desmarcar_habito(habito_id: int, data: date | None = None):
    with db.conectar() as conexao:
        conexao.execute(
            "DELETE FROM registro WHERE habito_id = ? AND data = ?",
            (habito_id, hoje_ou(data).isoformat()),
        )


@app.put("/api/lembrete")
def definir_lembrete(dados: Lembrete):
    salvar_config("lembrete", dados.horario)
    return dados


@app.get("/api/painel")
def painel(data: date | None = None):
    """Tudo que as telas precisam de uma vez: hoje, stats, personagem e calendário."""
    hoje = hoje_ou(data)
    inicial = ponto_de_partida()
    if not inicial:
        return {"configurado": False, "data": hoje.isoformat(), "modo_teste": MODO_TESTE}

    inicio = date.fromisoformat(ler_config("inicio", hoje.isoformat()))
    habitos = habitos_ativos()
    linhas = todos_registros(hoje)
    registros = [regras.Registro(date.fromisoformat(r["data"]), r["stat"], r["pontos"]) for r in linhas]

    valores, ganho_hoje = regras.calcular_stats(inicial, registros, hoje, inicio)
    feitos_hoje = {r["habito_id"] for r in linhas if r["data"] == hoje.isoformat()}
    dias_ativos = {date.fromisoformat(r["data"]) for r in linhas}
    atual, melhor = regras.sequencias(dias_ativos, hoje)
    missao = regras.missao_do_dia(hoje, [h["stat"] for h in habitos])

    return {
        "configurado": True,
        "modo_teste": MODO_TESTE,
        "data": hoje.isoformat(),
        "habitos": [
            {**h, "feito": h["id"] in feitos_hoje,
             "pontos_hoje": h["dificuldade"] * (2 if h["stat"] == missao else 1)}
            for h in habitos
        ],
        "dia_salvo": bool(feitos_hoje),
        "missao": missao,
        "avisos": regras.avisos_de_declinio(habitos, registros, valores, inicial, hoje, inicio),
        "stats": valores,
        "ganho_hoje": ganho_hoje,
        "ponto_de_partida": inicial,
        "personagem": regras.poder_e_fase(valores),
        "sequencia": atual,
        "recorde": melhor,
        "dias_ativos": sorted(d.isoformat() for d in dias_ativos),
        "lembrete": ler_config("lembrete", "19:00"),
        "conquistas": lista_de_conquistas(hoje),
    }


def lista_de_conquistas(hoje: date) -> list[dict]:
    """Todas as conquistas, com progresso das que faltam e a data das que já saíram."""
    contexto = contexto_de_conquistas(hoje)
    atual = conquistas.progresso(contexto) if contexto else {}
    salvas = conquistas_salvas()
    return [
        {"id": c.id, "nome": c.nome, "descricao": c.descricao, "grupo": c.grupo, "meta": c.meta,
         "atual": c.meta if c.id in salvas else atual.get(c.id, 0),
         "feita": c.id in salvas, "data": salvas.get(c.id)}
        for c in conquistas.CONQUISTAS
    ]


@app.get("/api/conquistas")
def listar_conquistas(data: date | None = None):
    return lista_de_conquistas(hoje_ou(data))


@app.delete("/api/tudo", status_code=204)
def apagar_tudo():
    """Ferramenta de teste: zera o app. Só existe com o modo de teste ligado."""
    if not MODO_TESTE:
        raise HTTPException(status_code=404, detail="Not Found")
    db.apagar_tudo()


# As telas (front-end) ficam na pasta static e são servidas pela própria API.
app.mount("/", StaticFiles(directory=Path(__file__).parent / "static", html=True), name="telas")
