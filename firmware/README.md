# Firmware do MVP Tekó Biotech

O MVP usa duas ESP32. O nó mede temperatura e umidade do ar com um DHT11 e lê o estado do solo com uma sonda resistiva. O gateway recebe as leituras por ESP-NOW, guarda pendências em LittleFS e envia à API por Wi-Fi.

| Componente | Sketch | Configuração de exemplo |
| --- | --- | --- |
| Nó sensor | [sensor_node/sensor_node.ino](sensor_node/sensor_node.ino) | [sensor_node/firmware_config.example.h](sensor_node/firmware_config.example.h) |
| Gateway | [gateway/gateway.ino](gateway/gateway.ino) | [gateway/firmware_config.example.h](gateway/firmware_config.example.h) |

## Pinagem da placa

ESP32 DevKit de 30 pinos, série ESP32-WROOM, vista pelo lado dos componentes com o USB para baixo. Leia as duas colunas de cima para baixo. Na protoboard do MVP, apenas o lado direito fica acessível.

| Esquerda | Direita |
| --- | --- |
| EN | D23 · GPIO23 |
| VP · GPIO36 | D22 · GPIO22 |
| VN · GPIO39 | TX0 · GPIO1 |
| D34 · GPIO34 | RX0 · GPIO3 |
| D35 · GPIO35 | D21 · GPIO21 |
| D32 · GPIO32 | D19 · GPIO19 |
| D33 · GPIO33 | D18 · GPIO18 |
| D25 · GPIO25 | D5 · GPIO5 |
| D26 · GPIO26 | TX2 · GPIO17 |
| D27 · GPIO27 | RX2 · GPIO16 |
| D14 · GPIO14 | D4 · GPIO4 |
| D12 · GPIO12 | D2 · GPIO2 |
| D13 · GPIO13 | D15 · GPIO15 |
| GND | GND |
| VIN | 3V3 |

## Montagem do nó

| Módulo | Pino do módulo | Ligação |
| --- | --- | --- |
| DHT11 de três pinos | VCC | 3V3 |
| DHT11 de três pinos | GND | GND comum |
| DHT11 de três pinos | DATA | D18 · GPIO18 |
| Comparador da sonda resistiva | VCC | 3V3 |
| Comparador da sonda resistiva | GND | GND comum |
| Comparador da sonda resistiva | DO | D23 · GPIO23, entrada digital |
| Comparador da sonda resistiva | AO | Deixe desconectado |

Siga as marcações de cada módulo. A montagem usa o resistor de pull-up presumido no próprio módulo DHT11, sem resistor externo. A sonda passiva vai ao conector de dois contatos do comparador e pode ser ligada em qualquer ordem. O gateway recebe apenas alimentação e a conexão USB quando for programado ou monitorado.

## Configuração e validação

1. Copie `firmware/sensor_node/firmware_config.example.h` para `firmware/sensor_node/firmware_config.h`. O exemplo define `DHT_PIN=18`, `DHT_TYPE=DHT11`, `SOIL_MOISTURE_PIN=23`, `NODE_USE_MOCK=0` e intervalo de `5000` ms. Mantenha `NODE_SAMPLE_INTERVAL_MS` acima de 2000 ms, conforme o [manual do módulo DHT11 da Aosong](https://osepp.com/downloads/pdf/DHT11_ASAIRv1.3-2017331.pdf).
2. No Arduino CLI, use a placa `ESP32 Dev Module` (`esp32:esp32:esp32`). O nó usa `DHT sensor library` e `Adafruit Unified Sensor`. Se ainda precisar instalá-las, rode `arduino-cli lib install "DHT sensor library" "Adafruit Unified Sensor"`.
3. Deixe só a placa com sensores conectada e rode `arduino-cli board list`. Substitua `/dev/ttyUSB1` nos comandos pela porta que aparecer. Com o MAC de exemplo e o canal `0`, o nó coleta em modo de bancada.

   ```bash
   arduino-cli compile --fqbn esp32:esp32:esp32 firmware/sensor_node
   arduino-cli upload --fqbn esp32:esp32:esp32 --port /dev/ttyUSB1 firmware/sensor_node
   arduino-cli monitor --port /dev/ttyUSB1 --config baudrate=115200
   ```

4. No monitor serial a 115200, confira temperatura em graus Celsius e umidade relativa em `% UR`. Para verificar o tratamento de falha, desligue a placa, desconecte o DATA do DHT11 e religue. Os canais do DHT11 devem indicar erro de aquisição e o nível de DO deve continuar aparecendo. Desligue antes de reconectar.
5. Com `SOIL_WET_LEVEL=-1`, observe `Solo DO GPIO23` em uma amostra de terra seca e outra úmida, mantendo profundidade semelhante. Ajuste o trimpot do comparador até que as condições produzam níveis opostos e estáveis. Repita a troca algumas vezes. Se ambas derem o mesmo nível, confira a sonda e o ajuste antes de definir a polaridade.
6. Em `firmware_config.h`, defina `SOIL_WET_LEVEL` com o nível observado na terra úmida (`HIGH` ou `LOW`) e grave novamente. O Serial deve exibir o nível bruto e o estado interpretado. O trimpot define o ponto de transição e o firmware mapeia os dois níveis para seco ou úmido. Uma entrada digital isolada não permite identificar com segurança um fio DO solto.
7. Para testar com as duas placas, configure o cadastro, o gateway e o rádio conforme o [guia técnico](README-DEV3.md). Verifique um ACK por canal e as três leituras na API. Pare a API temporariamente para observar a fila do gateway e confirme a entrega após reiniciá-la.

| Medição | Tipo no contrato v1 | Unidade ou estados |
| --- | --- | --- |
| Temperatura do ar | `numeric` | °C |
| Umidade relativa do ar | `numeric` | % UR |
| Estado do solo | `boolean` | `false` para seco e `true` para úmido |

Cada canal informa a própria qualidade. Um erro retorna `sensor_error` com `result: null`. Enquanto a polaridade está pendente, o nó usa esse estado para o canal de solo e imprime o DO bruto no Serial. O nó físico coleta apenas os dois módulos da tabela e usa a saída digital do comparador em toda a aquisição de solo.
