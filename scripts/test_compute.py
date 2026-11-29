"""Testes sem rede: python -m unittest scripts/test_compute.py (na raiz do repo)."""
import sys
import unittest
from datetime import datetime
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import compute as C  # noqa: E402

TEAMS = [{"time_id": 1, "nome": "A"}, {"time_id": 2, "nome": "B"}]


def rec(rod, pontos, pc, pat, rodada_atual=None, n=12):
    return {
        "requested_rodada": rod,
        "rodada_atual": rod if rodada_atual is None else rodada_atual,
        "pontos": pontos,
        "pontos_campeonato": pc,
        "patrimonio": pat,
        "n_atletas": 12,
        "n_atletas_com_pontos": n,
    }


def slim_ate_36():
    times = {}
    for t in TEAMS:
        tid = t["time_id"]
        rs = {}
        pc = 0.0
        for r in range(1, 37):
            pts = 50.0 + r + tid
            pc += pts
            rs[str(r)] = rec(r, pts, pc, 100 + r)
        times[str(tid)] = rs
    return {"mercado": {}, "times": times}


class ScoredRoundsTest(unittest.TestCase):
    def test_copia_com_rodada_atual_atrasada_nao_fecha(self):
        slim = slim_ate_36()
        for tid, rs in slim["times"].items():
            r36 = rs["36"]
            rs["37"] = {**r36, "requested_rodada": 37, "rodada_atual": 36}
        m = {"rodada_atual": 37, "status_mercado": 1}
        self.assertEqual(C.scored_rounds(slim, TEAMS, m)[1], 36)

    def test_copia_com_mesmos_pontos_nao_fecha_nem_com_pos_rodada(self):
        slim = slim_ate_36()
        for tid, rs in slim["times"].items():
            r36 = rs["36"]
            rs["37"] = {**r36, "requested_rodada": 37, "rodada_atual": 37}
        m = {"rodada_atual": 37, "status_mercado": 3, "mercado_pos_rodada": True}
        self.assertEqual(C.scored_rounds(slim, TEAMS, m)[1], 36)

    def test_mercado_fechado_nao_fecha_rodada_atual(self):
        slim = slim_ate_36()
        for tid, rs in slim["times"].items():
            pc = rs["36"]["pontos_campeonato"]
            rs["37"] = rec(37, 70.0, pc + 70.0, 140.0)
        m = {"rodada_atual": 37, "status_mercado": 2}
        _, last, parcial = C.scored_rounds(slim, TEAMS, m)
        self.assertEqual(last, 36)
        self.assertIsNone(parcial)

    def test_rodada_legitima_fecha_com_mercado_aberto_da_proxima(self):
        slim = slim_ate_36()
        for tid, rs in slim["times"].items():
            pc = rs["36"]["pontos_campeonato"]
            rs["37"] = rec(37, 70.0, pc + 70.0, 140.0)
            rs["38"] = {**rs["37"], "requested_rodada": 38, "rodada_atual": 37}
        m = {"rodada_atual": 38, "status_mercado": 1}
        self.assertEqual(C.scored_rounds(slim, TEAMS, m)[1], 37)

    def test_slim_from_payload_marca_copia(self):
        payload = {"rodada_atual": 36, "pontos": 87.11, "pontos_campeonato": 3183.0,
                   "patrimonio": 173.8, "atletas": [{"pontos_num": 5}] * 12, "time": {}}
        s = C.slim_from_payload(payload, 37)
        self.assertTrue(s["copia_rodada_anterior"])
        self.assertIsNone(s["pontos"])
        self.assertEqual(s["n_atletas_com_pontos"], 0)
        self.assertFalse(C.slim_from_payload({**payload, "rodada_atual": 37}, 37)["copia_rodada_anterior"])


