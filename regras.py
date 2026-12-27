"""Regras de negócio do Evolog. Funções puras: recebem dados, devolvem resultados.

Tudo aqui segue o doc de decisões do projeto:
- marcar um hábito soma os pontos dele no stat (dificuldade, ou o dobro na missão do dia)
- um stat parado por 3 dias começa a cair no 4º (-0,5/dia), nunca abaixo do ponto de partida
- Garra: +2 por dia com pelo menos 1 registro; -1,5/dia a partir do 2º dia sem nada
- teto de 1000 por stat
"""

from dataclasses import dataclass
from datetime import date, timedelta

STATS = ["forca", "destreza", "vitalidade", "sabedoria", "foco", "garra"]
STATS_DE_HABITO = ["forca", "destreza", "vitalidade", "sabedoria", "foco"]
NOMES = {
    "forca": "Força",
    "destreza": "Destreza",
    "vitalidade": "Vitalidade",
    "sabedoria": "Sabedoria",
    "foco": "Foco",
    "garra": "Garra",
}
TETO = 1000
DIAS_ATE_CAIR = 3
QUEDA_STAT = 0.5
GANHO_GARRA = 2
QUEDA_GARRA = 1.5
FASES = [
    ("Começo", 0),
    ("Em movimento", 40),
    ("Disciplinado", 100),
    ("Forte", 200),
    ("Lendário", 350),
]


@dataclass
class Registro:
    data: date
    stat: str
    pontos: int


def dias(inicio: date, fim: date):
    """Todos os dias de inicio até fim, incluindo os dois."""
    atual = inicio
    while atual <= fim:
        yield atual
        atual += timedelta(days=1)


def calcular_stats(
    inicial: dict[str, int], registros: list[Registro], hoje: date, inicio: date
) -> tuple[dict[str, int], dict[str, int]]:
    """Devolve (valores atuais, quanto cada stat ganhou hoje)."""
    valores = {stat: float(inicial.get(stat, 0)) for stat in STATS}
    parado = {stat: 0 for stat in STATS_DE_HABITO}
    dias_sem_nada = 0

    por_dia: dict[date, list[Registro]] = {}
    for registro in registros:
        por_dia.setdefault(registro.data, []).append(registro)

    primeiro_dia = min([inicio, *por_dia.keys()]) if por_dia else inicio
    for dia in dias(min(primeiro_dia, hoje), hoje):
        e_hoje = dia == hoje
        do_dia = por_dia.get(dia, [])

        for stat in STATS_DE_HABITO:
            ganho = sum(r.pontos for r in do_dia if r.stat == stat)
            if ganho > 0:
                valores[stat] = min(TETO, valores[stat] + ganho)
                parado[stat] = 0
            elif not e_hoje:
                parado[stat] += 1
                if parado[stat] > DIAS_ATE_CAIR:
                    valores[stat] = max(inicial[stat], valores[stat] - QUEDA_STAT)

        if do_dia:
            valores["garra"] = min(TETO, valores["garra"] + GANHO_GARRA)
            dias_sem_nada = 0
        elif not e_hoje:
            dias_sem_nada += 1
            if dias_sem_nada > 1:
                valores["garra"] = max(inicial["garra"], valores["garra"] - QUEDA_GARRA)

    de_hoje = por_dia.get(hoje, [])
    ganho_hoje = {stat: sum(r.pontos for r in de_hoje if r.stat == stat) for stat in STATS_DE_HABITO}
    ganho_hoje["garra"] = GANHO_GARRA if de_hoje else 0

    return {stat: round(valor) for stat, valor in valores.items()}, ganho_hoje


def missao_do_dia(dia: date, stats_com_habito: list[str]) -> str | None:
    """Sorteia, pela data, um dos stats que a pessoa treina pra valer o dobro."""
    opcoes = [stat for stat in STATS_DE_HABITO if stat in stats_com_habito]
    if not opcoes:
        return None
    # 7 não divide 1, 2, 3, 4 nem 5: assim a missão passa por todos os stats, seja qual for a quantidade.
    return opcoes[(dia.toordinal() * 7) % len(opcoes)]


def poder_e_fase(valores: dict[str, int]) -> dict:
    poder = round(sum(valores[stat] for stat in STATS) / len(STATS))
    indice = 0
    for i, (_, minimo) in enumerate(FASES):
        if poder >= minimo:
            indice = i
    proxima = FASES[indice + 1] if indice + 1 < len(FASES) else None
    minimo_atual = FASES[indice][1]
    return {
        "poder": poder,
        "fase": indice + 1,
        "nome_fase": FASES[indice][0],
        "proxima_fase": proxima[0] if proxima else None,
        "falta": (proxima[1] - poder) if proxima else 0,
        "progresso": round((poder - minimo_atual) / (proxima[1] - minimo_atual) * 100) if proxima else 100,
    }


def sequencias(dias_ativos: set[date], hoje: date) -> tuple[int, int]:
    """Devolve (sequência atual, melhor sequência). Hoje ainda vazio não quebra a sequência."""
    dia = hoje if hoje in dias_ativos else hoje - timedelta(days=1)
    atual = 0
    while dia in dias_ativos:
        atual += 1
        dia -= timedelta(days=1)

    melhor = corrida = 0
    anterior = None
    for dia in sorted(dias_ativos):
        corrida = corrida + 1 if anterior and dia - anterior == timedelta(days=1) else 1
        melhor = max(melhor, corrida)
        anterior = dia
    return atual, melhor


def avisos_de_declinio(
    habitos: list[dict], registros: list[Registro], valores: dict[str, int],
    inicial: dict[str, int], hoje: date, inicio: date,
) -> list[dict]:
    """Aviso no 3º dia parado ("começa a cair amanhã") e a partir do 4º ("em declínio")."""
    avisos = []
    for stat in STATS_DE_HABITO:
        nomes = [h["nome"] for h in habitos if h["stat"] == stat]
        if not nomes:
            continue
        datas = [r.data for r in registros if r.stat == stat]
        ultimo = max(datas) if datas else None
        dias_parado = (hoje - (ultimo or inicio)).days
        tem_a_perder = valores[stat] > inicial[stat]
        oque = " ou ".join(nomes[:2])
        if dias_parado > DIAS_ATE_CAIR and tem_a_perder:
            avisos.append({
                "stat": stat,
                "titulo": f"{NOMES[stat]} em declínio",
                "texto": f"{dias_parado} dias sem {oque}. Marcar hoje já segura a queda.",
            })
        elif dias_parado == DIAS_ATE_CAIR and tem_a_perder:
            avisos.append({
                "stat": stat,
                "titulo": f"{NOMES[stat]} começa a cair amanhã",
                "texto": f"3 dias sem {oque}. Fazer hoje segura o que você ganhou.",
            })
    return avisos
