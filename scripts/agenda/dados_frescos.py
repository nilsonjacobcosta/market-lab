#!/usr/bin/env python3
"""Sai com 0 se o JSON publicado ainda é recente (pode pular a coleta); com 1 se é preciso coletar.

Uso: python3 scripts/agenda/dados_frescos.py arquivo.json campo_data minutos
Arquivo ausente ou ilegível, data sem fuso ou no futuro contam como "coletar".
"""
import json
import sys
from datetime import datetime, timedelta, timezone


def recente(caminho, campo, minutos, agora=None):
    agora = agora or datetime.now(timezone.utc)
    try:
        with open(caminho, encoding="utf-8") as f:
            texto = json.load(f)[campo]
        quando = datetime.fromisoformat(texto.replace("Z", "+00:00"))
        return timedelta(0) <= agora - quando < timedelta(minutes=minutos)
    except (OSError, ValueError, KeyError, TypeError, AttributeError):
        return False


if __name__ == "__main__":
    sys.exit(0 if recente(sys.argv[1], sys.argv[2], float(sys.argv[3])) else 1)
