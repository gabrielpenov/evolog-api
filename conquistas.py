"""Conquistas do Evolog. Funções puras: recebem o histórico, devolvem o progresso.

Cada conquista tem uma meta e uma função que mede quanto a pessoa já fez.
Bateu a meta, desbloqueia. Desbloqueada, fica pra sempre (main.py salva no banco),
mesmo que o stat caia depois.
"""

from dataclasses import dataclass
from datetime import date, timedelta
from typing import Callable

from regras import STATS


@dataclass
class Marca:
    """Um hábito marcado. hora é HH:MM de quando a pessoa tocou no hábito (pode faltar em registros antigos)."""
    data: date
    stat: str
    dificuldade: int
    pontos: int
    hora: str | None


@dataclass
class Contexto:
    marcas: list[Marca]
    valores: dict[str, int]      # stats atuais
    recorde: int                 # melhor sequência de dias
    ativos_hoje: int             # quantos hábitos ativos existem
    feitos_hoje: int             # quantos desses foram marcados hoje
    inicio: date                 # dia em que a pessoa começou


@dataclass
class Conquista:
    id: str
    nome: str
    descricao: str
    grupo: str
    meta: int
    medir: Callable[[Contexto], int]


# ---------- Medidores ----------

def _dias_ativos(c: Contexto) -> list[date]:
    return sorted({m.data for m in c.marcas})


def _por_dia(c: Contexto) -> dict[date, int]:
    contagem: dict[date, int] = {}
    for m in c.marcas:
        contagem[m.data] = contagem.get(m.data, 0) + 1
    return contagem


def _entre(hora: str | None, de: str, ate: str) -> bool:
    """Se a hora está no intervalo [de, ate). Se de > ate, o intervalo vira a meia-noite."""
    if not hora:
        return False
    return de <= hora < ate if de < ate else hora >= de or hora < ate


def _fins_de_semana_salvos(c: Contexto) -> int:
    dias = set(_dias_ativos(c))
    return sum(1 for d in dias if d.weekday() == 5 and d + timedelta(days=1) in dias)


def _voltou(c: Contexto) -> int:
    """1 se a pessoa salvou um dia depois de 7 ou mais dias sem marcar nada."""
    anterior = c.inicio - timedelta(days=1)
    for dia in _dias_ativos(c):
        if (dia - anterior).days > 7:
            return 1
        anterior = dia
    return 0


def _stat(stat: str) -> Callable[[Contexto], int]:
    return lambda c: c.valores.get(stat, 0)


# ---------- Catálogo ----------

CONQUISTAS: list[Conquista] = [
    # Constância
    Conquista("primeiro-passo", "Primeiro passo", "Marque seu primeiro hábito.", "Constância", 1,
              lambda c: len(c.marcas)),
    Conquista("semana", "Uma semana de pé", "Salve 7 dias seguidos.", "Constância", 7,
              lambda c: c.recorde),
    Conquista("mes", "Um mês sem desculpas", "Salve 30 dias seguidos.", "Constância", 30,
              lambda c: c.recorde),
    Conquista("cem-dias", "Careca de tanto treinar", "Salve 100 dias seguidos.", "Constância", 100,
              lambda c: c.recorde),
    Conquista("sem-folga", "Sem folga", "Salve sábado e domingo em 4 fins de semana.", "Constância", 4,
              _fins_de_semana_salvos),
    Conquista("volta", "A volta por cima", "Salve um dia depois de passar 7 ou mais parado.", "Constância", 1,
              _voltou),

    # Stats
    Conquista("forca-100", "O caminho do homem forte", "Chegue a 100 de Força.", "Stats", 100, _stat("forca")),
    Conquista("destreza-100", "Pés ligeiros", "Chegue a 100 de Destreza.", "Stats", 100, _stat("destreza")),
    Conquista("vitalidade-100", "Bateria cheia", "Chegue a 100 de Vitalidade.", "Stats", 100, _stat("vitalidade")),
    Conquista("sabedoria-100", "Rato de biblioteca", "Chegue a 100 de Sabedoria.", "Stats", 100, _stat("sabedoria")),
    Conquista("foco-100", "Mente afiada", "Chegue a 100 de Foco.", "Stats", 100, _stat("foco")),
    Conquista("garra-100", "Cabeça dura", "Chegue a 100 de Garra.", "Stats", 100, _stat("garra")),
    Conquista("equilibrio", "Equilibrado", "Deixe os 6 stats em 60 ou mais.", "Stats", 6,
              lambda c: sum(1 for s in STATS if c.valores.get(s, 0) >= 60)),

    # Jeito de treinar
    Conquista("madrugador", "Madrugador", "Marque 10 hábitos entre 5h e 9h.", "Estilo", 10,
              lambda c: sum(1 for m in c.marcas if _entre(m.hora, "05:00", "09:00"))),
    Conquista("coruja", "Coruja", "Marque 10 hábitos depois das 22h.", "Estilo", 10,
              lambda c: sum(1 for m in c.marcas if _entre(m.hora, "22:00", "04:00"))),
    Conquista("dia-cheio", "Dia cheio", "Marque 5 hábitos no mesmo dia.", "Estilo", 5,
              lambda c: max(_por_dia(c).values(), default=0)),
    Conquista("gabaritou", "Gabaritou", "Marque todos os seus hábitos num dia (mínimo 3).", "Estilo", 1,
              lambda c: int(c.ativos_hoje >= 3 and c.feitos_hoje == c.ativos_hoje)),
    Conquista("cacador", "Caçador de missões", "Marque 10 hábitos valendo o dobro na missão do dia.", "Estilo", 10,
              lambda c: sum(1 for m in c.marcas if m.pontos == m.dificuldade * 2)),
]

POR_ID = {c.id: c for c in CONQUISTAS}


def progresso(contexto: Contexto) -> dict[str, int]:
    """Quanto a pessoa tem de cada conquista agora, limitado à meta."""
    return {c.id: min(c.meta, max(0, c.medir(contexto))) for c in CONQUISTAS}


def cumpridas(contexto: Contexto) -> set[str]:
    return {id for id, atual in progresso(contexto).items() if atual >= POR_ID[id].meta}
