#pragma once

// Copie como firmware_config.h. O NODE_ID corresponde ao cadastro seed-mvp-hardware.
#define NODE_ID "node-mvp-01"
#define NODE_GATEWAY_MAC "PREENCHER_MAC_DO_GATEWAY"
#define NODE_RADIO_CHANNEL 0

// Montagem do MVP no ESP32 DevKit 30 pinos (ESP32-WROOM).
#define DHT_PIN 18
#define DHT_TYPE DHT11
#define SOIL_MOISTURE_PIN 23
#define NODE_SAMPLE_INTERVAL_MS 5000

// -1 = polaridade pendente (somente DO bruto no Serial para calibracao).
// Depois de testar a sonda no solo umido, substitua por HIGH ou LOW.
#define SOIL_WET_LEVEL -1

// O modo simulado continua disponivel para ensaio do enlace ESP-NOW.
#define NODE_USE_MOCK 0
#define NODE_SENSOR_ID "PREENCHER_SENSOR_ID"
#define NODE_CHANNEL_ID "PREENCHER_CHANNEL_ID"
#define NODE_PROFILE_ID "PREENCHER_PROFILE_ID"
#define NODE_PROFILE_VERSION 0
#define NODE_MOCK_RAW_VALUE 1234LL
