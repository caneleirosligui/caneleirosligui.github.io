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


if __name__ == "__main__":
    unittest.main()