PARTIDAS = {"partidas": [
    {"timestamp": int(datetime(2026, 11, 28, 21, 0, tzinfo=C.TZ_SP).timestamp()), "valida": True,
     "status_transmissao_tr": "ENCERRADA", "clube_casa_id": 1, "clube_visitante_id": 2},
    {"timestamp": int(datetime(2026, 11, 29, 16, 0, tzinfo=C.TZ_SP).timestamp()), "valida": True,
     "status_transmissao_tr": "CRIADA", "clube_casa_id": 3, "clube_visitante_id": 4},
]}
STATUS = {"rodada_atual": 37, "status_mercado": 2, "bola_rolando": False, "game_over": False}
MANHA = datetime(2026, 11, 29, 9, 30, tzinfo=C.TZ_SP)
JOGO = datetime(2026, 11, 29, 17, 0, tzinfo=C.TZ_SP)


class GateTest(unittest.TestCase):
    def test_site_a_frente_da_api_consolida(self):
        d = C.avaliar_gate(STATUS, PARTIDAS, last_site=37, agora=MANHA)
        self.assertEqual(d["modo"], "consolidar")

    def test_manha_sem_jogo_com_parciais_ok_pula(self):
        d = C.avaliar_gate(STATUS, PARTIDAS, last_site=36, agora=MANHA, parciais_ok=True)
        self.assertEqual(d["modo"], "skip")

    def test_manha_sem_parciais_da_rodada_gera_uma_vez(self):
        d = C.avaliar_gate(STATUS, PARTIDAS, last_site=36, agora=MANHA, parciais_ok=False)
        self.assertEqual(d["modo"], "parciais")

    def test_dentro_da_janela_parciais(self):
        d = C.avaliar_gate(STATUS, PARTIDAS, last_site=36, agora=JOGO)
        self.assertEqual(d["modo"], "parciais")

    def test_mercado_aberto_entre_rodadas_pula(self):
        st = {"rodada_atual": 38, "status_mercado": 1, "bola_rolando": False, "game_over": False}
        d = C.avaliar_gate(st, None, last_site=37, agora=MANHA, parciais_ok=False)
        self.assertEqual(d["modo"], "skip")

    def test_api_consolidou_consolida(self):
        st = {"rodada_atual": 38, "status_mercado": 1, "bola_rolando": False, "game_over": False}
        d = C.avaliar_gate(st, None, last_site=36, agora=MANHA)
        self.assertEqual(d["modo"], "consolidar")


def atl(aid, pos, clube, nome=None):
    return {"atleta_id": aid, "posicao_id": pos, "clube_id": clube, "apelido": nome or f"A{aid}", "preco_num": 5}


def pont(**kw):
    """pont(a1=(pontos, entrou)) -> payload de /atletas/pontuados."""
    return {"atletas": {k[1:]: {"pontuacao": v[0], "entrou_em_campo": v[1]} for k, v in kw.items()}}


# Clubes 1x2 encerrado, 3x4 a jogar, 5x6 não válido.
JOGOS = {"partidas": [
    {"valida": True, "status_transmissao_tr": "ENCERRADA", "clube_casa_id": 1, "clube_visitante_id": 2, "timestamp": 1},
    {"valida": True, "status_transmissao_tr": "CRIADA", "clube_casa_id": 3, "clube_visitante_id": 4, "timestamp": 2},
    {"valida": False, "status_transmissao_tr": "ENCERRADA", "clube_casa_id": 5, "clube_visitante_id": 6, "timestamp": 0},
]}


def soma(atletas):
    return sum(a["conta"] or 0 for a in atletas)


