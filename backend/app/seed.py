"""Cadastros explícitos e repetíveis, sem leituras ou credenciais."""

import json
from pathlib import Path

from .database import Database, utc_now


def seed_demo(database: Database) -> dict[str, int]:
    return _seed_catalog(
        database, "demo_catalog.json", "gateway-demo-01", "Gateway demonstrativo",
        {"node-demo-01": "Ponto demonstrativo 01", "node-demo-02": "Ponto demonstrativo 02"},
        {
            "signal-demo": ("signal-01", "sensor-demo-01"),
            "temperature-demo": ("temperature-01", "sensor-demo-01"),
            "class-demo": ("class-01", "sensor-demo-01"),
            "event-demo": ("event-01", "sensor-demo-01"),
        },
    )


def seed_sensor_demo(database: Database) -> dict[str, int]:
    return _seed_catalog(
        database, "sensor_catalog.json", "gateway-sensors-01", "Gateway da apresentação",
        {"node-sensors-01": "ESP32 · Sensores da apresentação"},
        {
            "soil-moisture": ("soil-moisture-01", "soil-sensor-01"),
            "air-temperature": ("air-temperature-01", "air-sensor-01"),
            "air-humidity": ("air-humidity-01", "air-sensor-01"),
            "rain-detected": ("rain-01", "rain-sensor-01"),
        },
    )


def seed_mvp_hardware(database: Database) -> dict[str, int]:
    return _seed_catalog(
        database, "sensor_catalog.json", "gateway-mvp-01", "Gateway do MVP",
        {"node-mvp-01": "ESP32 · Ponto de monitoramento MVP"},
        {
            "air-temperature": ("air-temperature-01", "air-sensor-01"),
            "air-humidity": ("air-humidity-01", "air-sensor-01"),
            "soil-moisture-digital": ("soil-moisture-digital-01", "soil-sensor-01"),
        },
    )


def _seed_catalog(
    database: Database, catalog_file: str, gateway_id: str, gateway_name: str,
    nodes: dict[str, str], channels: dict[str, tuple[str, str]],
) -> dict[str, int]:
    catalog = json.loads(Path(__file__).with_name(catalog_file).read_text(encoding="utf-8"))
    profiles_by_id = {profile["id"]: profile for profile in catalog}
    profiles = [profiles_by_id[profile_id] for profile_id in channels]
    now = utc_now()
    with database.transaction() as connection:
        connection.execute("INSERT INTO gateways (id, name, created_at) VALUES (?, ?, ?) ON CONFLICT(id) DO NOTHING", (gateway_id, gateway_name, now))
        for profile in profiles:
            connection.execute("INSERT INTO profiles (id, version, kind, definition_json, created_at) VALUES (?, ?, ?, ?, ?) ON CONFLICT(id, version) DO NOTHING", (profile["id"], profile["version"], profile["kind"], json.dumps(profile, ensure_ascii=False, sort_keys=True), now))
        for node_id, node_name in nodes.items():
            connection.execute("INSERT INTO nodes (id, gateway_id, name, area_id, created_at) VALUES (?, ?, ?, ?, ?) ON CONFLICT(id) DO NOTHING", (node_id, gateway_id, node_name, "area-demo", now))
            for profile in profiles:
                channel_id, sensor_id = channels[profile["id"]]
                connection.execute("INSERT INTO channels (node_id, id, sensor_id, name, profile_id, profile_version, created_at) VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT(node_id, id) DO NOTHING", (node_id, channel_id, sensor_id, profile["label"], profile["id"], profile["version"], now))
        counts = {name: connection.execute(f"SELECT COUNT(*) FROM {name}").fetchone()[0] for name in ("gateways", "nodes", "profiles", "channels")}
    return counts
