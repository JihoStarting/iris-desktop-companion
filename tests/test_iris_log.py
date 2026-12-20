import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "backend"))   # modul backend (iris_log, iris_http, server)

import logging

import pytest

import iris_log


@pytest.fixture(autouse=True)
def _clean():
    yield
    iris_log.shutdown()
    iris_log._secrets.clear()


@pytest.mark.parametrize("msg,level", [
    ("[FATAL] mati", logging.CRITICAL),
    ("[ERROR] x", logging.ERROR),
    ("[WARN] token kosong", logging.WARNING),
    ("[INFO] .env dipakai", logging.INFO),
    ("[12:00:00] riwayat gagal disimpan", logging.WARNING),
    ("[llm] galat final dari Iris: X", logging.ERROR),
    ("[12:00:00] pesan masuk: 'halo'", logging.INFO),
    ("[funfact] ok (1.2 dtk)", logging.INFO),
])
def test_classify(msg, level):
    assert iris_log.classify(msg) == level


def test_console_output_is_identical_to_print(capsys):
    iris_log.configure({"IRIS_LOG_FILE": "off"})
    iris_log.log_print("[12:00:00] halo", 42, flush=True)
    assert capsys.readouterr().out == "[12:00:00] halo 42\n"


def test_file_has_timestamp_level_and_drops_old_stamp(tmp_path, capsys):
    f = tmp_path / "logs" / "app.log"
    assert iris_log.configure({"IRIS_LOG_FILE": str(f)}) == f
    iris_log.log_print("[12:00:00] simpan gagal: x")
    iris_log.log_print("[INFO] siap")
    iris_log.shutdown()
    lines = f.read_text(encoding="utf-8").splitlines()
    assert len(lines) == 2
    assert " WARNING  simpan gagal: x" in lines[0] and "[12:00:00]" not in lines[0]
    assert lines[1].endswith("INFO     [INFO] siap")


def test_secret_is_masked_in_console_and_file(tmp_path, capsys):
    f = tmp_path / "app.log"
    iris_log.configure({"IRIS_LOG_FILE": str(f)})
    iris_log.register_secret("rahasia-panjang-123456")
    iris_log.log_print("token=rahasia-panjang-123456 dipakai")
    iris_log.shutdown()
    assert "rahasia-panjang" not in capsys.readouterr().out
    assert "rahasia-panjang" not in f.read_text(encoding="utf-8")
    assert "token=*** dipakai" in f.read_text(encoding="utf-8")


def test_short_values_are_not_registered_as_secrets():
    iris_log.register_secret("abc")
    assert not iris_log._secrets


def test_rotation(tmp_path):
    f = tmp_path / "r.log"
    iris_log.configure({"IRIS_LOG_FILE": str(f), "IRIS_LOG_MAX_MB": "0.1", "IRIS_LOG_BACKUPS": "2"})
    for i in range(3000):
        iris_log.log_print("[INFO] baris %d %s" % (i, "x" * 60))
    iris_log.shutdown()
    names = sorted(p.name for p in tmp_path.iterdir())
    assert "r.log" in names and "r.log.1" in names and len(names) <= 3


def test_level_filter(tmp_path, capsys):
    f = tmp_path / "l.log"
    iris_log.configure({"IRIS_LOG_FILE": str(f), "IRIS_LOG_LEVEL": "WARNING"})
    iris_log.log_print("[INFO] diam")
    iris_log.log_print("[WARN] bunyi")
    iris_log.shutdown()
    out = capsys.readouterr().out
    assert "diam" not in out and "bunyi" in out
    assert "diam" not in f.read_text(encoding="utf-8")


def test_unwritable_folder_falls_back_to_console(tmp_path, capsys):
    blocker = tmp_path / "file"
    blocker.write_text("x")
    assert iris_log.configure({"IRIS_LOG_FILE": str(blocker / "sub" / "a.log")}) is None
    iris_log.log_print("[INFO] tetap jalan")
    assert "tetap jalan" in capsys.readouterr().out


def test_reconfigure_does_not_duplicate_handlers(tmp_path, capsys):
    f = tmp_path / "d.log"
    for _ in range(3):
        iris_log.configure({"IRIS_LOG_FILE": str(f)})
    iris_log.log_print("[INFO] sekali")
    iris_log.shutdown()
    assert capsys.readouterr().out.count("sekali") == 1
    assert f.read_text(encoding="utf-8").count("sekali") == 1