class EscalacaoTest(unittest.TestCase):
    def test_capitao_soma_igual_total(self):
        elenco = [atl(1, 1, 1), atl(2, 5, 2), atl(3, 4, 3)]
        r = C.escalacao_do_elenco(elenco, [], 2, None, pont(a1=(4.0, True), a2=(10.0, True)), JOGOS)
        self.assertAlmostEqual(r["total"], 19.0)
        self.assertAlmostEqual(soma(r["atletas"]), r["total"])
        cap = next(a for a in r["atletas"] if a["id"] == 2)
        self.assertTrue(cap["cap"])
        self.assertEqual(cap["pts"], 10.0)
        self.assertEqual(cap["conta"], 15.0)
        espera = next(a for a in r["atletas"] if a["id"] == 3)
        self.assertEqual(espera["situacao"], "aguardando")
        self.assertIsNone(espera["pts"])
        self.assertEqual(C.pontos_do_elenco(elenco, [], 2, None, pont(a1=(4.0, True), a2=(10.0, True)), JOGOS)[:3], (19.0, 2, 3))

    def test_reserva_herda_capitao_e_soma_bate(self):
        elenco = [atl(1, 5, 1), atl(2, 4, 1)]
        banco = [atl(9, 5, 2)]
        r = C.escalacao_do_elenco(elenco, banco, 1, None, pont(a2=(3.0, True), a9=(6.0, True)), JOGOS)
        self.assertAlmostEqual(r["total"], 3.0 + 9.0)
        self.assertAlmostEqual(soma(r["atletas"]), r["total"])
        by = {a["id"]: a for a in r["atletas"]}
        self.assertEqual(by[1]["situacao"], "substituido")
        self.assertEqual(by[1]["saiu_para"], 9)
        self.assertIsNone(by[1]["conta"])
        self.assertEqual(by[9]["situacao"], "entrou")
        self.assertTrue(by[9]["cap"])
        self.assertEqual(by[9]["entrou_no_lugar"], 1)
        self.assertNotIn("cap", by[1])

    def test_reserva_negativo_nao_entra_e_nao_jogou(self):
        elenco = [atl(1, 3, 1), atl(2, 3, 5)]
        banco = [atl(9, 3, 2)]
        r = C.escalacao_do_elenco(elenco, banco, None, None, pont(a9=(-1.0, True)), JOGOS)
        by = {a["id"]: a for a in r["atletas"]}
        self.assertEqual(by[1]["situacao"], "nao_jogou")
        self.assertEqual(by[2]["situacao"], "nao_valido")
        self.assertTrue(by[2]["jogo_invalido"])
        self.assertNotIn("jogo_invalido", by[1])
        self.assertEqual(by[9]["situacao"], "banco")
        self.assertEqual(r["total"], 0)
        self.assertEqual(soma(r["atletas"]), 0)

    def test_luxo_troca_pior_sem_bracadeira(self):
        elenco = [atl(1, 4, 1), atl(2, 4, 2), atl(3, 5, 1)]
        banco = [atl(8, 4, 1)]
        pts = pont(a1=(2.0, True), a2=(5.0, True), a3=(4.0, True), a8=(7.0, True))
        r = C.escalacao_do_elenco(elenco, banco, 1, 8, pts, JOGOS)
        self.assertAlmostEqual(r["total"], 5.0 + 4.0 + 7.0)
        self.assertAlmostEqual(soma(r["atletas"]), r["total"])
        by = {a["id"]: a for a in r["atletas"]}
        self.assertEqual(by[1]["situacao"], "substituido")
        self.assertEqual(by[1]["pts"], 2.0)
        self.assertTrue(by[8]["luxo"])
        self.assertEqual(by[8]["tipo_troca"], "luxo")
        self.assertEqual(by[8]["conta"], 7.0)

    def test_ordem_titulares_por_posicao_e_banco_no_fim(self):
        elenco = [atl(1, 6, 1), atl(2, 1, 1), atl(3, 5, 1)]
        banco = [atl(9, 1, 2)]
        r = C.escalacao_do_elenco(elenco, banco, None, None, pont(), JOGOS)
        self.assertEqual([a["id"] for a in r["atletas"]], [2, 3, 1, 9])

    def test_rodada_encerrada_pontos_do_payload(self):
        payload = {"atletas": [{**atl(1, 5, 1), "pontos_num": 8.0, "entrou_em_campo": True},
                               {**atl(2, 3, 1), "pontos_num": 0, "entrou_em_campo": False}],
                   "reservas": [{**atl(9, 3, 2), "pontos_num": 2.5, "entrou_em_campo": True}]}
        r = C.escalacao_do_elenco(payload["atletas"], C.lista_reservas(payload), 1, None,
                                  C.pontuados_de_payload(payload), JOGOS)
        self.assertAlmostEqual(r["total"], 12.0 + 2.5)
        self.assertAlmostEqual(soma(r["atletas"]), r["total"])


if __name__ == "__main__":
    unittest.main()
